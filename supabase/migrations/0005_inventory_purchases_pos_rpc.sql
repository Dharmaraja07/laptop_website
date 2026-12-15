-- SMARTTECH Universal Computer Sales & Service Management Platform
-- Migration 0005: Inventory Control, Purchase Returns, Supplier Payments & Transactional POS RPCs

-- ============================================================================
-- 1. PURCHASE RETURNS, SUPPLIER PAYMENTS & SALE RETURNS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.purchase_returns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  return_number TEXT NOT NULL UNIQUE,
  purchase_order_id UUID NOT NULL REFERENCES public.purchase_orders(id),
  supplier_id UUID NOT NULL REFERENCES public.suppliers(id),
  total_amount NUMERIC(12, 2) NOT NULL CHECK (total_amount >= 0),
  reason TEXT NOT NULL,
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.purchase_return_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_return_id UUID NOT NULL REFERENCES public.purchase_returns(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_cost NUMERIC(12, 2) NOT NULL CHECK (unit_cost >= 0),
  line_total NUMERIC(12, 2) NOT NULL CHECK (line_total >= 0)
);

CREATE TABLE IF NOT EXISTS public.supplier_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id UUID NOT NULL REFERENCES public.suppliers(id),
  purchase_order_id UUID REFERENCES public.purchase_orders(id),
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  method TEXT NOT NULL CHECK (method IN ('cash', 'upi', 'bank_transfer', 'cheque')),
  reference_number TEXT,
  notes TEXT,
  recorded_by UUID REFERENCES public.profiles(id),
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.sale_returns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  return_number TEXT NOT NULL UNIQUE,
  idempotency_key TEXT UNIQUE,
  sale_id UUID NOT NULL REFERENCES public.sales(id),
  reason TEXT NOT NULL,
  condition TEXT NOT NULL CHECK (condition IN ('restock', 'damaged')),
  refund_method TEXT NOT NULL CHECK (refund_method IN ('cash', 'upi', 'card_manual', 'bank_transfer')),
  refund_amount NUMERIC(12, 2) NOT NULL CHECK (refund_amount >= 0),
  processed_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.sale_return_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_return_id UUID NOT NULL REFERENCES public.sale_returns(id) ON DELETE CASCADE,
  sale_item_id UUID NOT NULL REFERENCES public.sale_items(id),
  product_id UUID REFERENCES public.products(id),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  refund_amount NUMERIC(12, 2) NOT NULL CHECK (refund_amount >= 0)
);

ALTER TABLE public.purchase_returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_return_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supplier_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sale_returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sale_return_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Inventory and admin manage purchase returns" ON public.purchase_returns
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'inventory_staff'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'inventory_staff'));

CREATE POLICY "Inventory and admin manage purchase return items" ON public.purchase_return_items
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'inventory_staff'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'inventory_staff'));

CREATE POLICY "Inventory and admin manage supplier payments" ON public.supplier_payments
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'inventory_staff'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'inventory_staff'));

CREATE POLICY "Sales and admin manage sale returns" ON public.sale_returns
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff'));

CREATE POLICY "Sales and admin manage sale return items" ON public.sale_return_items
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff'));

-- ============================================================================
-- 2. TRANSACTION-SAFE INVENTORY ADJUSTMENT & TRANSFER RPCs
-- ============================================================================

