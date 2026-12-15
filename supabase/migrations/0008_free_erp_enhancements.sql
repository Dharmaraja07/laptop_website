-- SMARTTECH Universal Computer Sales & Service Management Platform
-- Migration 0008: Free-Tier ERP Enhancements (No Paid External APIs)
-- 1. Link authenticated customer_id in create_public_service_request
-- 2. Align complete_pos_sale tax discount math + service_billing channel
-- 3. Order stock reservation commit/release, cancellation/return review & invoice conversion RPCs
-- 4. Guest order lookup RPC (PII-safe)
-- 5. Product reviews & customer wishlists tables + RLS
-- 6. Customer device delete & admin expense delete policies

-- ============================================================================
-- 1. SCHEMA ENHANCEMENTS
-- ============================================================================

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS stock_committed BOOLEAN NOT NULL DEFAULT FALSE;

-- Allow customers to delete own unregistered/unused devices
DROP POLICY IF EXISTS "Customer delete own unused devices" ON public.service_devices;
CREATE POLICY "Customer delete own unused devices" ON public.service_devices
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.customers c
      WHERE c.id = customer_id AND c.profile_id = (select auth.uid())
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.service_requests sr WHERE sr.device_id = id
    )
  );

-- ============================================================================
-- 2. PRODUCT REVIEWS & CUSTOMER WISHLISTS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.product_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  profile_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewer_name TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title TEXT NOT NULL,
  comment TEXT NOT NULL,
  is_verified_purchase BOOLEAN NOT NULL DEFAULT FALSE,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_product_reviews_product
  ON public.product_reviews(product_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_product_reviews_updated_at ON public.product_reviews;
CREATE TRIGGER trg_product_reviews_updated_at
  BEFORE UPDATE ON public.product_reviews FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read published product reviews" ON public.product_reviews;
CREATE POLICY "Public read published product reviews" ON public.product_reviews
  FOR SELECT USING (is_published = TRUE OR public.is_staff());

DROP POLICY IF EXISTS "Authenticated users insert own reviews" ON public.product_reviews;
CREATE POLICY "Authenticated users insert own reviews" ON public.product_reviews
  FOR INSERT TO authenticated
  WITH CHECK (
    profile_id = (select auth.uid())
    AND (
      customer_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.customers c
        WHERE c.id = customer_id AND c.profile_id = (select auth.uid())
      )
    )
  );

DROP POLICY IF EXISTS "Users or staff manage own reviews" ON public.product_reviews;
CREATE POLICY "Users or staff manage own reviews" ON public.product_reviews
  FOR DELETE USING (profile_id = (select auth.uid()) OR public.is_admin_or_manager());

CREATE TABLE IF NOT EXISTS public.customer_wishlists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (customer_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_customer_wishlists_customer
  ON public.customer_wishlists(customer_id);

ALTER TABLE public.customer_wishlists ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Customer manage own wishlist" ON public.customer_wishlists;
CREATE POLICY "Customer manage own wishlist" ON public.customer_wishlists
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.customers c
      WHERE c.id = customer_id AND c.profile_id = (select auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.customers c
      WHERE c.id = customer_id AND c.profile_id = (select auth.uid())
    )
  );

-- ============================================================================
-- 3. FIX create_public_service_request TO LINK AUTHENTICATED CUSTOMER
-- ============================================================================

