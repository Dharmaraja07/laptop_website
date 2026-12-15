-- SMARTTECH Universal Computer Sales & Service Management Platform
-- Migration 0004: Transactional Service Center RPCs, Custom Status Management & Warranty Claims

-- ============================================================================
-- 1. WARRANTY CLAIMS TABLE & EXTRA FIELDS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.service_warranty_claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  warranty_id UUID NOT NULL REFERENCES public.service_warranties(id) ON DELETE CASCADE,
  claim_number TEXT NOT NULL UNIQUE,
  reported_issue TEXT NOT NULL,
  resolution_notes TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_review', 'approved', 'rejected', 'resolved')),
  handled_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_warranty_claims_warranty ON public.service_warranty_claims(warranty_id);

CREATE TRIGGER trg_warranty_claims_updated_at
  BEFORE UPDATE ON public.service_warranty_claims
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.service_warranty_claims ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Customer read own warranty claims" ON public.service_warranty_claims
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.service_warranties sw
      JOIN public.service_requests sr ON sr.id = sw.service_request_id
      JOIN public.customers c ON c.id = sr.customer_id
      WHERE sw.id = warranty_id AND c.profile_id = auth.uid()
    )
    OR public.is_staff()
  );

CREATE POLICY "Staff manage warranty claims" ON public.service_warranty_claims
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

-- Allow admins/managers to configure additional service workflow statuses
CREATE POLICY "Admin manage service statuses" ON public.service_statuses
  FOR ALL USING (public.is_admin_or_manager()) WITH CHECK (public.is_admin_or_manager());

-- ============================================================================
-- 2. ASSIGN TECHNICIAN RPC
-- ============================================================================

