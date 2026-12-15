-- SMARTTECH Universal Computer Sales & Service Management Platform
-- Migration 0006: Complete ERP Persistence, Enquiries, Ecommerce Orders (No Gateway),
-- Purchase Returns RPCs, Storage Policies, Staff Governance & Notification Center

-- ============================================================================
-- 1. SCHEMA ENHANCEMENTS FOR EXISTING TABLES
-- ============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS last_sign_in_at TIMESTAMPTZ;

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS is_offer BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS offer_badge_en TEXT,
  ADD COLUMN IF NOT EXISTS offer_badge_ta TEXT;

ALTER TABLE public.product_images
  ADD COLUMN IF NOT EXISTS storage_path TEXT;

ALTER TABLE public.website_settings
  ADD COLUMN IF NOT EXISTS upi_id TEXT,
  ADD COLUMN IF NOT EXISTS upi_qr_url TEXT,
  ADD COLUMN IF NOT EXISTS cod_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS store_pickup_enabled BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE public.purchase_returns
  ADD COLUMN IF NOT EXISTS credit_note_number TEXT,
  ADD COLUMN IF NOT EXISTS refund_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (refund_status IN ('pending', 'credit_note', 'partial_refund', 'refunded')),
  ADD COLUMN IF NOT EXISTS refunded_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (refunded_amount >= 0),
  ADD COLUMN IF NOT EXISTS attachment_url TEXT;

ALTER TABLE public.purchase_return_items
  ADD COLUMN IF NOT EXISTS po_item_id UUID REFERENCES public.purchase_order_items(id);

ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS type TEXT NOT NULL DEFAULT 'info',
  ADD COLUMN IF NOT EXISTS entity_type TEXT,
  ADD COLUMN IF NOT EXISTS entity_id TEXT;

-- ============================================================================
-- 2. SERVICE ATTACHMENTS & STORAGE BUCKETS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.service_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_request_id UUID NOT NULL REFERENCES public.service_requests(id) ON DELETE CASCADE,
  attachment_type TEXT NOT NULL DEFAULT 'device_photo'
    CHECK (attachment_type IN ('device_photo', 'condition_photo', 'diagnosis_photo', 'repair_progress', 'completion_photo', 'document')),
  storage_path TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size INTEGER NOT NULL CHECK (file_size > 0),
  uploaded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_service_attachments_req
  ON public.service_attachments(service_request_id, created_at DESC);

ALTER TABLE public.service_attachments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Customer read own service attachments" ON public.service_attachments;
CREATE POLICY "Customer read own service attachments" ON public.service_attachments
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.service_requests sr
      JOIN public.customers c ON c.id = sr.customer_id
      WHERE sr.id = service_request_id AND c.profile_id = auth.uid()
    )
    OR public.is_staff()
  );

DROP POLICY IF EXISTS "Customer or staff insert service attachments" ON public.service_attachments;
CREATE POLICY "Customer or staff insert service attachments" ON public.service_attachments
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.service_requests sr
      JOIN public.customers c ON c.id = sr.customer_id
      WHERE sr.id = service_request_id AND c.profile_id = auth.uid()
    )
    OR public.is_staff()
  );

DROP POLICY IF EXISTS "Staff delete service attachments" ON public.service_attachments;
CREATE POLICY "Staff delete service attachments" ON public.service_attachments
  FOR DELETE USING (public.is_staff());

