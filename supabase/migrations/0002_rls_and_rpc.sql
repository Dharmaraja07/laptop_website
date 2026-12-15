-- SMARTTECH Universal Computer Sales & Service Management Platform
-- Migration 0002: Row Level Security (RLS), Roles & Secure RPCs

-- Helper function: current user's role slug
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT r.slug
  FROM public.profiles p
  JOIN public.roles r ON r.id = p.role_id
  WHERE p.id = auth.uid() AND p.deleted_at IS NULL AND p.is_active = TRUE;
$$;

CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() IN (
    'super_admin', 'admin', 'manager', 'technician', 'sales_staff', 'inventory_staff'
  ), FALSE);
$$;

CREATE OR REPLACE FUNCTION public.is_admin_or_manager()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() IN ('super_admin', 'admin', 'manager'), FALSE);
$$;

-- Enable RLS across all tables
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_serial_numbers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_adjustments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_statuses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_diagnosis ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_estimates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_estimate_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_parts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_warranties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sale_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.website_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.website_banners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Public read-only policies for non-sensitive CMS & catalogue tables
CREATE POLICY "Public read active categories" ON public.product_categories
  FOR SELECT USING (is_active = TRUE AND deleted_at IS NULL);

CREATE POLICY "Public read active brands" ON public.brands
  FOR SELECT USING (is_active = TRUE);

CREATE POLICY "Public read active products" ON public.products
  FOR SELECT USING (is_active = TRUE AND deleted_at IS NULL);

CREATE POLICY "Public read product variants" ON public.product_variants
  FOR SELECT USING (is_active = TRUE);

CREATE POLICY "Public read product images" ON public.product_images
  FOR SELECT USING (TRUE);

CREATE POLICY "Public read inventory availability" ON public.inventory
  FOR SELECT USING (TRUE);

CREATE POLICY "Public read active services" ON public.service_categories
  FOR SELECT USING (is_available = TRUE);

CREATE POLICY "Public read service statuses" ON public.service_statuses
  FOR SELECT USING (TRUE);

CREATE POLICY "Public read website settings" ON public.website_settings
  FOR SELECT USING (TRUE);

CREATE POLICY "Public read active banners" ON public.website_banners
  FOR SELECT USING (is_active = TRUE);

CREATE POLICY "Public read featured testimonials" ON public.testimonials
  FOR SELECT USING (is_featured = TRUE);

CREATE POLICY "Public read active faqs" ON public.faqs
  FOR SELECT USING (is_active = TRUE);

-- Profiles & Customers strict isolation
CREATE POLICY "Users read own profile" ON public.profiles
  FOR SELECT USING (id = auth.uid() OR public.is_admin_or_manager());

CREATE POLICY "Users update own profile" ON public.profiles
  FOR UPDATE USING (id = auth.uid()) WITH CHECK (id = auth.uid());

CREATE POLICY "Customer read own customer record" ON public.customers
  FOR SELECT USING (profile_id = auth.uid() OR public.is_staff());

CREATE POLICY "Staff manage customers" ON public.customers
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY "Customer read own addresses" ON public.customer_addresses
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.customers c WHERE c.id = customer_id AND c.profile_id = auth.uid())
    OR public.is_staff()
  );

-- Service requests isolation: NO anonymous direct SELECT on service_requests
CREATE POLICY "Customer read own service requests" ON public.service_requests
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.customers c WHERE c.id = customer_id AND c.profile_id = auth.uid())
    OR public.is_admin_or_manager()
    OR (
      public.current_user_role() = 'technician'
      AND EXISTS (
        SELECT 1 FROM public.service_assignments sa
        WHERE sa.service_request_id = id AND sa.technician_id = auth.uid() AND sa.is_active = TRUE
      )
    )
    OR public.current_user_role() = 'sales_staff'
  );

-- Admin CMS management
CREATE POLICY "Admin manage website settings" ON public.website_settings
  FOR ALL USING (public.is_admin_or_manager()) WITH CHECK (public.is_admin_or_manager());

