import { requireSupabase } from '@/lib/supabase';
import type { SaleReturnInput } from '@/schemas/inventoryPos';
import { calculatePosCartTotals, validateSplitPayments } from '@/services/posCalculations';
import type { UserProfile } from '@/types/auth';
import type { PaymentEntry, PaymentMethod, PosCartItem, SaleRecord } from '@/types/pos';

function mapSupabaseSaleRow(row: Record<string, unknown>): SaleRecord {
  const invoicesRaw = row.invoices;
  const inv = Array.isArray(invoicesRaw)
    ? invoicesRaw[0]
    : (invoicesRaw as Record<string, unknown> | null);
  const staff = Array.isArray(row.profiles)
    ? row.profiles[0]
    : (row.profiles as Record<string, unknown> | null);
  const saleItems = Array.isArray(row.sale_items)
    ? (row.sale_items as Record<string, unknown>[])
    : [];
  const payments = Array.isArray(row.payments) ? (row.payments as Record<string, unknown>[]) : [];
  const returnsRaw = Array.isArray(row.sale_returns)
    ? (row.sale_returns as Record<string, unknown>[])
    : [];

  const returnedQtyByItem: Record<string, number> = {};
  for (const ret of returnsRaw) {
    const retItems = Array.isArray(ret.sale_return_items)
      ? (ret.sale_return_items as Record<string, unknown>[])
      : [];
    for (const ri of retItems) {
      const sid = String(ri.sale_item_id || '');
      returnedQtyByItem[sid] = (returnedQtyByItem[sid] ?? 0) + Number(ri.quantity ?? 0);
    }
  }

  return {
    id: String(row.id),
    saleNumber: String(row.sale_number),
    invoiceNumber: String(inv?.invoice_number || row.sale_number),
    customerId: row.customer_id ? String(row.customer_id) : undefined,
    billingName: String(inv?.billing_name || 'Walk-in Customer'),
    billingPhone: inv?.billing_phone ? String(inv.billing_phone) : undefined,
    billingAddress: inv?.billing_address ? String(inv.billing_address) : undefined,
    billingGstin: inv?.billing_gstin ? String(inv.billing_gstin) : undefined,
    channel: (row.channel as SaleRecord['channel']) || 'pos',
    status: (row.status as SaleRecord['status']) || 'completed',
    subtotal: Number(row.subtotal ?? 0),
    discountAmount: Number(row.discount_amount ?? 0),
    taxAmount: Number(row.tax_amount ?? 0),
    totalAmount: Number(row.total_amount ?? 0),
    paidAmount: Number(row.paid_amount ?? 0),
    salesStaffName: String(staff?.full_name || 'Sales Staff'),
    notes: row.notes ? String(row.notes) : undefined,
    items: saleItems.map((it) => {
      const prod = it.products as Record<string, unknown> | null;
      const serials = Array.isArray(it.product_serial_numbers)
        ? (it.product_serial_numbers as Record<string, unknown>[]).map((s) =>
            String(s.serial_number)
          )
        : [];
      return {
        id: String(it.id),
        productId: String(it.product_id || ''),
        sku: String(prod?.sku || ''),
        description: String(it.description || ''),
        quantity: Number(it.quantity ?? 1),
        unitPrice: Number(it.unit_price ?? 0),
        discountAmount: Number(it.discount_amount ?? 0),
        taxRate: Number(it.tax_rate ?? 18),
        taxAmount: Number(it.tax_amount ?? 0),
        lineTotal: Number(it.line_total ?? 0),
        serialNumbers: serials,
        returnedQuantity: returnedQtyByItem[String(it.id)] ?? 0,
      };
    }),
    payments: payments.map((p) => ({
      id: String(p.id),
      method: (p.method as PaymentMethod | 'refund') || 'cash',
      amount: Number(p.amount ?? 0),
      referenceNumber: p.reference_number ? String(p.reference_number) : undefined,
      paidAt: String(p.paid_at || row.created_at),
    })),
    returns: returnsRaw.map((ret) => ({
      id: String(ret.id),
      returnNumber: String(ret.return_number),
      saleId: String(ret.sale_id),
      reason: String(ret.reason),
      condition: (ret.condition as 'restock' | 'damaged') || 'restock',
      refundMethod: (ret.refund_method as PaymentMethod) || 'cash',
      refundAmount: Number(ret.refund_amount ?? 0),
      items: (Array.isArray(ret.sale_return_items)
        ? (ret.sale_return_items as Record<string, unknown>[])
        : []
      ).map((ri) => ({
        saleItemId: String(ri.sale_item_id || ''),
        description: String(ri.product_id || 'Item'),
        quantity: Number(ri.quantity ?? 0),
        refundAmount: Number(ri.refund_amount ?? 0),
      })),
      createdAt: String(ret.created_at),
    })),
    createdAt: String(row.created_at),
  };
}