-- Storage buckets (safe idempotent creation)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('product-images', 'product-images', TRUE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('service-attachments', 'service-attachments', FALSE, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public read product images bucket" ON storage.objects;
CREATE POLICY "Public read product images bucket" ON storage.objects
  FOR SELECT USING (bucket_id = 'product-images');

DROP POLICY IF EXISTS "Staff manage product images bucket" ON storage.objects;
CREATE POLICY "Staff manage product images bucket" ON storage.objects
  FOR ALL USING (
    bucket_id = 'product-images'
    AND public.current_user_role() IN ('super_admin', 'admin', 'manager', 'inventory_staff')
  )
  WITH CHECK (
    bucket_id = 'product-images'
    AND public.current_user_role() IN ('super_admin', 'admin', 'manager', 'inventory_staff')
  );

DROP POLICY IF EXISTS "Staff and ticket owners read service attachments bucket" ON storage.objects;
CREATE POLICY "Staff and ticket owners read service attachments bucket" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'service-attachments'
    AND (
      public.is_staff()
      OR EXISTS (
        SELECT 1 FROM public.service_attachments sa
        JOIN public.service_requests sr ON sr.id = sa.service_request_id
        JOIN public.customers c ON c.id = sr.customer_id
        WHERE sa.storage_path = name AND c.profile_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "Authenticated upload service attachments bucket" ON storage.objects;
CREATE POLICY "Authenticated upload service attachments bucket" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'service-attachments');

DROP POLICY IF EXISTS "Staff delete service attachments bucket" ON storage.objects;
CREATE POLICY "Staff delete service attachments bucket" ON storage.objects
  FOR DELETE USING (bucket_id = 'service-attachments' AND public.is_staff());

-- ============================================================================
-- 3. CUSTOMER ENQUIRIES & CONTACT INBOX
-- ============================================================================

CREATE SEQUENCE IF NOT EXISTS public.enquiry_ref_seq START 1;
CREATE SEQUENCE IF NOT EXISTS public.contact_ref_seq START 1;

CREATE TABLE IF NOT EXISTS public.product_enquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_id TEXT NOT NULL UNIQUE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new'
    CHECK (status IN ('new', 'assigned', 'contacted', 'quotation_prepared', 'quotation_sent', 'negotiation', 'converted', 'lost')),
  assigned_to UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  quotation_amount NUMERIC(12, 2),
  quotation_notes TEXT,
  internal_notes TEXT,
  converted_sale_id UUID REFERENCES public.sales(id) ON DELETE SET NULL,
  converted_order_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.enquiry_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id UUID NOT NULL REFERENCES public.product_enquiries(id) ON DELETE CASCADE,
  assigned_to UUID NOT NULL REFERENCES public.profiles(id),
  assigned_by UUID REFERENCES public.profiles(id),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.enquiry_activity_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id UUID NOT NULL REFERENCES public.product_enquiries(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_name TEXT NOT NULL,
  activity_type TEXT NOT NULL,
  note TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new'
    CHECK (status IN ('new', 'read', 'replied', 'resolved', 'archived')),
  assigned_to UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reply_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_product_enquiries_updated_at ON public.product_enquiries;
CREATE TRIGGER trg_product_enquiries_updated_at
  BEFORE UPDATE ON public.product_enquiries FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_contact_messages_updated_at ON public.contact_messages;
CREATE TRIGGER trg_contact_messages_updated_at
  BEFORE UPDATE ON public.contact_messages FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.product_enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enquiry_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enquiry_activity_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Sales and admin manage product enquiries" ON public.product_enquiries;
CREATE POLICY "Sales and admin manage product enquiries" ON public.product_enquiries
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff'));

DROP POLICY IF EXISTS "Sales and admin manage enquiry assignments" ON public.enquiry_assignments;
CREATE POLICY "Sales and admin manage enquiry assignments" ON public.enquiry_assignments
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff'));

DROP POLICY IF EXISTS "Sales and admin manage enquiry activity" ON public.enquiry_activity_history;
CREATE POLICY "Sales and admin manage enquiry activity" ON public.enquiry_activity_history
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff'));

DROP POLICY IF EXISTS "Staff manage contact messages" ON public.contact_messages;
CREATE POLICY "Staff manage contact messages" ON public.contact_messages
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff'));

CREATE OR REPLACE FUNCTION public.submit_public_enquiry(
  p_product_id UUID DEFAULT NULL,
  p_product_name TEXT DEFAULT 'General Hardware',
  p_customer_name TEXT DEFAULT '',
  p_phone TEXT DEFAULT '',
  p_email TEXT DEFAULT NULL,
  p_message TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ref TEXT;
  v_id UUID;
  v_customer_id UUID;
BEGIN
  IF LENGTH(TRIM(COALESCE(p_customer_name, ''))) < 2 OR LENGTH(TRIM(COALESCE(p_phone, ''))) < 6 THEN
    RAISE EXCEPTION 'Customer name and valid phone are required';
  END IF;

  v_ref := 'ENQ-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(NEXTVAL('public.enquiry_ref_seq')::TEXT, 5, '0');

  IF auth.uid() IS NOT NULL THEN
    SELECT id INTO v_customer_id FROM public.customers WHERE profile_id = auth.uid() LIMIT 1;
  END IF;

  INSERT INTO public.product_enquiries (
    reference_id, product_id, product_name, customer_id, customer_name, phone, email, message
  ) VALUES (
    v_ref, p_product_id, p_product_name, v_customer_id, TRIM(p_customer_name), TRIM(p_phone), NULLIF(TRIM(p_email), ''), TRIM(p_message)
  )
  RETURNING id INTO v_id;

  INSERT INTO public.enquiry_activity_history (
    enquiry_id, actor_id, actor_name, activity_type, note
  ) VALUES (
    v_id, auth.uid(), TRIM(p_customer_name), 'submitted', 'Enquiry submitted from storefront'
  );

  RETURN jsonb_build_object('id', v_id, 'reference_id', v_ref);
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_contact_message(
  p_name TEXT,
  p_phone TEXT,
  p_email TEXT DEFAULT NULL,
  p_subject TEXT DEFAULT '',
  p_message TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ref TEXT;
  v_id UUID;
BEGIN
  IF LENGTH(TRIM(COALESCE(p_name, ''))) < 2 OR LENGTH(TRIM(COALESCE(p_phone, ''))) < 6 THEN
    RAISE EXCEPTION 'Name and valid phone are required';
  END IF;

  v_ref := 'MSG-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(NEXTVAL('public.contact_ref_seq')::TEXT, 5, '0');

  INSERT INTO public.contact_messages (
    reference_id, name, phone, email, subject, message
  ) VALUES (
    v_ref, TRIM(p_name), TRIM(p_phone), NULLIF(TRIM(p_email), ''), TRIM(p_subject), TRIM(p_message)
  )
  RETURNING id INTO v_id;

  RETURN jsonb_build_object('id', v_id, 'reference_id', v_ref);
END;
$$;

-- ============================================================================
-- 4. ECOMMERCE CARTS & ORDERS (STRICTLY NO ONLINE PAYMENT GATEWAY)
-- ============================================================================

CREATE SEQUENCE IF NOT EXISTS public.order_number_seq START 1;

CREATE TABLE IF NOT EXISTS public.carts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL UNIQUE REFERENCES public.customers(id) ON DELETE CASCADE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id UUID NOT NULL REFERENCES public.carts(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE SET NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_cart_item_product_variant UNIQUE NULLS NOT DISTINCT (cart_id, product_id, variant_id)
);

CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL UNIQUE,
  idempotency_key TEXT UNIQUE,
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_email TEXT,
  fulfillment_type TEXT NOT NULL CHECK (fulfillment_type IN ('delivery', 'pickup')),
  shipping_address JSONB,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'confirmed', 'processing', 'ready_for_pickup', 'shipped', 'delivered', 'cancelled', 'return_requested', 'returned')),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'upi_manual', 'cod', 'in_store')),
  payment_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (payment_status IN ('pending', 'partially_paid', 'paid', 'refunded')),
  subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0,
  discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  tax_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  paid_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  upi_reference TEXT,
  payment_verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  payment_verified_at TIMESTAMPTZ,
  sale_id UUID REFERENCES public.sales(id) ON DELETE SET NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_customer ON public.orders(customer_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id),
  variant_id UUID REFERENCES public.product_variants(id),
  sku TEXT NOT NULL,
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(12, 2) NOT NULL CHECK (unit_price >= 0),
  tax_rate NUMERIC(5, 2) NOT NULL DEFAULT 18.00,
  tax_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  line_total NUMERIC(12, 2) NOT NULL CHECK (line_total >= 0)
);

CREATE TABLE IF NOT EXISTS public.order_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  from_status TEXT,
  to_status TEXT NOT NULL,
  changed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.order_cancellations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  requested_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'approved', 'rejected')),
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  review_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.order_returns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  requested_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reason TEXT NOT NULL,
  condition TEXT NOT NULL DEFAULT 'restock' CHECK (condition IN ('restock', 'damaged')),
  status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'approved', 'rejected', 'completed')),
  refund_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (refund_amount >= 0),
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  review_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.order_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  method TEXT NOT NULL CHECK (method IN ('cash', 'upi_manual', 'cod', 'in_store', 'refund')),
  amount NUMERIC(12, 2) NOT NULL,
  reference_number TEXT,
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'verified', 'rejected', 'refunded')),
  verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_orders_updated_at ON public.orders;
CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_cancellations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Customer manage own cart" ON public.carts;
CREATE POLICY "Customer manage own cart" ON public.carts
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.customers c WHERE c.id = customer_id AND c.profile_id = auth.uid())
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.customers c WHERE c.id = customer_id AND c.profile_id = auth.uid())
  );

DROP POLICY IF EXISTS "Customer manage own cart items" ON public.cart_items;
CREATE POLICY "Customer manage own cart items" ON public.cart_items
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.carts ct
      JOIN public.customers c ON c.id = ct.customer_id
      WHERE ct.id = cart_id AND c.profile_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.carts ct
      JOIN public.customers c ON c.id = ct.customer_id
      WHERE ct.id = cart_id AND c.profile_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Customer read own orders and staff manage" ON public.orders;
CREATE POLICY "Customer read own orders and staff manage" ON public.orders
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.customers c WHERE c.id = customer_id AND c.profile_id = auth.uid())
    OR public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff')
  );

DROP POLICY IF EXISTS "Staff manage orders" ON public.orders;
CREATE POLICY "Staff manage orders" ON public.orders
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff'));

DROP POLICY IF EXISTS "Customer read own order items" ON public.order_items;
CREATE POLICY "Customer read own order items" ON public.order_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      JOIN public.customers c ON c.id = o.customer_id
      WHERE o.id = order_id AND c.profile_id = auth.uid()
    )
    OR public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff')
  );