CREATE OR REPLACE FUNCTION public.adjust_inventory_stock(
  p_product_id UUID,
  p_variant_id UUID DEFAULT NULL,
  p_quantity_change INTEGER DEFAULT 0,
  p_reason TEXT DEFAULT 'audit_correction',
  p_notes TEXT DEFAULT NULL,
  p_warehouse_location TEXT DEFAULT 'Main Store'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_inv RECORD;
  v_new_qty INTEGER;
  v_mov_type TEXT;
BEGIN
  IF public.current_user_role() NOT IN ('super_admin', 'admin', 'manager', 'inventory_staff') THEN
    RAISE EXCEPTION 'Forbidden: Inventory authorization required';
  END IF;

  IF p_quantity_change = 0 THEN
    RAISE EXCEPTION 'Quantity change cannot be zero';
  END IF;

  INSERT INTO public.inventory (product_id, variant_id, warehouse_location, quantity_on_hand)
  VALUES (p_product_id, p_variant_id, p_warehouse_location, 0)
  ON CONFLICT ON CONSTRAINT uq_inventory_product_variant_loc DO NOTHING;

  SELECT * INTO v_inv
  FROM public.inventory
  WHERE product_id = p_product_id
    AND variant_id IS NOT DISTINCT FROM p_variant_id
    AND warehouse_location = p_warehouse_location
  FOR UPDATE;

  v_new_qty := v_inv.quantity_on_hand + p_quantity_change;
  IF v_new_qty < v_inv.quantity_reserved THEN
    RAISE EXCEPTION 'Cannot reduce stock below reserved units (%)', v_inv.quantity_reserved;
  END IF;

  UPDATE public.inventory
  SET quantity_on_hand = v_new_qty, updated_at = NOW()
  WHERE id = v_inv.id;

  INSERT INTO public.stock_adjustments (
    product_id, variant_id, quantity_change, reason, notes, approved_by, created_by
  ) VALUES (
    p_product_id, p_variant_id, p_quantity_change, p_reason, p_notes, auth.uid(), auth.uid()
  );

  v_mov_type := CASE
    WHEN p_reason = 'damage' THEN 'damaged'
    WHEN p_quantity_change > 0 THEN 'adjustment_in'
    ELSE 'adjustment_out'
  END;

  INSERT INTO public.inventory_movements (
    product_id, variant_id, movement_type, quantity_delta, reference_type, performed_by, notes
  ) VALUES (
    p_product_id, p_variant_id, v_mov_type, p_quantity_change, 'stock_adjustment', auth.uid(),
    COALESCE(p_notes, p_reason)
  );

  RETURN jsonb_build_object('inventory_id', v_inv.id, 'quantity_on_hand', v_new_qty);
END;
$$;

CREATE OR REPLACE FUNCTION public.transfer_inventory_stock(
  p_product_id UUID,
  p_from_warehouse TEXT,
  p_to_warehouse TEXT,
  p_quantity INTEGER,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_src RECORD;
  v_dst RECORD;
BEGIN
  IF public.current_user_role() NOT IN ('super_admin', 'admin', 'manager', 'inventory_staff') THEN
    RAISE EXCEPTION 'Forbidden: Inventory authorization required';
  END IF;

  IF p_quantity <= 0 OR p_from_warehouse = p_to_warehouse THEN
    RAISE EXCEPTION 'Invalid transfer quantity or warehouse';
  END IF;

  SELECT * INTO v_src
  FROM public.inventory
  WHERE product_id = p_product_id AND variant_id IS NULL AND warehouse_location = p_from_warehouse
  FOR UPDATE;

  IF NOT FOUND OR (v_src.quantity_on_hand - v_src.quantity_reserved) < p_quantity THEN
    RAISE EXCEPTION 'Insufficient available stock in %', p_from_warehouse;
  END IF;

  INSERT INTO public.inventory (product_id, variant_id, warehouse_location, quantity_on_hand)
  VALUES (p_product_id, NULL, p_to_warehouse, 0)
  ON CONFLICT ON CONSTRAINT uq_inventory_product_variant_loc DO NOTHING;

  SELECT * INTO v_dst
  FROM public.inventory
  WHERE product_id = p_product_id AND variant_id IS NULL AND warehouse_location = p_to_warehouse
  FOR UPDATE;

  UPDATE public.inventory SET quantity_on_hand = quantity_on_hand - p_quantity, updated_at = NOW() WHERE id = v_src.id;
  UPDATE public.inventory SET quantity_on_hand = quantity_on_hand + p_quantity, updated_at = NOW() WHERE id = v_dst.id;

  INSERT INTO public.inventory_movements (
    product_id, movement_type, quantity_delta, reference_type, performed_by, notes
  ) VALUES (
    p_product_id, 'transfer', p_quantity, 'warehouse_transfer', auth.uid(),
    COALESCE(p_notes, 'Transfer ' || p_from_warehouse || ' -> ' || p_to_warehouse)
  );

  RETURN jsonb_build_object('from_qty', v_src.quantity_on_hand - p_quantity, 'to_qty', v_dst.quantity_on_hand + p_quantity);
END;
$$;

-- ============================================================================
-- 3. GOODS RECEIPT (PO) & SUPPLIER PAYMENT RPCs
-- ============================================================================

CREATE OR REPLACE FUNCTION public.receive_purchase_order(
  p_purchase_order_id UUID,
  p_receipts JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_po RECORD;
  v_item JSONB;
  v_poi RECORD;
  v_qty INTEGER;
  v_serial TEXT;
  v_added_value NUMERIC(12, 2) := 0;
  v_all_received BOOLEAN;
BEGIN
  IF public.current_user_role() NOT IN ('super_admin', 'admin', 'manager', 'inventory_staff') THEN
    RAISE EXCEPTION 'Forbidden: Inventory authorization required';
  END IF;

  SELECT * INTO v_po FROM public.purchase_orders WHERE id = p_purchase_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Purchase order not found';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_receipts)
  LOOP
    v_qty := COALESCE((v_item ->> 'quantity_received')::INTEGER, 0);
    IF v_qty <= 0 THEN CONTINUE; END IF;

    SELECT * INTO v_poi
    FROM public.purchase_order_items
    WHERE id = (v_item ->> 'po_item_id')::UUID AND purchase_order_id = p_purchase_order_id
    FOR UPDATE;

    IF NOT FOUND OR (v_poi.quantity_received + v_qty) > v_poi.quantity_ordered THEN
      RAISE EXCEPTION 'Received quantity exceeds ordered quantity';
    END IF;

    UPDATE public.purchase_order_items
    SET quantity_received = quantity_received + v_qty
    WHERE id = v_poi.id;

    INSERT INTO public.inventory (product_id, variant_id, warehouse_location, quantity_on_hand)
    VALUES (v_poi.product_id, v_poi.variant_id, 'Main Store', v_qty)
    ON CONFLICT ON CONSTRAINT uq_inventory_product_variant_loc
    DO UPDATE SET quantity_on_hand = public.inventory.quantity_on_hand + EXCLUDED.quantity_on_hand, updated_at = NOW();

    INSERT INTO public.inventory_movements (
      product_id, variant_id, movement_type, quantity_delta, reference_type, reference_id, performed_by, notes
    ) VALUES (
      v_poi.product_id, v_poi.variant_id, 'purchase_receipt', v_qty, 'purchase_order', p_purchase_order_id, auth.uid(),
      'Goods receipt for ' || v_po.po_number
    );

    IF v_item ? 'serial_numbers' THEN
      FOR v_serial IN SELECT jsonb_array_elements_text(v_item -> 'serial_numbers')
      LOOP
        INSERT INTO public.product_serial_numbers (
          product_id, variant_id, serial_number, status, purchase_order_id
        ) VALUES (
          v_poi.product_id, v_poi.variant_id, TRIM(v_serial), 'in_stock', p_purchase_order_id
        );
      END LOOP;
    END IF;

    v_added_value := v_added_value + ROUND((v_qty * v_poi.unit_cost) * (1 + v_poi.tax_rate / 100.0), 2);
  END LOOP;

  SELECT NOT EXISTS (
    SELECT 1 FROM public.purchase_order_items
    WHERE purchase_order_id = p_purchase_order_id AND quantity_received < quantity_ordered
  ) INTO v_all_received;

  UPDATE public.purchase_orders
  SET status = CASE WHEN v_all_received THEN 'received' ELSE 'partial' END, updated_at = NOW()
  WHERE id = p_purchase_order_id;

  UPDATE public.suppliers
  SET outstanding_balance = outstanding_balance + v_added_value, updated_at = NOW()
  WHERE id = v_po.supplier_id;

  RETURN jsonb_build_object('po_number', v_po.po_number, 'status', CASE WHEN v_all_received THEN 'received' ELSE 'partial' END);
END;
$$;

CREATE OR REPLACE FUNCTION public.record_supplier_payment(
  p_supplier_id UUID,
  p_purchase_order_id UUID DEFAULT NULL,
  p_amount NUMERIC DEFAULT 0,
  p_method TEXT DEFAULT 'bank_transfer',
  p_reference TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pay_id UUID;
BEGIN
  IF public.current_user_role() NOT IN ('super_admin', 'admin', 'manager', 'inventory_staff') THEN
    RAISE EXCEPTION 'Forbidden: Inventory or financial authorization required';
  END IF;

  IF p_amount <= 0 THEN
    RAISE EXCEPTION 'Payment amount must be positive';
  END IF;

  INSERT INTO public.supplier_payments (
    supplier_id, purchase_order_id, amount, method, reference_number, recorded_by
  ) VALUES (
    p_supplier_id, p_purchase_order_id, p_amount, p_method, NULLIF(p_reference, ''), auth.uid()
  )
  RETURNING id INTO v_pay_id;

  UPDATE public.suppliers
  SET outstanding_balance = GREATEST(0, outstanding_balance - p_amount), updated_at = NOW()
  WHERE id = p_supplier_id;

  IF p_purchase_order_id IS NOT NULL THEN
    UPDATE public.purchase_orders
    SET paid_amount = paid_amount + p_amount, updated_at = NOW()
    WHERE id = p_purchase_order_id;
  END IF;

  RETURN jsonb_build_object('payment_id', v_pay_id, 'amount', p_amount);
END;
$$;

-- ============================================================================
-- 4. TRANSACTION-SAFE POS SALE & RETURN RPCs
-- ============================================================================

CREATE SEQUENCE IF NOT EXISTS public.sale_number_seq START 1;
CREATE SEQUENCE IF NOT EXISTS public.invoice_number_seq START 1;
CREATE SEQUENCE IF NOT EXISTS public.sale_return_seq START 1;

CREATE OR REPLACE FUNCTION public.complete_pos_sale(
  p_customer_id UUID DEFAULT NULL,
  p_billing_name TEXT DEFAULT 'Walk-in Customer',
  p_billing_phone TEXT DEFAULT NULL,
  p_billing_address TEXT DEFAULT NULL,
  p_billing_gstin TEXT DEFAULT NULL,
  p_items JSONB DEFAULT '[]'::jsonb,
  p_payments JSONB DEFAULT '[]'::jsonb,
  p_cart_discount NUMERIC DEFAULT 0,
  p_notes TEXT DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing RECORD;
  v_sale_id UUID;
  v_sale_num TEXT;
  v_inv_num TEXT;
  v_item JSONB;
  v_pay JSONB;
  v_inv RECORD;
  v_prod RECORD;
  v_qty INTEGER;
  v_unit_price NUMERIC(12, 2);
  v_item_disc NUMERIC(12, 2);
  v_line_sub NUMERIC(12, 2);
  v_line_tax NUMERIC(12, 2);
  v_subtotal NUMERIC(12, 2) := 0;
  v_tax_total NUMERIC(12, 2) := 0;
  v_total NUMERIC(12, 2) := 0;
  v_paid_total NUMERIC(12, 2) := 0;
  v_sale_item_id UUID;
  v_serial TEXT;
BEGIN
  IF public.current_user_role() NOT IN ('super_admin', 'admin', 'manager', 'sales_staff') THEN
    RAISE EXCEPTION 'Forbidden: POS authorization required';
  END IF;

  IF p_idempotency_key IS NOT NULL THEN
    SELECT s.id, s.sale_number, i.invoice_number INTO v_existing
    FROM public.sales s
    JOIN public.invoices i ON i.sale_id = s.id
    WHERE s.idempotency_key = p_idempotency_key;
    IF FOUND THEN
      RETURN jsonb_build_object(
        'sale_id', v_existing.id,
        'sale_number', v_existing.sale_number,
        'invoice_number', v_existing.invoice_number,
        'deduplicated', TRUE
      );
    END IF;
  END IF;

  v_sale_num := 'SL-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(NEXTVAL('public.sale_number_seq')::TEXT, 6, '0');
  v_inv_num := 'INV-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(NEXTVAL('public.invoice_number_seq')::TEXT, 6, '0');

  INSERT INTO public.sales (
    sale_number, idempotency_key, customer_id, channel, status, discount_amount, sales_staff_id, notes
  ) VALUES (
    v_sale_num, p_idempotency_key, p_customer_id, 'pos', 'completed', GREATEST(0, COALESCE(p_cart_discount, 0)), auth.uid(), p_notes
  )
  RETURNING id INTO v_sale_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_item ->> 'quantity')::INTEGER;
    IF v_qty <= 0 THEN RAISE EXCEPTION 'Quantity must be positive'; END IF;

    SELECT * INTO v_prod FROM public.products WHERE id = (v_item ->> 'product_id')::UUID;
    IF NOT FOUND THEN RAISE EXCEPTION 'Product not found'; END IF;

    SELECT * INTO v_inv
    FROM public.inventory
    WHERE product_id = v_prod.id AND warehouse_location = 'Main Store'
    ORDER BY quantity_on_hand DESC
    LIMIT 1
    FOR UPDATE;

    IF NOT FOUND OR (v_inv.quantity_on_hand - v_inv.quantity_reserved) < v_qty THEN
      RAISE EXCEPTION 'Insufficient stock for %', v_prod.name_en;
    END IF;

    UPDATE public.inventory
    SET quantity_on_hand = quantity_on_hand - v_qty, updated_at = NOW()
    WHERE id = v_inv.id;

    v_unit_price := COALESCE((v_item ->> 'unit_price')::NUMERIC, v_prod.base_price);
    v_item_disc := GREATEST(0, COALESCE((v_item ->> 'discount_amount')::NUMERIC, 0));
    v_line_sub := GREATEST(0, ROUND(v_qty * v_unit_price - v_item_disc, 2));
    v_line_tax := ROUND(v_line_sub * (v_prod.tax_rate / 100.0), 2);

    INSERT INTO public.sale_items (
      sale_id, product_id, description, quantity, unit_price, discount_amount, tax_rate, tax_amount, line_total
    ) VALUES (
      v_sale_id, v_prod.id, v_prod.name_en, v_qty, v_unit_price, v_item_disc, v_prod.tax_rate, v_line_tax, v_line_sub + v_line_tax
    )
    RETURNING id INTO v_sale_item_id;

    INSERT INTO public.inventory_movements (
      product_id, movement_type, quantity_delta, reference_type, reference_id, performed_by, notes
    ) VALUES (
      v_prod.id, 'sale', -v_qty, 'sale', v_sale_id, auth.uid(), 'POS Sale ' || v_sale_num
    );

    IF v_item ? 'serial_numbers' THEN
      FOR v_serial IN SELECT jsonb_array_elements_text(v_item -> 'serial_numbers')
      LOOP
        UPDATE public.product_serial_numbers
        SET status = 'sold', sale_item_id = v_sale_item_id, updated_at = NOW()
        WHERE serial_number = TRIM(v_serial) AND product_id = v_prod.id AND status = 'in_stock';
      END LOOP;
    END IF;

    v_subtotal := v_subtotal + v_line_sub;
    v_tax_total := v_tax_total + v_line_tax;
  END LOOP;

  v_total := GREATEST(0, ROUND(v_subtotal + v_tax_total - GREATEST(0, COALESCE(p_cart_discount, 0)), 2));

  FOR v_pay IN SELECT * FROM jsonb_array_elements(p_payments)
  LOOP
    INSERT INTO public.payments (
      sale_id, method, amount, reference_number, recorded_by
    ) VALUES (
      v_sale_id,
      v_pay ->> 'method',
      (v_pay ->> 'amount')::NUMERIC,
      NULLIF(v_pay ->> 'reference_number', ''),
      auth.uid()
    );
    v_paid_total := v_paid_total + (v_pay ->> 'amount')::NUMERIC;
  END LOOP;

  UPDATE public.sales
  SET subtotal = v_subtotal, tax_amount = v_tax_total, total_amount = v_total, paid_amount = v_paid_total
  WHERE id = v_sale_id;

  INSERT INTO public.invoices (
    invoice_number, sale_id, customer_id, billing_name, billing_phone, billing_address, billing_gstin, status
  ) VALUES (
    v_inv_num, v_sale_id, p_customer_id, COALESCE(NULLIF(p_billing_name, ''), 'Walk-in Customer'),
    NULLIF(p_billing_phone, ''), NULLIF(p_billing_address, ''), NULLIF(p_billing_gstin, ''),
    CASE WHEN v_paid_total >= v_total THEN 'paid' WHEN v_paid_total > 0 THEN 'partial' ELSE 'unpaid' END
  );

  RETURN jsonb_build_object(
    'sale_id', v_sale_id,
    'sale_number', v_sale_num,
    'invoice_number', v_inv_num,
    'total_amount', v_total,
    'paid_amount', v_paid_total,
    'deduplicated', FALSE
  );
END;
$$;
