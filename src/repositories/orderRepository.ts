import { isSupabaseConfigured, requireSupabase, supabase } from '@/lib/supabase';
import { posRepository } from '@/repositories/posRepository';
import type { UserProfile } from '@/types/auth';
import type {
  CartItem,
  OrderFulfillmentType,
  OrderPaymentMethod,
  OrderRecord,
  OrderStatus,
} from '@/types/erp';
import type { SaleRecord } from '@/types/pos';

const CART_KEY = 'smarttech_customer_cart_v1';

function readCartLocal(): CartItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CART_KEY);
    return raw ? (JSON.parse(raw) as CartItem[]) : [];
  } catch {
    return [];
  }
}

function writeCartLocal(items: CartItem[]): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(CART_KEY, JSON.stringify(items));
}

function mapSupabaseOrder(row: Record<string, unknown>): OrderRecord {
  const items = Array.isArray(row.order_items) ? (row.order_items as Record<string, unknown>[]) : [];
  const payments = Array.isArray(row.order_payments)
    ? (row.order_payments as Record<string, unknown>[])
    : [];
  const history = Array.isArray(row.order_status_history)
    ? (row.order_status_history as Record<string, unknown>[])
    : [];
  const cancels = Array.isArray(row.order_cancellations)
    ? (row.order_cancellations as Record<string, unknown>[])
    : [];
  const rets = Array.isArray(row.order_returns)
    ? (row.order_returns as Record<string, unknown>[])
    : [];

  return {
    id: String(row.id),
    orderNumber: String(row.order_number),
    idempotencyKey: row.idempotency_key ? String(row.idempotency_key) : undefined,
    customerId: row.customer_id ? String(row.customer_id) : undefined,
    customerName: String(row.customer_name),
    customerPhone: String(row.customer_phone),
    customerEmail: row.customer_email ? String(row.customer_email) : undefined,
    fulfillmentType: row.fulfillment_type as OrderFulfillmentType,
    shippingAddress: (row.shipping_address as OrderRecord['shippingAddress']) || undefined,
    status: row.status as OrderStatus,
    paymentMethod: row.payment_method as OrderPaymentMethod,
    paymentStatus: row.payment_status as OrderRecord['paymentStatus'],
    subtotal: Number(row.subtotal ?? 0),
    discountAmount: Number(row.discount_amount ?? 0),
    taxAmount: Number(row.tax_amount ?? 0),
    totalAmount: Number(row.total_amount ?? 0),
    paidAmount: Number(row.paid_amount ?? 0),
    upiReference: row.upi_reference ? String(row.upi_reference) : undefined,
    saleId: row.sale_id ? String(row.sale_id) : undefined,
    notes: row.notes ? String(row.notes) : undefined,
    items: items.map((it) => ({
      id: String(it.id),
      productId: String(it.product_id),
      variantId: it.variant_id ? String(it.variant_id) : undefined,
      sku: String(it.sku),
      productName: String(it.product_name),
      quantity: Number(it.quantity ?? 1),
      unitPrice: Number(it.unit_price ?? 0),
      taxRate: Number(it.tax_rate ?? 18),
      taxAmount: Number(it.tax_amount ?? 0),
      lineTotal: Number(it.line_total ?? 0),
    })),
    payments: payments.map((p) => ({
      id: String(p.id),
      method: p.method as OrderPaymentMethod | 'refund',
      amount: Number(p.amount ?? 0),
      referenceNumber: p.reference_number ? String(p.reference_number) : undefined,
      status: p.status as OrderRecord['payments'][number]['status'],
      notes: p.notes ? String(p.notes) : undefined,
      createdAt: String(p.created_at),
    })),
    history: history.map((h) => ({
      id: String(h.id),
      fromStatus: h.from_status ? String(h.from_status) : undefined,
      toStatus: h.to_status as OrderStatus,
      note: h.note ? String(h.note) : undefined,
      createdAt: String(h.created_at),
    })),
    cancellationRequest: cancels[0]
      ? {
          reason: String(cancels[0].reason),
          status: cancels[0].status as 'requested' | 'approved' | 'rejected',
          createdAt: String(cancels[0].created_at),
        }
      : undefined,
    returnRequest: rets[0]
      ? {
          reason: String(rets[0].reason),
          condition: rets[0].condition as 'restock' | 'damaged',
          status: rets[0].status as 'requested' | 'approved' | 'rejected' | 'completed',
          refundAmount: Number(rets[0].refund_amount ?? 0),
          createdAt: String(rets[0].created_at),
        }
      : undefined,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export interface PlaceOrderInput {
  items: CartItem[];
  fulfillmentType: OrderFulfillmentType;
  paymentMethod: OrderPaymentMethod;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  shippingAddress?: {
    label?: string;
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    postalCode: string;
  };
  upiReference?: string;
  notes?: string;
  idempotencyKey?: string;
}

export const orderRepository = {
  async loadCart(user?: UserProfile | null): Promise<CartItem[]> {
    if (isSupabaseConfigured && supabase && user?.customerId) {
      const { data: cartRow } = await supabase
        .from('carts')
        .select('id')
        .eq('customer_id', user.customerId)
        .maybeSingle();

      if (!cartRow) return readCartLocal();

      const { data: items, error } = await supabase
        .from('cart_items')
        .select(
          `
          id,
          quantity,
          variant_id,
          products (
            id, sku, slug, name_en, base_price, tax_rate,
            product_images ( url, is_primary ),
            inventory ( quantity_on_hand, quantity_reserved )
          ),
          product_variants ( id, sku, variant_name, price_override )
        `
        )
        .eq('cart_id', cartRow.id);
      if (error) throw new Error(error.message);
      return (items ?? []).map((row) => {
        const p = row.products as unknown as Record<string, unknown>;
        const v = row.product_variants as unknown as Record<string, unknown> | null;
        const inv = Array.isArray(p?.inventory) ? (p.inventory as Record<string, unknown>[]) : [];
        const maxStock = inv.reduce(
          (s, r) => s + Math.max(0, Number(r.quantity_on_hand ?? 0) - Number(r.quantity_reserved ?? 0)),
          0
        );
        const imgs = Array.isArray(p?.product_images)
          ? (p.product_images as Record<string, unknown>[])
          : [];
        const primaryImg = imgs.find((i) => i.is_primary) ?? imgs[0];
        return {
          productId: String(p?.id),
          variantId: v ? String(v.id) : undefined,
          sku: String(v?.sku || p?.sku || ''),
          slug: String(p?.slug || ''),
          productName: String(p?.name_en || ''),
          variantName: v ? String(v.variant_name) : undefined,
          unitPrice: Number(v?.price_override ?? p?.base_price ?? 0),
          taxRate: Number(p?.tax_rate ?? 18),
          quantity: Number(row.quantity ?? 1),
          maxStock,
          imageUrl: primaryImg ? String(primaryImg.url) : undefined,
        };
      });
    }
    return readCartLocal();
  },

  async saveCart(items: CartItem[], user?: UserProfile | null): Promise<void> {
    writeCartLocal(items);

    if (isSupabaseConfigured && supabase && user?.customerId) {
      const { data: cartRow, error: cartErr } = await supabase
        .from('carts')
        .upsert(
          { customer_id: user.customerId, updated_at: new Date().toISOString() },
          { onConflict: 'customer_id' }
        )
        .select('id')
        .single();
      if (cartErr || !cartRow) return;

      await supabase.from('cart_items').delete().eq('cart_id', cartRow.id);
      if (items.length > 0) {
        await supabase.from('cart_items').insert(
          items.map((it) => ({
            cart_id: cartRow.id,
            product_id: it.productId,
            variant_id: it.variantId || null,
            quantity: it.quantity,
          }))
        );
      }
    }
  },

  async placeOrder(input: PlaceOrderInput, actor?: UserProfile | null): Promise<OrderRecord> {
    if (input.items.length === 0) {
      throw new Error('Your cart is empty');
    }
    if (!['cash', 'upi_manual', 'cod', 'in_store'].includes(input.paymentMethod)) {
      throw new Error('Unsupported payment method');
    }
    if (input.fulfillmentType === 'delivery' && !input.shippingAddress?.addressLine1) {
      throw new Error('Delivery address is required');
    }

    const idempotencyKey =
      input.idempotencyKey ||
      (typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `ord-${Date.now()}`);

    const client = requireSupabase();
    const { data, error } = await client.rpc('place_customer_order', {
      p_items: input.items.map((i) => ({
        product_id: i.productId,
        variant_id: i.variantId || null,
        quantity: i.quantity,
      })),
      p_fulfillment_type: input.fulfillmentType,
      p_payment_method: input.paymentMethod,
      p_customer_name: input.customerName,
      p_customer_phone: input.customerPhone,
      p_customer_email: input.customerEmail || null,
      p_shipping_address: input.shippingAddress || null,
      p_upi_reference: input.upiReference || null,
      p_notes: input.notes || null,
      p_idempotency_key: idempotencyKey,
    });
    if (error) throw new Error(`Order placement failed: ${error.message}`);

    writeCartLocal([]);
    const orders = await this.listOrders(actor);
    const created = orders.find((o) => o.id === data?.order_id);
    if (!created) throw new Error('Order placed but could not reload confirmation');
    return created;
  },

  async listOrders(actor?: UserProfile | null): Promise<OrderRecord[]> {
    const client = requireSupabase();
    let query = client
      .from('orders')
      .select(
        `
        *,
        order_items ( * ),
        order_payments ( * ),
        order_status_history ( * ),
        order_cancellations ( * ),
        order_returns ( * )
      `
      )
      .order('created_at', { ascending: false });

    if (actor?.role === 'customer' && actor.customerId) {
      query = query.eq('customer_id', actor.customerId);
    }

    const { data, error } = await query;
    if (error) throw new Error(`Unable to load orders: ${error.message}`);
    return (data ?? []).map((row) => mapSupabaseOrder(row as unknown as Record<string, unknown>));
  },

  async verifyOrderPayment(
    orderId: string,
    amount: number,
    method: OrderPaymentMethod,
    referenceNumber: string | undefined,
    actor: UserProfile,
    notes?: string
  ): Promise<OrderRecord> {
    if (!['super_admin', 'admin', 'manager', 'sales_staff'].includes(actor.role)) {
      throw new Error('Forbidden: Staff authorization required to verify payment');
    }

    const client = requireSupabase();
    const { error } = await client.rpc('verify_order_payment', {
      p_order_id: orderId,
      p_amount: amount,
      p_method: method,
      p_reference: referenceNumber || null,
      p_notes: notes || null,
    });
    if (error) throw new Error(error.message);
    const updated = (await this.listOrders(actor)).find((o) => o.id === orderId);
    if (!updated) throw new Error('Order not found');
    return updated;
  },

  async updateOrderStatus(
    orderId: string,
    nextStatus: OrderStatus,
    note: string,
    actor: UserProfile
  ): Promise<OrderRecord> {
    const client = requireSupabase();
    const { error } = await client.rpc('update_order_status_tx', {
      p_order_id: orderId,
      p_next_status: nextStatus,
      p_note: note || `Updated by ${actor.fullName}`,
    });
    if (error) throw new Error(error.message);

    const updated = (await this.listOrders(actor)).find((o) => o.id === orderId);
    if (!updated) throw new Error('Order not found');
    return updated;
  },

  async reviewCancellation(
    orderId: string,
    decision: 'approved' | 'rejected',
    note: string,
    actor: UserProfile
  ): Promise<OrderRecord> {
    const client = requireSupabase();
    const { error } = await client.rpc('review_order_cancellation', {
      p_order_id: orderId,
      p_decision: decision,
      p_review_note: note || null,
    });
    if (error) throw new Error(error.message);
    const updated = (await this.listOrders(actor)).find((o) => o.id === orderId);
    if (!updated) throw new Error('Order not found');
    return updated;
  },

  async reviewReturn(
    orderId: string,
    decision: 'approved' | 'rejected' | 'completed',
    note: string,
    actor: UserProfile
  ): Promise<OrderRecord> {
    const client = requireSupabase();
    const { error } = await client.rpc('review_order_return', {
      p_order_id: orderId,
      p_decision: decision,
      p_review_note: note || null,
    });
    if (error) throw new Error(error.message);
    const updated = (await this.listOrders(actor)).find((o) => o.id === orderId);
    if (!updated) throw new Error('Order not found');
    return updated;
  },

  async convertOrderToSale(orderId: string, _actor: UserProfile): Promise<SaleRecord> {
    const client = requireSupabase();
    const { data, error } = await client.rpc('convert_order_to_sale', {
      p_order_id: orderId,
    });
    if (error) throw new Error(error.message);
    const sales = await posRepository.listSales();
    const found = sales.find((s) => s.id === data?.sale_id);
    if (!found) throw new Error('Invoice generated but could not reload sale');
    return found;
  },

  async requestCancellation(
    orderId: string,
    reason: string,
    actor: UserProfile
  ): Promise<OrderRecord> {
    const client = requireSupabase();
    const { error } = await client.from('order_cancellations').insert({
      order_id: orderId,
      requested_by: actor.id,
      reason,
      status: 'requested',
    });
    if (error) throw new Error(error.message);
    const updated = (await this.listOrders(actor)).find((o) => o.id === orderId);
    if (!updated) throw new Error('Order not found');
    return updated;
  },

  async requestReturn(
    orderId: string,
    reason: string,
    condition: 'restock' | 'damaged',
    actor: UserProfile
  ): Promise<OrderRecord> {
    const client = requireSupabase();
    const orders = await this.listOrders(actor);
    const cur = orders.find((o) => o.id === orderId);
    if (!cur) throw new Error('Order not found');

    const { error } = await client.from('order_returns').insert({
      order_id: orderId,
      requested_by: actor.id,
      reason,
      condition,
      status: 'requested',
      refund_amount: cur.paidAmount,
    });
    if (error) throw new Error(error.message);
    await client.from('orders').update({ status: 'return_requested' }).eq('id', orderId);
    const updated = (await this.listOrders(actor)).find((o) => o.id === orderId);
    if (!updated) throw new Error('Order not found');
    return updated;
  },
};