DROP POLICY IF EXISTS "Customer read own order history" ON public.order_status_history;
CREATE POLICY "Customer read own order history" ON public.order_status_history
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      JOIN public.customers c ON c.id = o.customer_id
      WHERE o.id = order_id AND c.profile_id = auth.uid()
    )
    OR public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff')
  );

DROP POLICY IF EXISTS "Customer manage own cancellations" ON public.order_cancellations;
CREATE POLICY "Customer manage own cancellations" ON public.order_cancellations
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      JOIN public.customers c ON c.id = o.customer_id
      WHERE o.id = order_id AND c.profile_id = auth.uid()
    )
    OR public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff')
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.orders o
      JOIN public.customers c ON c.id = o.customer_id
      WHERE o.id = order_id AND c.profile_id = auth.uid()
    )
    OR public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff')
  );

DROP POLICY IF EXISTS "Customer manage own order returns" ON public.order_returns;
CREATE POLICY "Customer manage own order returns" ON public.order_returns
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      JOIN public.customers c ON c.id = o.customer_id
      WHERE o.id = order_id AND c.profile_id = auth.uid()
    )
    OR public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff')
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.orders o
      JOIN public.customers c ON c.id = o.customer_id
      WHERE o.id = order_id AND c.profile_id = auth.uid()
    )
    OR public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff')
  );

DROP POLICY IF EXISTS "Customer read own order payments" ON public.order_payments;
CREATE POLICY "Customer read own order payments" ON public.order_payments
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      JOIN public.customers c ON c.id = o.customer_id
      WHERE o.id = order_id AND c.profile_id = auth.uid()
    )
    OR public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff')
  );

DROP POLICY IF EXISTS "Staff manage order payments" ON public.order_payments;
CREATE POLICY "Staff manage order payments" ON public.order_payments
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff'));

