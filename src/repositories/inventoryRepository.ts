import { requireSupabase } from '@/lib/supabase';
import type {
  CreateProductInput,
  PurchaseOrderInput,
  PurchaseReturnInput,
  StockAdjustmentInput,
  StockTransferInput,
  SupplierInput,
  SupplierPaymentInput,
} from '@/schemas/inventoryPos';
import type { UserProfile } from '@/types/auth';
import type {
  InventoryItemRecord,
  InventoryMovementRecord,
  ProductSerialRecord,
  PurchaseOrderRecord,
  PurchaseReturnRecord,
  PurchaseReturnRefundStatus,
  SerialStatus,
  SupplierPaymentRecord,
  SupplierRecord,
} from '@/types/inventory';

export const inventoryRepository = {
  async listInventory(): Promise<InventoryItemRecord[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('inventory')
      .select(
        `
        *,
        products (
          id, sku, barcode, name_en, base_price, cost_price, tax_rate, is_serialized, warranty_months,
          product_categories ( slug ),
          brands ( name )
        )
      `
      )
      .order('updated_at', { ascending: false });

    if (error) throw new Error(`Unable to load inventory: ${error.message}`);

    return (data ?? []).map((row) => {
      const p = row.products as Record<string, unknown> | null;
      const cat = p?.product_categories as Record<string, unknown> | null;
      const brand = p?.brands as Record<string, unknown> | null;
      return {
        id: row.id,
        productId: row.product_id,
        sku: String(p?.sku || ''),
        barcode: p?.barcode ? String(p.barcode) : undefined,
        productName: String(p?.name_en || ''),
        categorySlug: String(cat?.slug || 'accessories'),
        brandName: String(brand?.name || ''),
        warehouseLocation: row.warehouse_location,
        quantityOnHand: row.quantity_on_hand,
        quantityReserved: row.quantity_reserved,
        reorderLevel: row.reorder_level,
        costPrice: Number(p?.cost_price ?? 0),
        sellingPrice: Number(p?.base_price ?? 0),
        taxRate: Number(p?.tax_rate ?? 18),
        isSerialized: Boolean(p?.is_serialized),
        warrantyMonths: Number(p?.warranty_months ?? 12),
      };
    });
  },

  async createProduct(input: CreateProductInput, actor: UserProfile): Promise<InventoryItemRecord> {
    const client = requireSupabase();
    const sku = input.sku.trim().toUpperCase();
    const slug = `${input.nameEn
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString().slice(-4)}`;

    const { data: catRow, error: catErr } = await client
      .from('product_categories')
      .select('id')
      .eq('slug', input.categorySlug)
      .maybeSingle();
    if (catErr || !catRow) {
      throw new Error('Selected product category does not exist in database');
    }

    let brandId: string;
    const { data: brandRow } = await client
      .from('brands')
      .select('id')
      .ilike('name', input.brandName.trim())
      .maybeSingle();
    if (brandRow) {
      brandId = brandRow.id;
    } else {
      const brandSlug = input.brandName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const { data: createdBrand, error: brandErr } = await client
        .from('brands')
        .insert({ slug: brandSlug, name: input.brandName.trim() })
        .select('id')
        .single();
      if (brandErr || !createdBrand) {
        throw new Error(brandErr?.message || 'Unable to resolve brand');
      }
      brandId = createdBrand.id;
    }

    const { data: prod, error: prodErr } = await client
      .from('products')
      .insert({
        sku,
        barcode: input.barcode?.trim() || null,
        slug,
        category_id: catRow.id,
        brand_id: brandId,
        name_en: input.nameEn.trim(),
        name_ta: input.nameEn.trim(),
        base_price: input.sellingPrice,
        cost_price: input.costPrice,
        tax_rate: input.taxRate,
        is_serialized: input.isSerialized,
        warranty_months: input.warrantyMonths,
        is_active: true,
      })
      .select('*')
      .single();
    if (prodErr || !prod) throw new Error(`Failed to create product: ${prodErr?.message}`);

    const { data: invRow, error: invErr } = await client
      .from('inventory')
      .insert({
        product_id: prod.id,
        warehouse_location: 'Main Store',
        quantity_on_hand: input.initialStock,
        quantity_reserved: 0,
        reorder_level: input.reorderLevel,
      })
      .select('*')
      .single();
    if (invErr || !invRow) throw new Error(`Failed to initialize inventory: ${invErr?.message}`);

    if (input.initialStock > 0) {
      await client.from('inventory_movements').insert({
        product_id: prod.id,
        movement_type: 'adjustment_in',
        quantity_delta: input.initialStock,
        reference_type: 'opening_stock',
        performed_by: actor.id,
        notes: 'Initial opening stock',
      });
    }

    return {
      id: invRow.id,
      productId: prod.id,
      sku,
      barcode: input.barcode?.trim() || undefined,
      productName: input.nameEn.trim(),
      categorySlug: input.categorySlug,
      brandName: input.brandName,
      warehouseLocation: 'Main Store',
      quantityOnHand: input.initialStock,
      quantityReserved: 0,
      reorderLevel: input.reorderLevel,
      costPrice: input.costPrice,
      sellingPrice: input.sellingPrice,
      taxRate: input.taxRate,
      isSerialized: input.isSerialized,
      warrantyMonths: input.warrantyMonths,
    };
  },

  async adjustStock(input: StockAdjustmentInput, _actor: UserProfile): Promise<InventoryItemRecord> {
    const client = requireSupabase();
    const { error } = await client.rpc('adjust_inventory_stock', {
      p_product_id: input.productId,
      p_variant_id: null,
      p_quantity_change: input.quantityChange,
      p_reason: input.reason,
      p_notes: input.notes || null,
      p_warehouse_location: input.warehouseLocation,
    });
    if (error) throw new Error(error.message);
    const updatedList = await this.listInventory();
    const found = updatedList.find(
      (i) => i.productId === input.productId && i.warehouseLocation === input.warehouseLocation
    );
    if (!found) throw new Error('Inventory item not found');
    return found;
  },

  async transferStock(input: StockTransferInput, _actor: UserProfile): Promise<void> {
    const client = requireSupabase();
    const { error } = await client.rpc('transfer_inventory_stock', {
      p_product_id: input.productId,
      p_from_warehouse: input.fromWarehouse,
      p_to_warehouse: input.toWarehouse,
      p_quantity: input.quantity,
      p_notes: input.notes || null,
    });
    if (error) throw new Error(error.message);
  },

  async listSerialNumbers(): Promise<ProductSerialRecord[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('product_serial_numbers')
      .select('*, products ( sku, name_en )')
      .order('updated_at', { ascending: false });
    if (error) throw new Error(`Unable to load serial numbers: ${error.message}`);
    return (data ?? []).map((row) => {
      const p = Array.isArray(row.products) ? row.products[0] : row.products;
      return {
        id: row.id,
        productId: row.product_id,
        sku: String(p?.sku || ''),
        productName: String(p?.name_en || ''),
        serialNumber: row.serial_number,
        status: row.status as SerialStatus,
        notes: row.notes || undefined,
        updatedAt: row.updated_at,
      };
    });
  },

  async addSerialNumber(
    productId: string,
    serialNumber: string,
    poNumber?: string
  ): Promise<ProductSerialRecord> {
    const clean = serialNumber.trim().toUpperCase();
    if (!clean) throw new Error('Serial number is required');

    const client = requireSupabase();
    const { data, error } = await client
      .from('product_serial_numbers')
      .insert({
        product_id: productId,
        serial_number: clean,
        status: 'in_stock',
        notes: poNumber ? `PO ${poNumber}` : null,
      })
      .select('*, products ( sku, name_en )')
      .single();
    if (error) throw new Error(`Unable to register serial number: ${error.message}`);
    const p = Array.isArray(data.products) ? data.products[0] : data.products;
    return {
      id: data.id,
      productId: data.product_id,
      sku: String(p?.sku || ''),
      productName: String(p?.name_en || ''),
      serialNumber: data.serial_number,
      status: data.status as SerialStatus,
      purchaseOrderNumber: poNumber,
      updatedAt: data.updated_at,
    };
  },

  async listMovements(): Promise<InventoryMovementRecord[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('inventory_movements')
      .select('*, products ( sku, name_en ), profiles:performed_by ( full_name )')
      .order('created_at', { ascending: false })
      .limit(200);
    if (error) throw new Error(`Unable to load inventory movements: ${error.message}`);
    return (data ?? []).map((row) => {
      const p = Array.isArray(row.products) ? row.products[0] : row.products;
      const prof = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
      return {
        id: row.id,
        productId: row.product_id,
        sku: String(p?.sku || ''),
        productName: String(p?.name_en || ''),
        movementType: row.movement_type,
        quantityDelta: row.quantity_delta,
        referenceType: row.reference_type || undefined,
        performedByName: String(prof?.full_name || 'Staff'),
        notes: row.notes || undefined,
        createdAt: row.created_at,
      };
    });
  },

  async listSuppliers(): Promise<SupplierRecord[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('suppliers')
      .select('*')
      .is('deleted_at', null)
      .order('name', { ascending: true });
    if (error) throw new Error(`Unable to load suppliers: ${error.message}`);
    return (data ?? []).map((row) => ({
      id: row.id,
      supplierCode: row.supplier_code,
      name: row.name,
      contactPerson: row.contact_person || undefined,
      email: row.email || undefined,
      phone: row.phone,
      gstNumber: row.gst_number || undefined,
      address: row.address || undefined,
      paymentTerms: row.payment_terms || undefined,
      outstandingBalance: Number(row.outstanding_balance ?? 0),
      isActive: Boolean(row.is_active),
    }));
  },

  async createSupplier(input: SupplierInput): Promise<SupplierRecord> {
    const client = requireSupabase();
    const code = `SUP-${String(Date.now()).slice(-4)}`;
    const { data, error } = await client
      .from('suppliers')
      .insert({
        supplier_code: code,
        name: input.name,
        contact_person: input.contactPerson || null,
        phone: input.phone,
        email: input.email || null,
        gst_number: input.gstNumber || null,
        payment_terms: input.paymentTerms || 'Net 15 Days',
        outstanding_balance: 0,
        is_active: true,
      })
      .select('*')
      .single();
    if (error || !data) throw new Error(`Failed to create supplier: ${error?.message}`);
    return {
      id: data.id,
      supplierCode: data.supplier_code,
      name: data.name,
      contactPerson: data.contact_person || undefined,
      email: data.email || undefined,
      phone: data.phone,
      gstNumber: data.gst_number || undefined,
      paymentTerms: data.payment_terms || undefined,
      outstandingBalance: Number(data.outstanding_balance ?? 0),
      isActive: Boolean(data.is_active),
    };
  },

  async listPurchaseOrders(): Promise<PurchaseOrderRecord[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('purchase_orders')
      .select(
        `
        *,
        suppliers ( name ),
        purchase_order_items (
          *,
          products ( sku, name_en, is_serialized )
        )
      `
      )
      .order('created_at', { ascending: false });
    if (error) throw new Error(`Unable to load purchase orders: ${error.message}`);
    return (data ?? []).map((row) => {
      const sup = Array.isArray(row.suppliers) ? row.suppliers[0] : row.suppliers;
      const items = Array.isArray(row.purchase_order_items)
        ? (row.purchase_order_items as Record<string, unknown>[])
        : [];
      return {
        id: row.id,
        poNumber: row.po_number,
        supplierId: row.supplier_id,
        supplierName: String(sup?.name || ''),
        status: row.status,
        orderDate: row.order_date,
        expectedDate: row.expected_date || undefined,
        subtotal: Number(row.subtotal ?? 0),
        taxAmount: Number(row.tax_amount ?? 0),
        totalAmount: Number(row.total_amount ?? 0),
        paidAmount: Number(row.paid_amount ?? 0),
        notes: row.notes || undefined,
        items: items.map((it) => {
          const prod = it.products as Record<string, unknown> | null;
          return {
            id: String(it.id),
            productId: String(it.product_id),
            sku: String(prod?.sku || ''),
            productName: String(prod?.name_en || ''),
            isSerialized: Boolean(prod?.is_serialized),
            quantityOrdered: Number(it.quantity_ordered ?? 0),
            quantityReceived: Number(it.quantity_received ?? 0),
            unitCost: Number(it.unit_cost ?? 0),
            taxRate: Number(it.tax_rate ?? 18),
            lineTotal: Number(it.line_total ?? 0),
          };
        }),
      };
    });
  },

  async createPurchaseOrder(input: PurchaseOrderInput): Promise<PurchaseOrderRecord> {
    const client = requireSupabase();
    const inventory = await this.listInventory();
    let subtotal = 0;
    let taxAmount = 0;
    const itemPayloads = input.items.map((item) => {
      const inv = inventory.find((p) => p.productId === item.productId);
      if (!inv) throw new Error('Product not found');
      const lineSub = item.quantityOrdered * item.unitCost;
      const lineTax = Math.round(lineSub * (item.taxRate / 100) * 100) / 100;
      subtotal += lineSub;
      taxAmount += lineTax;
      return {
        product_id: inv.productId,
        quantity_ordered: item.quantityOrdered,
        unit_cost: item.unitCost,
        tax_rate: item.taxRate,
        line_total: lineSub + lineTax,
      };
    });

    const poNumber = `PO-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;
    const { data: poRow, error: poErr } = await client
      .from('purchase_orders')
      .insert({
        po_number: poNumber,
        supplier_id: input.supplierId,
        status: 'ordered',
        order_date: new Date().toISOString().slice(0, 10),
        expected_date: input.expectedDate || null,
        subtotal,
        tax_amount: taxAmount,
        total_amount: subtotal + taxAmount,
        paid_amount: 0,
        notes: input.notes || null,
      })
      .select('*')
      .single();
    if (poErr || !poRow) throw new Error(`Failed to create PO: ${poErr?.message}`);

    const { error: itemsErr } = await client
      .from('purchase_order_items')
      .insert(itemPayloads.map((p) => ({ ...p, purchase_order_id: poRow.id })));
    if (itemsErr) throw new Error(`Failed to create PO items: ${itemsErr.message}`);

    const created = (await this.listPurchaseOrders()).find((p) => p.id === poRow.id);
    if (!created) throw new Error('Purchase order created but could not be reloaded');
    return created;
  },

  async receivePurchaseOrder(
    poId: string,
    receipts: Array<{ poItemId: string; quantityReceived: number; serialNumbers?: string[] }>,
    _actor: UserProfile
  ): Promise<PurchaseOrderRecord> {
    const client = requireSupabase();
    const { error } = await client.rpc('receive_purchase_order', {
      p_purchase_order_id: poId,
      p_receipts: receipts.map((r) => ({
        po_item_id: r.poItemId,
        quantity_received: r.quantityReceived,
        serial_numbers: r.serialNumbers ?? [],
      })),
    });
    if (error) throw new Error(error.message);
    const updated = (await this.listPurchaseOrders()).find((p) => p.id === poId);
    if (!updated) throw new Error('PO not found');
    return updated;
  },

  async listSupplierPayments(): Promise<SupplierPaymentRecord[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('supplier_payments')
      .select('*, suppliers ( name ), purchase_orders ( po_number )')
      .order('paid_at', { ascending: false });
    if (error) throw new Error(`Unable to load supplier payments: ${error.message}`);
    return (data ?? []).map((row) => {
      const sup = Array.isArray(row.suppliers) ? row.suppliers[0] : row.suppliers;
      const po = Array.isArray(row.purchase_orders) ? row.purchase_orders[0] : row.purchase_orders;
      return {
        id: row.id,
        supplierId: row.supplier_id,
        supplierName: String(sup?.name || ''),
        poNumber: po?.po_number || undefined,
        amount: Number(row.amount ?? 0),
        method: row.method,
        referenceNumber: row.reference_number || undefined,
        paidAt: row.paid_at,
      };
    });
  },

  async recordSupplierPayment(input: SupplierPaymentInput): Promise<SupplierPaymentRecord> {
    const client = requireSupabase();
    const { data, error } = await client.rpc('record_supplier_payment', {
      p_supplier_id: input.supplierId,
      p_purchase_order_id: input.purchaseOrderId || null,
      p_amount: input.amount,
      p_method: input.method,
      p_reference: input.referenceNumber || null,
    });
    if (error) throw new Error(error.message);
    const suppliers = await this.listSuppliers();
    const sup = suppliers.find((s) => s.id === input.supplierId);
    return {
      id: String(data?.payment_id || `spay-${Date.now()}`),
      supplierId: input.supplierId,
      supplierName: sup?.name || 'Supplier',
      poNumber: input.purchaseOrderId || undefined,
      amount: input.amount,
      method: input.method,
      referenceNumber: input.referenceNumber || undefined,
      paidAt: new Date().toISOString(),
    };
  },

  async listPurchaseReturns(): Promise<PurchaseReturnRecord[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('purchase_returns')
      .select(
        `
        *,
        purchase_orders ( po_number ),
        suppliers ( name ),
        purchase_return_items ( *, products ( name_en ) )
      `
      )
      .order('created_at', { ascending: false });
    if (error) throw new Error(`Unable to load purchase returns: ${error.message}`);
    return (data ?? []).map((row) => {
      const po = Array.isArray(row.purchase_orders) ? row.purchase_orders[0] : row.purchase_orders;
      const sup = Array.isArray(row.suppliers) ? row.suppliers[0] : row.suppliers;
      const items = Array.isArray(row.purchase_return_items)
        ? (row.purchase_return_items as Record<string, unknown>[])
        : [];
      return {
        id: row.id,
        returnNumber: row.return_number,
        purchaseOrderId: row.purchase_order_id,
        poNumber: String(po?.po_number || ''),
        supplierId: row.supplier_id,
        supplierName: String(sup?.name || ''),
        totalAmount: Number(row.total_amount ?? 0),
        reason: row.reason,
        creditNoteNumber: row.credit_note_number || undefined,
        refundStatus: (row.refund_status as PurchaseReturnRefundStatus) || 'pending',
        refundedAmount: Number(row.refunded_amount ?? 0),
        attachmentUrl: row.attachment_url || undefined,
        items: items.map((it) => {
          const p = it.products as Record<string, unknown> | null;
          return {
            id: String(it.id),
            poItemId: it.po_item_id ? String(it.po_item_id) : undefined,
            productId: String(it.product_id),
            productName: String(p?.name_en || ''),
            quantity: Number(it.quantity ?? 0),
            unitCost: Number(it.unit_cost ?? 0),
            lineTotal: Number(it.line_total ?? 0),
          };
        }),
        createdAt: row.created_at,
      };
    });
  },

  async createPurchaseReturn(
    input: PurchaseReturnInput,
    _actor: UserProfile
  ): Promise<PurchaseReturnRecord> {
    const client = requireSupabase();
    const { data, error } = await client.rpc('create_purchase_return', {
      p_purchase_order_id: input.purchaseOrderId,
      p_items: input.items.map((i) => ({ po_item_id: i.poItemId, quantity: i.quantity })),
      p_reason: input.reason,
      p_credit_note_number: input.creditNoteNumber || null,
      p_refund_status: input.refundStatus,
      p_refunded_amount: input.refundedAmount,
    });
    if (error) throw new Error(`Purchase return failed: ${error.message}`);
    const all = await this.listPurchaseReturns();
    const created = all.find((pr) => pr.id === data?.id);
    if (!created) throw new Error('Purchase return created but could not reload record');
    return created;
  },

  async recordPurchaseReturnRefund(
    returnId: string,
    refundedAmount: number,
    refundStatus: PurchaseReturnRefundStatus,
    creditNoteNumber?: string
  ): Promise<PurchaseReturnRecord> {
    const client = requireSupabase();
    const { error } = await client
      .from('purchase_returns')
      .update({
        refunded_amount: refundedAmount,
        refund_status: refundStatus,
        credit_note_number: creditNoteNumber || null,
      })
      .eq('id', returnId);
    if (error) throw new Error(error.message);
    const updated = (await this.listPurchaseReturns()).find((p) => p.id === returnId);
    if (!updated) throw new Error('Purchase return not found');
    return updated;
  },

  async updateProduct(
    productId: string,
    patch: {
      nameEn: string;
      nameTa?: string;
      sellingPrice: number;
      costPrice: number;
      taxRate: number;
      reorderLevel: number;
      warrantyMonths: number;
      isFeatured?: boolean;
      isOffer?: boolean;
      offerBadgeEn?: string;
      isActive?: boolean;
    },
    _actor: UserProfile
  ): Promise<void> {
    const client = requireSupabase();
    const { error } = await client
      .from('products')
      .update({
        name_en: patch.nameEn.trim(),
        name_ta: (patch.nameTa || patch.nameEn).trim(),
        base_price: patch.sellingPrice,
        cost_price: patch.costPrice,
        tax_rate: patch.taxRate,
        warranty_months: patch.warrantyMonths,
        is_featured: patch.isFeatured ?? false,
        is_offer: patch.isOffer ?? false,
        offer_badge_en: patch.offerBadgeEn?.trim() || null,
        is_active: patch.isActive ?? true,
      })
      .eq('id', productId);
    if (error) throw new Error(error.message);

    await client
      .from('inventory')
      .update({ reorder_level: patch.reorderLevel })
      .eq('product_id', productId);
  },

  async listProductVariants(productId: string): Promise<
    Array<{ id: string; sku: string; variantName: string; priceOverride?: number; isActive: boolean }>
  > {
    const client = requireSupabase();
    const { data, error } = await client
      .from('product_variants')
      .select('id, sku, variant_name, price_override, is_active')
      .eq('product_id', productId)
      .order('created_at', { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => ({
      id: row.id,
      sku: row.sku,
      variantName: row.variant_name,
      priceOverride: row.price_override != null ? Number(row.price_override) : undefined,
      isActive: Boolean(row.is_active),
    }));
  },

  async saveProductVariant(
    productId: string,
    variant: { id?: string; sku: string; variantName: string; priceOverride?: number }
  ): Promise<void> {
    const client = requireSupabase();
    const isUuid = variant.id && /^[0-9a-f-]{36}$/i.test(variant.id);
    const { error } = await client.from('product_variants').upsert({
      ...(isUuid ? { id: variant.id } : {}),
      product_id: productId,
      sku: variant.sku.trim().toUpperCase(),
      variant_name: variant.variantName.trim(),
      price_override: variant.priceOverride ?? null,
      is_active: true,
    });
    if (error) throw new Error(error.message);
  },

  async deleteProductVariant(_productId: string, variantId: string): Promise<void> {
    const client = requireSupabase();
    const { error } = await client.from('product_variants').delete().eq('id', variantId);
    if (error) throw new Error(error.message);
  },

  async updateSupplier(
    supplierId: string,
    patch: Partial<SupplierInput> & { isActive?: boolean }
  ): Promise<void> {
    const client = requireSupabase();
    const { error } = await client
      .from('suppliers')
      .update({
        ...(patch.name ? { name: patch.name.trim() } : {}),
        ...(patch.contactPerson !== undefined
          ? { contact_person: patch.contactPerson || null }
          : {}),
        ...(patch.email !== undefined ? { email: patch.email || null } : {}),
        ...(patch.phone ? { phone: patch.phone.trim() } : {}),
        ...(patch.gstNumber !== undefined ? { gst_number: patch.gstNumber || null } : {}),
        ...(patch.paymentTerms !== undefined ? { payment_terms: patch.paymentTerms || null } : {}),
        ...(patch.isActive !== undefined ? { is_active: patch.isActive } : {}),
      })
      .eq('id', supplierId);
    if (error) throw new Error(error.message);
  },

  async cancelPurchaseOrder(poId: string): Promise<void> {
    const client = requireSupabase();
    const { error } = await client
      .from('purchase_orders')
      .update({ status: 'cancelled' })
      .eq('id', poId)
      .in('status', ['draft', 'ordered']);
    if (error) throw new Error(error.message);
  },

  async updateSerialStatus(
    serialId: string,
    status: SerialStatus,
    notes?: string
  ): Promise<void> {
    const client = requireSupabase();
    const { error } = await client
      .from('product_serial_numbers')
      .update({ status, notes: notes || null })
      .eq('id', serialId);
    if (error) throw new Error(error.message);
  },
};