export interface CompleteSaleInput {
  customerId?: string;
  serviceRequestId?: string;
  channel?: 'pos' | 'online' | 'service_billing';
  billingName: string;
  billingPhone?: string;
  billingAddress?: string;
  billingGstin?: string;
  items: PosCartItem[];
  payments: PaymentEntry[];
  cartDiscount: number;
  notes?: string;
  idempotencyKey?: string;
}

export const posRepository = {
  async listSales(): Promise<SaleRecord[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('sales')
      .select(
        `
        *,
        profiles:sales_staff_id ( full_name ),
        invoices ( invoice_number, billing_name, billing_phone, billing_address, billing_gstin ),
        sale_items ( *, products ( sku ) ),
        payments ( * ),
        sale_returns ( *, sale_return_items ( * ) )
      `
      )
      .order('created_at', { ascending: false });

    if (error) throw new Error(`Unable to load sales history: ${error.message}`);
    return (data ?? []).map((row) => mapSupabaseSaleRow(row as unknown as Record<string, unknown>));
  },

  async completeSale(input: CompleteSaleInput, _actor: UserProfile): Promise<SaleRecord> {
    if (input.items.length === 0) {
      throw new Error('Cart is empty. Add products before checkout.');
    }

    const totals = calculatePosCartTotals(input.items, input.cartDiscount);
    const paymentCheck = validateSplitPayments(input.payments, totals.totalAmount);
    if (!paymentCheck.valid) {
      throw new Error(paymentCheck.error || 'Invalid payment breakdown');
    }

    const idempotencyKey =
      input.idempotencyKey ||
      (typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `pos-${Date.now()}`);

    const client = requireSupabase();
    const { data, error } = await client.rpc('complete_pos_sale', {
      p_customer_id: input.customerId || null,
      p_billing_name: input.billingName || 'Walk-in Customer',
      p_billing_phone: input.billingPhone || null,
      p_billing_address: input.billingAddress || null,
      p_billing_gstin: input.billingGstin || null,
      p_items: input.items.map((item) => ({
        product_id: item.productId || null,
        description: item.productName,
        quantity: item.quantity,
        unit_price: item.unitPrice,
        tax_rate: item.taxRate,
        discount_amount: item.discountAmount,
        serial_numbers: item.selectedSerials,
      })),
      p_payments: input.payments.map((p) => ({
        method: p.method,
        amount: p.amount,
        reference_number: p.referenceNumber || null,
      })),
      p_cart_discount: input.cartDiscount,
      p_notes: input.notes || null,
      p_idempotency_key: idempotencyKey,
      p_channel: input.channel || 'pos',
      p_service_request_id: input.serviceRequestId || null,
    });
    if (error) throw new Error(`Checkout failed: ${error.message}`);

    const saleId = data?.sale_id as string | undefined;
    if (saleId) {
      const sales = await this.listSales();
      const found = sales.find((s) => s.id === saleId);
      if (found) return found;
    }
    throw new Error('Sale completed on server but could not reload invoice record');
  },

  async processSaleReturn(input: SaleReturnInput, _actor: UserProfile): Promise<SaleRecord> {
    const client = requireSupabase();
    const { error } = await client.rpc('process_pos_sale_return', {
      p_sale_id: input.saleId,
      p_items: input.items.map((it) => ({
        sale_item_id: it.saleItemId,
        quantity: it.quantity,
      })),
      p_reason: input.reason,
      p_condition: input.condition,
      p_refund_method: input.refundMethod,
    });
    if (error) throw new Error(`Sale return failed: ${error.message}`);
    const updated = (await this.listSales()).find((s) => s.id === input.saleId);
    if (!updated) throw new Error('Sale not found after return');
    return updated;
  },
};