CREATE OR REPLACE FUNCTION public.create_public_service_request(
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_customer_email TEXT,
  p_device_category TEXT,
  p_device_brand TEXT,
  p_device_model TEXT,
  p_serial_number TEXT,
  p_accessories_received TEXT,
  p_reported_issue TEXT,
  p_physical_condition TEXT,
  p_customer_notes TEXT,
  p_expected_delivery_date DATE,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_existing RECORD;
  v_customer_id UUID;
  v_device_id UUID;
  v_status_id UUID;
  v_ticket_num TEXT;
  v_token TEXT;
  v_req_id UUID;
BEGIN
  IF p_idempotency_key IS NOT NULL THEN
    SELECT id, ticket_number, tracking_token INTO v_existing
    FROM public.service_requests
    WHERE idempotency_key = p_idempotency_key;

    IF FOUND THEN
      RETURN jsonb_build_object(
        'service_request_id', v_existing.id,
        'ticket_number', v_existing.ticket_number,
        'tracking_token', v_existing.tracking_token,
        'deduplicated', TRUE
      );
    END IF;
  END IF;

  IF (select auth.uid()) IS NOT NULL THEN
    SELECT id INTO v_customer_id FROM public.customers WHERE profile_id = (select auth.uid()) LIMIT 1;
  END IF;

  SELECT id INTO v_status_id FROM public.service_statuses WHERE code = 'request_received' LIMIT 1;
  IF v_status_id IS NULL THEN
    RAISE EXCEPTION 'Initial service status request_received is not configured';
  END IF;

  v_ticket_num := 'SRV-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(NEXTVAL('public.service_ticket_seq')::TEXT, 6, '0');
  v_token := UPPER(SUBSTRING(ENCODE(extensions.gen_random_bytes(4), 'hex') FROM 1 FOR 6));

  INSERT INTO public.service_devices (
    customer_id, device_category, brand, model, serial_number, accessories_received, physical_condition
  ) VALUES (
    v_customer_id, p_device_category, p_device_brand, p_device_model, NULLIF(p_serial_number, ''),
    NULLIF(p_accessories_received, ''), NULLIF(p_physical_condition, '')
  )
  RETURNING id INTO v_device_id;

  INSERT INTO public.service_requests (
    ticket_number, tracking_token, idempotency_key, customer_id, device_id, status_id,
    customer_name, customer_phone, customer_email, reported_issue, customer_notes, expected_delivery_date
  ) VALUES (
    v_ticket_num, v_token, p_idempotency_key, v_customer_id, v_device_id, v_status_id,
    p_customer_name, p_customer_phone, NULLIF(p_customer_email, ''), p_reported_issue,
    NULLIF(p_customer_notes, ''), p_expected_delivery_date
  )
  RETURNING id INTO v_req_id;

  INSERT INTO public.service_status_history (
    service_request_id, to_status_id, customer_visible, note
  ) VALUES (
    v_req_id, v_status_id, TRUE, 'Service request submitted online'
  );

  RETURN jsonb_build_object(
    'service_request_id', v_req_id,
    'ticket_number', v_ticket_num,
    'tracking_token', v_token,
    'deduplicated', FALSE
  );
END;
$$;

-- ============================================================================
-- 4. ALIGNED POS SALE RPC (PROPORTIONAL CART DISCOUNT TAX + SERVICE BILLING)
-- ============================================================================

DROP FUNCTION IF EXISTS public.complete_pos_sale(UUID, TEXT, TEXT, TEXT, TEXT, JSONB, JSONB, NUMERIC, TEXT, TEXT);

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
  p_idempotency_key TEXT DEFAULT NULL,
  p_channel TEXT DEFAULT 'pos',
  p_service_request_id UUID DEFAULT NULL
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
  v_line_tax_rate NUMERIC(5, 2);
  v_subtotal NUMERIC(12, 2) := 0;
  v_gross_tax NUMERIC(12, 2) := 0;
  v_gross_total NUMERIC(12, 2) := 0;
  v_safe_cart_disc NUMERIC(12, 2) := 0;
  v_tax_total NUMERIC(12, 2) := 0;
  v_total NUMERIC(12, 2) := 0;
  v_paid_total NUMERIC(12, 2) := 0;
  v_sale_item_id UUID;
  v_serial TEXT;
  v_channel TEXT := COALESCE(NULLIF(p_channel, ''), 'pos');
BEGIN
  IF public.current_user_role() NOT IN ('super_admin', 'admin', 'manager', 'sales_staff') THEN
    RAISE EXCEPTION 'Forbidden: POS authorization required';
  END IF;

  IF v_channel NOT IN ('pos', 'online', 'service_billing') THEN
    RAISE EXCEPTION 'Invalid sale channel';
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
    sale_number, idempotency_key, customer_id, service_request_id, channel, status, discount_amount, sales_staff_id, notes
  ) VALUES (
    v_sale_num, p_idempotency_key, p_customer_id, p_service_request_id, v_channel, 'completed', GREATEST(0, COALESCE(p_cart_discount, 0)), auth.uid(), p_notes
  )
  RETURNING id INTO v_sale_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_item ->> 'quantity')::INTEGER;
    IF v_qty <= 0 THEN RAISE EXCEPTION 'Quantity must be positive'; END IF;

    IF NULLIF(v_item ->> 'product_id', '') IS NOT NULL THEN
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
      v_line_tax_rate := COALESCE((v_item ->> 'tax_rate')::NUMERIC, v_prod.tax_rate);
    ELSE
      -- Service labor/custom charge line without physical SKU
      v_prod := NULL;
      v_unit_price := COALESCE((v_item ->> 'unit_price')::NUMERIC, 0);
      v_line_tax_rate := COALESCE((v_item ->> 'tax_rate')::NUMERIC, 18.00);
    END IF;

    v_item_disc := GREATEST(0, COALESCE((v_item ->> 'discount_amount')::NUMERIC, 0));
    v_line_sub := GREATEST(0, ROUND(v_qty * v_unit_price - v_item_disc, 2));
    v_line_tax := ROUND(v_line_sub * (v_line_tax_rate / 100.0), 2);

    INSERT INTO public.sale_items (
      sale_id, product_id, description, quantity, unit_price, discount_amount, tax_rate, tax_amount, line_total
    ) VALUES (
      v_sale_id,
      CASE WHEN v_prod.id IS NOT NULL THEN v_prod.id ELSE NULL END,
      COALESCE(NULLIF(v_item ->> 'description', ''), v_prod.name_en, 'Service Charge'),
      v_qty, v_unit_price, v_item_disc, v_line_tax_rate, v_line_tax, v_line_sub + v_line_tax
    )
    RETURNING id INTO v_sale_item_id;

    IF v_prod.id IS NOT NULL THEN
      INSERT INTO public.inventory_movements (
        product_id, movement_type, quantity_delta, reference_type, reference_id, performed_by, notes
      ) VALUES (
        v_prod.id, 'sale', -v_qty, 'sale', v_sale_id, auth.uid(), 'Sale ' || v_sale_num
      );

      IF v_item ? 'serial_numbers' THEN
        FOR v_serial IN SELECT jsonb_array_elements_text(v_item -> 'serial_numbers')
        LOOP
          UPDATE public.product_serial_numbers
          SET status = 'sold', sale_item_id = v_sale_item_id, updated_at = NOW()
          WHERE serial_number = TRIM(v_serial) AND product_id = v_prod.id AND status = 'in_stock';
        END LOOP;
      END IF;
    END IF;

    v_subtotal := v_subtotal + v_line_sub;
    v_gross_tax := v_gross_tax + v_line_tax;
  END LOOP;

  v_gross_total := ROUND(v_subtotal + v_gross_tax, 2);
  v_safe_cart_disc := LEAST(v_gross_total, GREATEST(0, ROUND(COALESCE(p_cart_discount, 0), 2)));
  v_total := GREATEST(0, ROUND(v_gross_total - v_safe_cart_disc, 2));
  v_tax_total := CASE WHEN v_gross_total > 0 THEN ROUND(v_gross_tax * (v_total / v_gross_total), 2) ELSE 0 END;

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
  SET subtotal = v_subtotal, tax_amount = v_tax_total, discount_amount = v_safe_cart_disc,
      total_amount = v_total, paid_amount = v_paid_total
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