-- Server-side validated, idempotent customer order placement RPC (NO payment gateway)
CREATE OR REPLACE FUNCTION public.place_customer_order(
  p_items JSONB,
  p_fulfillment_type TEXT,
  p_payment_method TEXT,
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_customer_email TEXT DEFAULT NULL,
  p_shipping_address JSONB DEFAULT NULL,
  p_upi_reference TEXT DEFAULT NULL,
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
  v_customer_id UUID;
  v_order_id UUID;
  v_order_num TEXT;
  v_item JSONB;
  v_prod RECORD;
  v_var RECORD;
  v_inv RECORD;
  v_qty INTEGER;
  v_unit_price NUMERIC(12, 2);
  v_line_sub NUMERIC(12, 2);
  v_line_tax NUMERIC(12, 2);
  v_subtotal NUMERIC(12, 2) := 0;
  v_tax_total NUMERIC(12, 2) := 0;
  v_total NUMERIC(12, 2) := 0;
BEGIN
  IF p_payment_method NOT IN ('cash', 'upi_manual', 'cod', 'in_store') THEN
    RAISE EXCEPTION 'Unsupported payment method';
  END IF;

  IF p_idempotency_key IS NOT NULL THEN
    SELECT id, order_number, total_amount INTO v_existing
    FROM public.orders WHERE idempotency_key = p_idempotency_key;
    IF FOUND THEN
      RETURN jsonb_build_object(
        'order_id', v_existing.id,
        'order_number', v_existing.order_number,
        'total_amount', v_existing.total_amount,
        'deduplicated', TRUE
      );
    END IF;
  END IF;

  IF auth.uid() IS NOT NULL THEN
    SELECT id INTO v_customer_id FROM public.customers WHERE profile_id = auth.uid() LIMIT 1;
  END IF;

  v_order_num := 'ORD-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(NEXTVAL('public.order_number_seq')::TEXT, 6, '0');

  -- Payment status ALWAYS starts as 'pending' even when customer supplies manual UPI reference
  INSERT INTO public.orders (
    order_number, idempotency_key, customer_id, customer_name, customer_phone, customer_email,
    fulfillment_type, shipping_address, status, payment_method, payment_status, upi_reference, notes
  ) VALUES (
    v_order_num, p_idempotency_key, v_customer_id, TRIM(p_customer_name), TRIM(p_customer_phone),
    NULLIF(TRIM(p_customer_email), ''), p_fulfillment_type, p_shipping_address, 'pending',
    p_payment_method, 'pending', NULLIF(TRIM(p_upi_reference), ''), NULLIF(TRIM(p_notes), '')
  )
  RETURNING id INTO v_order_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := COALESCE((v_item ->> 'quantity')::INTEGER, 0);
    IF v_qty <= 0 THEN RAISE EXCEPTION 'Quantity must be positive'; END IF;

    SELECT * INTO v_prod
    FROM public.products
    WHERE id = (v_item ->> 'product_id')::UUID AND is_active = TRUE AND deleted_at IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'Product unavailable'; END IF;

    v_unit_price := v_prod.base_price;
    IF (v_item ->> 'variant_id') IS NOT NULL THEN
      SELECT * INTO v_var FROM public.product_variants
      WHERE id = (v_item ->> 'variant_id')::UUID AND product_id = v_prod.id AND is_active = TRUE;
      IF FOUND AND v_var.price_override IS NOT NULL THEN
        v_unit_price := v_var.price_override;
      END IF;
    END IF;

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
    SET quantity_reserved = quantity_reserved + v_qty, updated_at = NOW()
    WHERE id = v_inv.id;

    v_line_sub := ROUND(v_qty * v_unit_price, 2);
    v_line_tax := ROUND(v_line_sub * (v_prod.tax_rate / 100.0), 2);

    INSERT INTO public.order_items (
      order_id, product_id, variant_id, sku, product_name, quantity, unit_price, tax_rate, tax_amount, line_total
    ) VALUES (
      v_order_id, v_prod.id, NULLIF(v_item ->> 'variant_id', '')::UUID, v_prod.sku, v_prod.name_en,
      v_qty, v_unit_price, v_prod.tax_rate, v_line_tax, v_line_sub + v_line_tax
    );

    v_subtotal := v_subtotal + v_line_sub;
    v_tax_total := v_tax_total + v_line_tax;
  END LOOP;

  v_total := ROUND(v_subtotal + v_tax_total, 2);

  UPDATE public.orders
  SET subtotal = v_subtotal, tax_amount = v_tax_total, total_amount = v_total
  WHERE id = v_order_id;

  IF NULLIF(TRIM(p_upi_reference), '') IS NOT NULL THEN
    INSERT INTO public.order_payments (order_id, method, amount, reference_number, status, notes)
    VALUES (v_order_id, 'upi_manual', v_total, TRIM(p_upi_reference), 'submitted', 'Customer-submitted UPI reference awaiting staff verification');
  END IF;

  INSERT INTO public.order_status_history (order_id, to_status, changed_by, note)
  VALUES (v_order_id, 'pending', auth.uid(), 'Order placed online');

  IF v_customer_id IS NOT NULL THEN
    DELETE FROM public.cart_items
    WHERE cart_id IN (SELECT id FROM public.carts WHERE customer_id = v_customer_id);
  END IF;

  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'order_number', v_order_num,
    'total_amount', v_total,
    'deduplicated', FALSE
  );
END;
$$;