CREATE OR REPLACE FUNCTION public.assign_service_technician(
  p_service_request_id UUID,
  p_technician_id UUID,
  p_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tech_name TEXT;
  v_current_status UUID;
BEGIN
  IF NOT public.is_admin_or_manager() THEN
    RAISE EXCEPTION 'Forbidden: Only administrators or managers can assign technicians';
  END IF;

  SELECT full_name INTO v_tech_name
  FROM public.profiles p
  JOIN public.roles r ON r.id = p.role_id
  WHERE p.id = p_technician_id AND r.slug IN ('technician', 'manager', 'admin', 'super_admin') AND p.is_active = TRUE;

  IF v_tech_name IS NULL THEN
    RAISE EXCEPTION 'Technician profile not found or inactive';
  END IF;

  UPDATE public.service_assignments
  SET is_active = FALSE, unassigned_at = NOW()
  WHERE service_request_id = p_service_request_id AND is_active = TRUE;

  INSERT INTO public.service_assignments (service_request_id, technician_id, assigned_by, is_active)
  VALUES (p_service_request_id, p_technician_id, auth.uid(), TRUE);

  SELECT status_id INTO v_current_status FROM public.service_requests WHERE id = p_service_request_id;

  INSERT INTO public.service_status_history (
    service_request_id, from_status_id, to_status_id, changed_by, customer_visible, note
  ) VALUES (
    p_service_request_id,
    v_current_status,
    v_current_status,
    auth.uid(),
    FALSE,
    COALESCE(p_note, 'Assigned technician: ' || v_tech_name)
  );

  RETURN jsonb_build_object('assigned_to', v_tech_name, 'technician_id', p_technician_id);
END;
$$;

-- ============================================================================
-- 3. TRANSITION SERVICE WORKFLOW STATUS RPC (WITH APPROVAL GATE)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.transition_service_status(
  p_service_request_id UUID,
  p_to_status_code TEXT,
  p_note TEXT DEFAULT NULL,
  p_customer_visible BOOLEAN DEFAULT TRUE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_from_status_id UUID;
  v_to_status_id UUID;
  v_pending_estimate_count INTEGER;
BEGIN
  IF NOT public.is_staff() THEN
    RAISE EXCEPTION 'Forbidden: Staff role required';
  END IF;

  SELECT status_id INTO v_from_status_id
  FROM public.service_requests
  WHERE id = p_service_request_id AND deleted_at IS NULL;

  IF v_from_status_id IS NULL THEN
    RAISE EXCEPTION 'Service request not found';
  END IF;

  SELECT id INTO v_to_status_id
  FROM public.service_statuses
  WHERE code = p_to_status_code;

  IF v_to_status_id IS NULL THEN
    RAISE EXCEPTION 'Invalid status code: %', p_to_status_code;
  END IF;

  -- Enforce customer approval before starting repair when an estimate exists
  IF p_to_status_code = 'repair_in_progress' THEN
    SELECT COUNT(*) INTO v_pending_estimate_count
    FROM public.service_estimates
    WHERE service_request_id = p_service_request_id
      AND approval_status IN ('pending', 'rejected');

    IF v_pending_estimate_count > 0 THEN
      RAISE EXCEPTION 'Customer estimate approval is required before starting repair';
    END IF;
  END IF;

  UPDATE public.service_requests
  SET
    status_id = v_to_status_id,
    delivered_at = CASE WHEN p_to_status_code = 'delivered' THEN NOW() ELSE delivered_at END
  WHERE id = p_service_request_id;

  INSERT INTO public.service_status_history (
    service_request_id, from_status_id, to_status_id, changed_by, customer_visible, note
  ) VALUES (
    p_service_request_id, v_from_status_id, v_to_status_id, auth.uid(), p_customer_visible, p_note
  );

  RETURN jsonb_build_object('status_code', p_to_status_code, 'status_id', v_to_status_id);
END;
$$;

-- ============================================================================
-- 4. PREPARE ESTIMATE & CUSTOMER APPROVAL RPCs
-- ============================================================================

CREATE SEQUENCE IF NOT EXISTS public.service_estimate_seq START 1;

CREATE OR REPLACE FUNCTION public.prepare_service_estimate(
  p_service_request_id UUID,
  p_items JSONB,
  p_discount_amount NUMERIC DEFAULT 0,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_est_id UUID;
  v_est_num TEXT;
  v_parts_total NUMERIC(12, 2) := 0;
  v_labor_total NUMERIC(12, 2) := 0;
  v_other_total NUMERIC(12, 2) := 0;
  v_tax_total NUMERIC(12, 2) := 0;
  v_final_total NUMERIC(12, 2) := 0;
  v_item JSONB;
  v_line_sub NUMERIC(12, 2);
  v_line_tax NUMERIC(12, 2);
  v_tax_rate NUMERIC(5, 2);
BEGIN
  IF NOT public.is_staff() THEN
    RAISE EXCEPTION 'Forbidden: Staff role required';
  END IF;

  v_est_num := 'EST-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(NEXTVAL('public.service_estimate_seq')::TEXT, 4, '0');

  INSERT INTO public.service_estimates (
    service_request_id, estimate_number, discount_amount, approval_status, notes, created_by
  ) VALUES (
    p_service_request_id, v_est_num, GREATEST(0, COALESCE(p_discount_amount, 0)), 'pending', p_notes, auth.uid()
  )
  RETURNING id INTO v_est_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_line_sub := COALESCE((v_item ->> 'quantity')::INTEGER, 1) * COALESCE((v_item ->> 'unit_price')::NUMERIC, 0);
    v_tax_rate := COALESCE((v_item ->> 'tax_rate')::NUMERIC, 18.00);
    v_line_tax := ROUND(v_line_sub * (v_tax_rate / 100.0), 2);

    INSERT INTO public.service_estimate_items (
      estimate_id, item_type, description, quantity, unit_price, tax_rate, line_total
    ) VALUES (
      v_est_id,
      v_item ->> 'item_type',
      v_item ->> 'description',
      COALESCE((v_item ->> 'quantity')::INTEGER, 1),
      COALESCE((v_item ->> 'unit_price')::NUMERIC, 0),
      v_tax_rate,
      v_line_sub + v_line_tax
    );

    IF (v_item ->> 'item_type') = 'part' THEN
      v_parts_total := v_parts_total + v_line_sub;
    ELSIF (v_item ->> 'item_type') = 'labor' THEN
      v_labor_total := v_labor_total + v_line_sub;
    ELSE
      v_other_total := v_other_total + v_line_sub;
    END IF;
    v_tax_total := v_tax_total + v_line_tax;
  END LOOP;

  v_final_total := GREATEST(0, v_parts_total + v_labor_total + v_other_total + v_tax_total - GREATEST(0, COALESCE(p_discount_amount, 0)));

  UPDATE public.service_estimates
  SET
    parts_total = v_parts_total,
    labor_total = v_labor_total,
    other_charges = v_other_total,
    tax_amount = v_tax_total,
    final_amount = v_final_total
  WHERE id = v_est_id;

  PERFORM public.transition_service_status(
    p_service_request_id,
    'waiting_approval',
    'Estimate ' || v_est_num || ' prepared (₹' || v_final_total::TEXT || '). Awaiting customer approval.',
    TRUE
  );

  RETURN jsonb_build_object(
    'estimate_id', v_est_id,
    'estimate_number', v_est_num,
    'final_amount', v_final_total
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.respond_to_service_estimate(
  p_estimate_id UUID,
  p_decision TEXT,
  p_customer_name TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_est RECORD;
  v_is_owner BOOLEAN;
  v_next_status TEXT;
  v_to_status_id UUID;
  v_from_status_id UUID;
BEGIN
  IF p_decision NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Invalid decision: must be approved or rejected';
  END IF;

  SELECT se.*, sr.customer_id, sr.status_id AS current_status_id
  INTO v_est
  FROM public.service_estimates se
  JOIN public.service_requests sr ON sr.id = se.service_request_id
  WHERE se.id = p_estimate_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Estimate not found';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.customers c WHERE c.id = v_est.customer_id AND c.profile_id = auth.uid()
  ) INTO v_is_owner;

  IF NOT (v_is_owner OR public.is_admin_or_manager()) THEN
    RAISE EXCEPTION 'Forbidden: Only the ticket owner or manager can respond to this estimate';
  END IF;

  UPDATE public.service_estimates
  SET
    approval_status = p_decision,
    approved_at = NOW(),
    approved_by_customer_name = COALESCE(p_customer_name, approved_by_customer_name)
  WHERE id = p_estimate_id;

  v_next_status := CASE WHEN p_decision = 'approved' THEN 'approved' ELSE 'estimate_prepared' END;
  v_from_status_id := v_est.current_status_id;
  SELECT id INTO v_to_status_id FROM public.service_statuses WHERE code = v_next_status;

  UPDATE public.service_requests SET status_id = v_to_status_id WHERE id = v_est.service_request_id;

  INSERT INTO public.service_status_history (
    service_request_id, from_status_id, to_status_id, changed_by, customer_visible, note
  ) VALUES (
    v_est.service_request_id,
    v_from_status_id,
    v_to_status_id,
    auth.uid(),
    TRUE,
    'Estimate ' || v_est.estimate_number || ' ' || p_decision || ' by customer.'
  );

  RETURN jsonb_build_object('estimate_id', p_estimate_id, 'approval_status', p_decision);
END;
$$;

-- ============================================================================
-- 5. TRANSACTION-SAFE SPARE PARTS CONSUMPTION & WARRANTY GENERATION
-- ============================================================================

CREATE OR REPLACE FUNCTION public.add_service_part_usage(
  p_service_request_id UUID,
  p_product_id UUID,
  p_quantity INTEGER
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_inv RECORD;
  v_unit_price NUMERIC(12, 2);
  v_part_id UUID;
BEGIN
  IF NOT public.is_staff() THEN
    RAISE EXCEPTION 'Forbidden: Staff role required';
  END IF;

  IF p_quantity <= 0 THEN
    RAISE EXCEPTION 'Quantity must be positive';
  END IF;

  SELECT base_price INTO v_unit_price FROM public.products WHERE id = p_product_id;
  IF v_unit_price IS NULL THEN
    RAISE EXCEPTION 'Product not found';
  END IF;

  SELECT * INTO v_inv
  FROM public.inventory
  WHERE product_id = p_product_id AND variant_id IS NULL
  ORDER BY quantity_on_hand DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND OR (v_inv.quantity_on_hand - v_inv.quantity_reserved) < p_quantity THEN
    RAISE EXCEPTION 'Insufficient available stock for this spare part';
  END IF;

  UPDATE public.inventory
  SET quantity_on_hand = quantity_on_hand - p_quantity, updated_at = NOW()
  WHERE id = v_inv.id;

  INSERT INTO public.inventory_movements (
    product_id, movement_type, quantity_delta, reference_type, reference_id, performed_by, notes
  ) VALUES (
    p_product_id, 'service_part', -p_quantity, 'service_request', p_service_request_id, auth.uid(),
    'Consumed in service repair'
  );

  INSERT INTO public.service_parts (
    service_request_id, product_id, quantity, unit_price, added_by
  ) VALUES (
    p_service_request_id, p_product_id, p_quantity, v_unit_price, auth.uid()
  )
  RETURNING id INTO v_part_id;

  RETURN jsonb_build_object('service_part_id', v_part_id, 'unit_price', v_unit_price);
END;
$$;

CREATE SEQUENCE IF NOT EXISTS public.service_warranty_seq START 1;

CREATE OR REPLACE FUNCTION public.issue_service_warranty(
  p_service_request_id UUID,
  p_warranty_days INTEGER DEFAULT 90,
  p_terms TEXT DEFAULT 'Covers replaced parts and repair labor against manufacturing or workmanship defects.'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_war_num TEXT;
  v_war_id UUID;
  v_start DATE := CURRENT_DATE;
  v_expiry DATE := CURRENT_DATE + GREATEST(0, p_warranty_days);
BEGIN
  IF NOT public.is_staff() THEN
    RAISE EXCEPTION 'Forbidden: Staff role required';
  END IF;

  v_war_num := 'WRN-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(NEXTVAL('public.service_warranty_seq')::TEXT, 4, '0');

  INSERT INTO public.service_warranties (
    service_request_id, warranty_number, warranty_days, start_date, expiry_date, terms
  ) VALUES (
    p_service_request_id, v_war_num, GREATEST(0, p_warranty_days), v_start, v_expiry, p_terms
  )
  ON CONFLICT (service_request_id) DO UPDATE SET
    warranty_days = EXCLUDED.warranty_days,
    start_date = EXCLUDED.start_date,
    expiry_date = EXCLUDED.expiry_date,
    terms = EXCLUDED.terms
  RETURNING id, warranty_number INTO v_war_id, v_war_num;

  RETURN jsonb_build_object(
    'warranty_id', v_war_id,
    'warranty_number', v_war_num,
    'start_date', v_start,
    'expiry_date', v_expiry
  );
END;
$$;