-- ============================================================================
-- 5. ORDER LIFECYCLE, STOCK COMMIT/RELEASE, CANCELLATION/RETURN & GUEST TRACKING
-- ============================================================================

CREATE OR REPLACE FUNCTION public.track_customer_order(
  p_order_number TEXT,
  p_phone_last4 TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ord RECORD;
  v_items JSONB;
  v_hist JSONB;
BEGIN
  SELECT * INTO v_ord
  FROM public.orders
  WHERE UPPER(order_number) = UPPER(TRIM(p_order_number))
    AND RIGHT(REGEXP_REPLACE(customer_phone, '\D', '', 'g'), 4) = RIGHT(REGEXP_REPLACE(p_phone_last4, '\D', '', 'g'), 4)
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'product_name', product_name,
    'sku', sku,
    'quantity', quantity,
    'line_total', line_total
  )), '[]'::jsonb) INTO v_items
  FROM public.order_items WHERE order_id = v_ord.id;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'to_status', to_status,
    'note', note,
    'created_at', created_at
  ) ORDER BY created_at ASC), '[]'::jsonb) INTO v_hist
  FROM public.order_status_history WHERE order_id = v_ord.id;

  RETURN jsonb_build_object(
    'order_number', v_ord.order_number,
    'status', v_ord.status,
    'fulfillment_type', v_ord.fulfillment_type,
    'payment_method', v_ord.payment_method,
    'payment_status', v_ord.payment_status,
    'total_amount', v_ord.total_amount,
    'paid_amount', v_ord.paid_amount,
    'created_at', v_ord.created_at,
    'items', v_items,
    'history', v_hist
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.update_order_status_tx(
  p_order_id UUID,
  p_next_status TEXT,
  p_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ord RECORD;
  v_item RECORD;
  v_inv RECORD;
BEGIN
  IF public.current_user_role() NOT IN ('super_admin', 'admin', 'manager', 'sales_staff') THEN
    RAISE EXCEPTION 'Forbidden: Sales or admin authorization required';
  END IF;

  SELECT * INTO v_ord FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;

  -- Commit reserved stock when shipped or delivered (idempotent via stock_committed flag)
  IF p_next_status IN ('shipped', 'delivered') AND NOT v_ord.stock_committed THEN
    FOR v_item IN SELECT * FROM public.order_items WHERE order_id = p_order_id
    LOOP
      SELECT * INTO v_inv FROM public.inventory
      WHERE product_id = v_item.product_id AND warehouse_location = 'Main Store'
      FOR UPDATE;
      IF FOUND THEN
        UPDATE public.inventory
        SET quantity_reserved = GREATEST(0, quantity_reserved - v_item.quantity),
            quantity_on_hand = GREATEST(0, quantity_on_hand - v_item.quantity),
            updated_at = NOW()
        WHERE id = v_inv.id;

        INSERT INTO public.inventory_movements (
          product_id, variant_id, movement_type, quantity_delta, reference_type, reference_id, performed_by, notes
        ) VALUES (
          v_item.product_id, v_item.variant_id, 'sale', -v_item.quantity, 'order', p_order_id, auth.uid(),
          'Online Order ' || v_ord.order_number || ' dispatched'
        );
      END IF;
    END LOOP;

    UPDATE public.orders SET stock_committed = TRUE WHERE id = p_order_id;
  END IF;

  -- Release reserved stock (or restock if already committed) when cancelled
  IF p_next_status = 'cancelled' AND v_ord.status <> 'cancelled' THEN
    FOR v_item IN SELECT * FROM public.order_items WHERE order_id = p_order_id
    LOOP
      SELECT * INTO v_inv FROM public.inventory
      WHERE product_id = v_item.product_id AND warehouse_location = 'Main Store'
      FOR UPDATE;
      IF FOUND THEN
        IF v_ord.stock_committed THEN
          UPDATE public.inventory
          SET quantity_on_hand = quantity_on_hand + v_item.quantity, updated_at = NOW()
          WHERE id = v_inv.id;
        ELSE
          UPDATE public.inventory
          SET quantity_reserved = GREATEST(0, quantity_reserved - v_item.quantity), updated_at = NOW()
          WHERE id = v_inv.id;
        END IF;
      END IF;
    END LOOP;
    UPDATE public.orders SET stock_committed = FALSE WHERE id = p_order_id;
  END IF;

  UPDATE public.orders SET status = p_next_status, updated_at = NOW() WHERE id = p_order_id;

  INSERT INTO public.order_status_history (order_id, from_status, to_status, changed_by, note)
  VALUES (p_order_id, v_ord.status, p_next_status, auth.uid(), COALESCE(NULLIF(p_note, ''), 'Status updated to ' || p_next_status));

  RETURN jsonb_build_object('order_id', p_order_id, 'status', p_next_status);
END;
$$;

CREATE OR REPLACE FUNCTION public.review_order_cancellation(
  p_order_id UUID,
  p_decision TEXT,
  p_review_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.current_user_role() NOT IN ('super_admin', 'admin', 'manager', 'sales_staff') THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;
  IF p_decision NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Decision must be approved or rejected';
  END IF;

  UPDATE public.order_cancellations
  SET status = p_decision, reviewed_by = auth.uid(), review_note = p_review_note
  WHERE order_id = p_order_id AND status = 'requested';

  IF p_decision = 'approved' THEN
    PERFORM public.update_order_status_tx(p_order_id, 'cancelled', COALESCE(p_review_note, 'Cancellation approved by staff'));
  END IF;

  RETURN jsonb_build_object('order_id', p_order_id, 'decision', p_decision);
END;
$$;

CREATE OR REPLACE FUNCTION public.review_order_return(
  p_order_id UUID,
  p_decision TEXT,
  p_review_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ord RECORD;
  v_ret RECORD;
  v_item RECORD;
BEGIN
  IF public.current_user_role() NOT IN ('super_admin', 'admin', 'manager', 'sales_staff') THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;
  IF p_decision NOT IN ('approved', 'rejected', 'completed') THEN
    RAISE EXCEPTION 'Invalid return decision';
  END IF;

  SELECT * INTO v_ord FROM public.orders WHERE id = p_order_id FOR UPDATE;
  SELECT * INTO v_ret FROM public.order_returns WHERE order_id = p_order_id ORDER BY created_at DESC LIMIT 1 FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Return request not found'; END IF;

  UPDATE public.order_returns
  SET status = p_decision, reviewed_by = auth.uid(), review_note = p_review_note
  WHERE id = v_ret.id;

  IF p_decision IN ('approved', 'completed') THEN
    IF v_ret.condition = 'restock' AND v_ord.stock_committed THEN
      FOR v_item IN SELECT * FROM public.order_items WHERE order_id = p_order_id
      LOOP
        UPDATE public.inventory
        SET quantity_on_hand = quantity_on_hand + v_item.quantity, updated_at = NOW()
        WHERE product_id = v_item.product_id AND warehouse_location = 'Main Store';

        INSERT INTO public.inventory_movements (
          product_id, movement_type, quantity_delta, reference_type, reference_id, performed_by, notes
        ) VALUES (
          v_item.product_id, 'return_in', v_item.quantity, 'order_return', p_order_id, auth.uid(),
          'Order Return ' || v_ord.order_number
        );
      END LOOP;
    END IF;

    IF v_ord.paid_amount > 0 THEN
      INSERT INTO public.order_payments (order_id, method, amount, status, verified_by, notes)
      VALUES (p_order_id, 'refund', -v_ord.paid_amount, 'refunded', auth.uid(), COALESCE(p_review_note, 'Order return refund'));
      UPDATE public.orders SET payment_status = 'refunded' WHERE id = p_order_id;
    END IF;

    PERFORM public.update_order_status_tx(p_order_id, 'returned', COALESCE(p_review_note, 'Return completed'));
  ELSIF p_decision = 'rejected' THEN
    PERFORM public.update_order_status_tx(p_order_id, 'delivered', COALESCE(p_review_note, 'Return request declined'));
  END IF;

  RETURN jsonb_build_object('order_id', p_order_id, 'decision', p_decision);
END;
$$;

CREATE OR REPLACE FUNCTION public.convert_order_to_sale(p_order_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ord RECORD;
  v_item RECORD;
  v_sale_id UUID;
  v_sale_num TEXT;
  v_inv_num TEXT;
BEGIN
  IF public.current_user_role() NOT IN ('super_admin', 'admin', 'manager', 'sales_staff') THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  SELECT * INTO v_ord FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;

  IF v_ord.sale_id IS NOT NULL THEN
    SELECT s.sale_number, i.invoice_number INTO v_sale_num, v_inv_num
    FROM public.sales s JOIN public.invoices i ON i.sale_id = s.id WHERE s.id = v_ord.sale_id;
    RETURN jsonb_build_object('sale_id', v_ord.sale_id, 'sale_number', v_sale_num, 'invoice_number', v_inv_num);
  END IF;

  v_sale_num := 'SL-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(NEXTVAL('public.sale_number_seq')::TEXT, 6, '0');
  v_inv_num := 'INV-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(NEXTVAL('public.invoice_number_seq')::TEXT, 6, '0');

  INSERT INTO public.sales (
    sale_number, customer_id, channel, status, subtotal, discount_amount, tax_amount, total_amount, paid_amount, sales_staff_id, notes
  ) VALUES (
    v_sale_num, v_ord.customer_id, 'online', 'completed', v_ord.subtotal, v_ord.discount_amount, v_ord.tax_amount, v_ord.total_amount, v_ord.paid_amount, auth.uid(),
    'Online Order ' || v_ord.order_number
  )
  RETURNING id INTO v_sale_id;

  FOR v_item IN SELECT * FROM public.order_items WHERE order_id = p_order_id
  LOOP
    INSERT INTO public.sale_items (
      sale_id, product_id, variant_id, description, quantity, unit_price, tax_rate, tax_amount, line_total
    ) VALUES (
      v_sale_id, v_item.product_id, v_item.variant_id, v_item.product_name, v_item.quantity, v_item.unit_price, v_item.tax_rate, v_item.tax_amount, v_item.line_total
    );
  END LOOP;

  INSERT INTO public.invoices (
    invoice_number, sale_id, customer_id, billing_name, billing_phone, billing_address, status
  ) VALUES (
    v_inv_num, v_sale_id, v_ord.customer_id, v_ord.customer_name, v_ord.customer_phone,
    COALESCE(v_ord.shipping_address ->> 'addressLine1', ''),
    CASE WHEN v_ord.paid_amount >= v_ord.total_amount THEN 'paid' WHEN v_ord.paid_amount > 0 THEN 'partial' ELSE 'unpaid' END
  );

  UPDATE public.orders SET sale_id = v_sale_id, updated_at = NOW() WHERE id = p_order_id;

  RETURN jsonb_build_object('sale_id', v_sale_id, 'sale_number', v_sale_num, 'invoice_number', v_inv_num);
END;
$$;

-- ============================================================================
-- 6. GRANTS & SCHEMA CACHE RELOAD
-- ============================================================================

GRANT SELECT ON public.product_reviews TO anon, authenticated;
GRANT INSERT, DELETE ON public.product_reviews TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.customer_wishlists TO authenticated;

GRANT EXECUTE ON FUNCTION public.create_public_service_request(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, DATE, TEXT
) TO anon, authenticated;

GRANT EXECUTE ON FUNCTION public.track_customer_order(TEXT, TEXT) TO anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.complete_pos_sale(
  UUID, TEXT, TEXT, TEXT, TEXT, JSONB, JSONB, NUMERIC, TEXT, TEXT, TEXT, UUID
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.complete_pos_sale(
  UUID, TEXT, TEXT, TEXT, TEXT, JSONB, JSONB, NUMERIC, TEXT, TEXT, TEXT, UUID
) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.update_order_status_tx(UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_order_status_tx(UUID, TEXT, TEXT) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.review_order_cancellation(UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.review_order_cancellation(UUID, TEXT, TEXT) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.review_order_return(UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.review_order_return(UUID, TEXT, TEXT) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.convert_order_to_sale(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.convert_order_to_sale(UUID) TO authenticated;

NOTIFY pgrst, 'reload schema';