CREATE POLICY "Admin manage banners" ON public.website_banners
  FOR ALL USING (public.is_admin_or_manager()) WITH CHECK (public.is_admin_or_manager());

CREATE POLICY "Admin manage products" ON public.products
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'inventory_staff'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'inventory_staff'));

-- Secure ticket generator & public tracking RPC (exposes zero PII)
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

  SELECT id INTO v_status_id FROM public.service_statuses WHERE code = 'request_received' LIMIT 1;
  IF v_status_id IS NULL THEN
    RAISE EXCEPTION 'Initial service status request_received is not configured';
  END IF;

  v_ticket_num := 'SRV-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(NEXTVAL('public.service_ticket_seq')::TEXT, 6, '0');
  v_token := UPPER(SUBSTRING(ENCODE(extensions.gen_random_bytes(4), 'hex') FROM 1 FOR 6));

  INSERT INTO public.service_devices (
    device_category, brand, model, serial_number, accessories_received, physical_condition
  ) VALUES (
    p_device_category, p_device_brand, p_device_model, NULLIF(p_serial_number, ''),
    NULLIF(p_accessories_received, ''), NULLIF(p_physical_condition, '')
  )
  RETURNING id INTO v_device_id;

  INSERT INTO public.service_requests (
    ticket_number, tracking_token, idempotency_key, device_id, status_id,
    customer_name, customer_phone, customer_email, reported_issue, customer_notes, expected_delivery_date
  ) VALUES (
    v_ticket_num, v_token, p_idempotency_key, v_device_id, v_status_id,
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

-- Secure public ticket lookup requiring BOTH ticket_number and verification token (or last 4 of phone)
CREATE OR REPLACE FUNCTION public.track_service_ticket(
  p_ticket_number TEXT,
  p_verification TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req RECORD;
  v_history JSONB;
BEGIN
  SELECT
    sr.id,
    sr.ticket_number,
    sr.reported_issue,
    sr.expected_delivery_date,
    sr.created_at,
    sr.updated_at,
    ss.code AS status_code,
    ss.label_en AS status_label_en,
    ss.label_ta AS status_label_ta,
    ss.sort_order AS status_step,
    sd.device_category,
    sd.brand,
    sd.model
  INTO v_req
  FROM public.service_requests sr
  JOIN public.service_statuses ss ON ss.id = sr.status_id
  JOIN public.service_devices sd ON sd.id = sr.device_id
  WHERE UPPER(sr.ticket_number) = UPPER(TRIM(p_ticket_number))
    AND sr.deleted_at IS NULL
    AND (
      UPPER(sr.tracking_token) = UPPER(TRIM(p_verification))
      OR RIGHT(REGEXP_REPLACE(sr.customer_phone, '\D', '', 'g'), 4) = RIGHT(REGEXP_REPLACE(p_verification, '\D', '', 'g'), 4)
    );

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'status_code', st.code,
      'label_en', st.label_en,
      'label_ta', st.label_ta,
      'note', h.note,
      'timestamp', h.created_at
    ) ORDER BY h.created_at ASC
  ), '[]'::jsonb)
  INTO v_history
  FROM public.service_status_history h
  JOIN public.service_statuses st ON st.id = h.to_status_id
  WHERE h.service_request_id = v_req.id AND h.customer_visible = TRUE;

  RETURN jsonb_build_object(
    'ticket_number', v_req.ticket_number,
    'device', jsonb_build_object(
      'category', v_req.device_category,
      'brand', v_req.brand,
      'model', v_req.model
    ),
    'status', jsonb_build_object(
      'code', v_req.status_code,
      'label_en', v_req.status_label_en,
      'label_ta', v_req.status_label_ta,
      'step', v_req.status_step
    ),
    'reported_issue', v_req.reported_issue,
    'expected_delivery_date', v_req.expected_delivery_date,
    'created_at', v_req.created_at,
    'updated_at', v_req.updated_at,
    'history', v_history
  );
END;
$$;