-- Staff order payment verification (marks manual UPI / Cash / COD as verified)
CREATE OR REPLACE FUNCTION public.verify_order_payment(
  p_order_id UUID,
  p_amount NUMERIC,
  p_method TEXT,
  p_reference TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order RECORD;
  v_new_paid NUMERIC(12, 2);
  v_new_status TEXT;
BEGIN
  IF public.current_user_role() NOT IN ('super_admin', 'admin', 'manager', 'sales_staff') THEN
    RAISE EXCEPTION 'Forbidden: Sales or admin authorization required';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF p_amount <= 0 THEN RAISE EXCEPTION 'Payment amount must be positive'; END IF;

  INSERT INTO public.order_payments (
    order_id, method, amount, reference_number, status, verified_by, notes
  ) VALUES (
    p_order_id, p_method, p_amount, NULLIF(TRIM(p_reference), ''), 'verified', auth.uid(), p_notes
  );

  v_new_paid := v_order.paid_amount + p_amount;
  v_new_status := CASE WHEN v_new_paid >= v_order.total_amount THEN 'paid' ELSE 'partially_paid' END;

  UPDATE public.orders
  SET paid_amount = v_new_paid,
      payment_status = v_new_status,
      payment_verified_by = auth.uid(),
      payment_verified_at = NOW(),
      updated_at = NOW()
  WHERE id = p_order_id;

  RETURN jsonb_build_object('order_id', p_order_id, 'paid_amount', v_new_paid, 'payment_status', v_new_status);
END;
$$;

-- ============================================================================
-- 5. PURCHASE RETURNS & POS SALE RETURN TRANSACTIONAL RPCs
-- ============================================================================

CREATE SEQUENCE IF NOT EXISTS public.purchase_return_seq START 1;

CREATE OR REPLACE FUNCTION public.create_purchase_return(
  p_purchase_order_id UUID,
  p_items JSONB,
  p_reason TEXT,
  p_credit_note_number TEXT DEFAULT NULL,
  p_refund_status TEXT DEFAULT 'pending',
  p_refunded_amount NUMERIC DEFAULT 0
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_po RECORD;
  v_ret_id UUID;
  v_ret_num TEXT;
  v_item JSONB;
  v_poi RECORD;
  v_qty INTEGER;
  v_already_ret INTEGER;
  v_inv RECORD;
  v_line_total NUMERIC(12, 2);
  v_total NUMERIC(12, 2) := 0;
BEGIN
  IF public.current_user_role() NOT IN ('super_admin', 'admin', 'manager', 'inventory_staff') THEN
    RAISE EXCEPTION 'Forbidden: Inventory authorization required';
  END IF;

  SELECT * INTO v_po FROM public.purchase_orders WHERE id = p_purchase_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Purchase order not found'; END IF;

  v_ret_num := 'PR-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(NEXTVAL('public.purchase_return_seq')::TEXT, 5, '0');

  INSERT INTO public.purchase_returns (
    return_number, purchase_order_id, supplier_id, total_amount, reason,
    credit_note_number, refund_status, refunded_amount, created_by
  ) VALUES (
    v_ret_num, p_purchase_order_id, v_po.supplier_id, 0, p_reason,
    NULLIF(TRIM(p_credit_note_number), ''), p_refund_status, COALESCE(p_refunded_amount, 0), auth.uid()
  )
  RETURNING id INTO v_ret_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := COALESCE((v_item ->> 'quantity')::INTEGER, 0);
    IF v_qty <= 0 THEN CONTINUE; END IF;

    SELECT * INTO v_poi
    FROM public.purchase_order_items
    WHERE id = (v_item ->> 'po_item_id')::UUID AND purchase_order_id = p_purchase_order_id
    FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Purchase order item not found'; END IF;

    SELECT COALESCE(SUM(pri.quantity), 0) INTO v_already_ret
    FROM public.purchase_return_items pri
    JOIN public.purchase_returns pr ON pr.id = pri.purchase_return_id
    WHERE pr.purchase_order_id = p_purchase_order_id
      AND pri.product_id = v_poi.product_id
      AND pr.id <> v_ret_id;

    IF (v_already_ret + v_qty) > v_poi.quantity_received THEN
      RAISE EXCEPTION 'Return quantity exceeds received quantity';
    END IF;

    SELECT * INTO v_inv
    FROM public.inventory
    WHERE product_id = v_poi.product_id AND warehouse_location = 'Main Store'
    FOR UPDATE;
    IF NOT FOUND OR (v_inv.quantity_on_hand - v_inv.quantity_reserved) < v_qty THEN
      RAISE EXCEPTION 'Insufficient stock available to return';
    END IF;

    UPDATE public.inventory
    SET quantity_on_hand = quantity_on_hand - v_qty, updated_at = NOW()
    WHERE id = v_inv.id;

    v_line_total := ROUND((v_qty * v_poi.unit_cost) * (1 + v_poi.tax_rate / 100.0), 2);
    v_total := v_total + v_line_total;

    INSERT INTO public.purchase_return_items (
      purchase_return_id, po_item_id, product_id, quantity, unit_cost, line_total
    ) VALUES (
      v_ret_id, v_poi.id, v_poi.product_id, v_qty, v_poi.unit_cost, v_line_total
    );

    INSERT INTO public.inventory_movements (
      product_id, movement_type, quantity_delta, reference_type, reference_id, performed_by, notes
    ) VALUES (
      v_poi.product_id, 'adjustment_out', -v_qty, 'purchase_return', v_ret_id, auth.uid(),
      'Purchase Return ' || v_ret_num || ': ' || p_reason
    );
  END LOOP;

  IF v_total <= 0 THEN
    RAISE EXCEPTION 'At least one item with positive return quantity is required';
  END IF;

  UPDATE public.purchase_returns SET total_amount = v_total WHERE id = v_ret_id;

  UPDATE public.suppliers
  SET outstanding_balance = GREATEST(0, outstanding_balance - v_total), updated_at = NOW()
  WHERE id = v_po.supplier_id;

  RETURN jsonb_build_object('id', v_ret_id, 'return_number', v_ret_num, 'total_amount', v_total);
END;
$$;

CREATE OR REPLACE FUNCTION public.process_pos_sale_return(
  p_sale_id UUID,
  p_items JSONB,
  p_reason TEXT,
  p_condition TEXT DEFAULT 'restock',
  p_refund_method TEXT DEFAULT 'cash'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sale RECORD;
  v_ret_id UUID;
  v_ret_num TEXT;
  v_item JSONB;
  v_si RECORD;
  v_already_ret INTEGER;
  v_qty INTEGER;
  v_refund_amt NUMERIC(12, 2);
  v_total_refund NUMERIC(12, 2) := 0;
BEGIN
  IF public.current_user_role() NOT IN ('super_admin', 'admin', 'manager') THEN
    RAISE EXCEPTION 'Forbidden: Refund authorization required';
  END IF;

  SELECT * INTO v_sale FROM public.sales WHERE id = p_sale_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Sale not found'; END IF;

  v_ret_num := 'RET-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(NEXTVAL('public.sale_return_seq')::TEXT, 5, '0');

  INSERT INTO public.sale_returns (
    return_number, sale_id, reason, condition, refund_method, refund_amount, processed_by
  ) VALUES (
    v_ret_num, p_sale_id, p_reason, p_condition, p_refund_method, 0, auth.uid()
  )
  RETURNING id INTO v_ret_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := COALESCE((v_item ->> 'quantity')::INTEGER, 0);
    IF v_qty <= 0 THEN CONTINUE; END IF;

    SELECT * INTO v_si FROM public.sale_items WHERE id = (v_item ->> 'sale_item_id')::UUID AND sale_id = p_sale_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Sale item not found'; END IF;

    SELECT COALESCE(SUM(sri.quantity), 0) INTO v_already_ret
    FROM public.sale_return_items sri
    WHERE sri.sale_item_id = v_si.id;

    IF (v_already_ret + v_qty) > v_si.quantity THEN
      RAISE EXCEPTION 'Return quantity exceeds sold quantity';
    END IF;

    v_refund_amt := ROUND((v_si.line_total / v_si.quantity) * v_qty, 2);
    v_total_refund := v_total_refund + v_refund_amt;

    INSERT INTO public.sale_return_items (
      sale_return_id, sale_item_id, product_id, quantity, refund_amount
    ) VALUES (
      v_ret_id, v_si.id, v_si.product_id, v_qty, v_refund_amt
    );

    IF p_condition = 'restock' AND v_si.product_id IS NOT NULL THEN
      UPDATE public.inventory
      SET quantity_on_hand = quantity_on_hand + v_qty, updated_at = NOW()
      WHERE product_id = v_si.product_id AND warehouse_location = 'Main Store';
    END IF;

    IF v_si.product_id IS NOT NULL THEN
      INSERT INTO public.inventory_movements (
        product_id, movement_type, quantity_delta, reference_type, reference_id, performed_by, notes
      ) VALUES (
        v_si.product_id,
        CASE WHEN p_condition = 'restock' THEN 'return_in' ELSE 'damaged' END,
        CASE WHEN p_condition = 'restock' THEN v_qty ELSE 0 END,
        'sale_return', v_ret_id, auth.uid(), 'Sale Return ' || v_ret_num
      );
    END IF;
  END LOOP;

  IF v_total_refund <= 0 THEN
    RAISE EXCEPTION 'Select at least one item quantity to return';
  END IF;

  UPDATE public.sale_returns SET refund_amount = v_total_refund WHERE id = v_ret_id;

  INSERT INTO public.payments (sale_id, method, amount, reference_number, recorded_by)
  VALUES (p_sale_id, 'refund', -v_total_refund, v_ret_num, auth.uid());

  UPDATE public.sales
  SET status = 'partial_refund', updated_at = NOW()
  WHERE id = p_sale_id;

  RETURN jsonb_build_object('id', v_ret_id, 'return_number', v_ret_num, 'refund_amount', v_total_refund);
END;
$$;

-- ============================================================================
-- 6. ADMIN GOVERNANCE: LAST SUPER ADMIN PROTECTION, STAFF ROLE UPDATES & CMS RLS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.protect_last_super_admin()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_old_slug TEXT;
  v_new_slug TEXT;
  v_other_active_super_admins INTEGER;
BEGIN
  SELECT slug INTO v_old_slug FROM public.roles WHERE id = OLD.role_id;
  SELECT slug INTO v_new_slug FROM public.roles WHERE id = NEW.role_id;

  IF v_old_slug = 'super_admin' AND (v_new_slug <> 'super_admin' OR NEW.is_active = FALSE OR NEW.deleted_at IS NOT NULL) THEN
    SELECT COUNT(*) INTO v_other_active_super_admins
    FROM public.profiles p
    JOIN public.roles r ON r.id = p.role_id
    WHERE r.slug = 'super_admin'
      AND p.is_active = TRUE
      AND p.deleted_at IS NULL
      AND p.id <> OLD.id;

    IF v_other_active_super_admins = 0 THEN
      RAISE EXCEPTION 'Cannot demote or deactivate the last active Super Admin';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_last_super_admin ON public.profiles;
CREATE TRIGGER trg_protect_last_super_admin
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_last_super_admin();

CREATE OR REPLACE FUNCTION public.admin_update_user_role_status(
  p_user_id UUID,
  p_role_slug TEXT,
  p_is_active BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_role TEXT;
  v_target_role_id UUID;
BEGIN
  v_caller_role := public.current_user_role();
  IF v_caller_role NOT IN ('super_admin', 'admin') THEN
    RAISE EXCEPTION 'Forbidden: Administrator authorization required';
  END IF;

  IF p_role_slug = 'super_admin' AND v_caller_role <> 'super_admin' THEN
    RAISE EXCEPTION 'Forbidden: Only Super Admin can assign Super Admin role';
  END IF;

  SELECT id INTO v_target_role_id FROM public.roles WHERE slug = p_role_slug;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invalid role slug'; END IF;

  UPDATE public.profiles
  SET role_id = v_target_role_id, is_active = p_is_active, updated_at = NOW()
  WHERE id = p_user_id;

  INSERT INTO public.audit_logs (actor_id, action, table_name, record_id, new_data)
  VALUES (
    auth.uid(), 'UPDATE', 'profiles', p_user_id,
    jsonb_build_object('summary', 'Updated user role to ' || p_role_slug || ' (active=' || p_is_active || ')')
  );

  RETURN jsonb_build_object('user_id', p_user_id, 'role', p_role_slug, 'is_active', p_is_active);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_role_permissions(
  p_role_slug TEXT,
  p_permission_codes TEXT[]
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role_id UUID;
BEGIN
  IF public.current_user_role() NOT IN ('super_admin', 'admin') THEN
    RAISE EXCEPTION 'Forbidden: Administrator authorization required';
  END IF;

  IF p_role_slug IN ('super_admin', 'admin') THEN
    RAISE EXCEPTION 'Super Admin and Admin core permissions cannot be locked out';
  END IF;

  SELECT id INTO v_role_id FROM public.roles WHERE slug = p_role_slug;
  IF NOT FOUND THEN RAISE EXCEPTION 'Role not found'; END IF;

  DELETE FROM public.role_permissions WHERE role_id = v_role_id;

  INSERT INTO public.role_permissions (role_id, permission_id)
  SELECT v_role_id, perm.id
  FROM public.permissions perm
  WHERE perm.code = ANY(p_permission_codes);

  INSERT INTO public.audit_logs (actor_id, action, table_name, new_data)
  VALUES (
    auth.uid(), 'UPDATE', 'role_permissions',
    jsonb_build_object('summary', 'Updated ' || p_role_slug || ' permissions')
  );

  RETURN jsonb_build_object('role', p_role_slug, 'count', COALESCE(array_length(p_permission_codes, 1), 0));
END;
$$;

-- Additional CMS, Catalog & Audit RLS Policies for Supabase-first writes
DROP POLICY IF EXISTS "Admin manage faqs" ON public.faqs;
CREATE POLICY "Admin manage faqs" ON public.faqs
  FOR ALL USING (public.is_admin_or_manager()) WITH CHECK (public.is_admin_or_manager());

DROP POLICY IF EXISTS "Admin manage testimonials" ON public.testimonials;
CREATE POLICY "Admin manage testimonials" ON public.testimonials
  FOR ALL USING (public.is_admin_or_manager()) WITH CHECK (public.is_admin_or_manager());

DROP POLICY IF EXISTS "Admin manage product categories" ON public.product_categories;
CREATE POLICY "Admin manage product categories" ON public.product_categories
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'inventory_staff'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'inventory_staff'));

DROP POLICY IF EXISTS "Admin manage brands" ON public.brands;
CREATE POLICY "Admin manage brands" ON public.brands
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'inventory_staff'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'inventory_staff'));

DROP POLICY IF EXISTS "Admin manage product images" ON public.product_images;
CREATE POLICY "Admin manage product images" ON public.product_images
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'inventory_staff'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'inventory_staff'));

DROP POLICY IF EXISTS "Admin manage service categories" ON public.service_categories;
CREATE POLICY "Admin manage service categories" ON public.service_categories
  FOR ALL USING (public.is_admin_or_manager()) WITH CHECK (public.is_admin_or_manager());

DROP POLICY IF EXISTS "Staff insert audit logs" ON public.audit_logs;
CREATE POLICY "Staff insert audit logs" ON public.audit_logs
  FOR INSERT WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "Staff send notifications" ON public.notifications;
CREATE POLICY "Staff send notifications" ON public.notifications
  FOR INSERT WITH CHECK (public.is_staff());
