-- SMARTTECH Universal Computer Sales & Service Management Platform
-- Migration 0003: Auth Provisioning, Anti-Escalation Triggers, RBAC Permissions & Complete RLS

-- ============================================================================
-- 1. CUSTOMER SUPPORT REQUESTS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.customer_support_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_code TEXT NOT NULL UNIQUE,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general' CHECK (category IN ('general', 'order', 'service', 'warranty', 'billing')),
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high')),
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  staff_reply TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_support_requests_customer ON public.customer_support_requests(customer_id);

CREATE TRIGGER trg_support_requests_updated_at
  BEFORE UPDATE ON public.customer_support_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.customer_support_requests ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 2. GRANULAR PERMISSION CHECK FUNCTION
-- ============================================================================

CREATE OR REPLACE FUNCTION public.has_permission(p_permission_code TEXT)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.roles r ON r.id = p.role_id
    JOIN public.role_permissions rp ON rp.role_id = r.id
    JOIN public.permissions perm ON perm.id = rp.permission_id
    WHERE p.id = auth.uid()
      AND p.is_active = TRUE
      AND p.deleted_at IS NULL
      AND (r.slug = 'super_admin' OR perm.code = p_permission_code)
  );
$$;

-- ============================================================================
-- 3. ANTI-PRIVILEGE-ESCALATION TRIGGER ON PROFILES
-- ============================================================================

CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (NEW.role_id IS DISTINCT FROM OLD.role_id OR NEW.is_active IS DISTINCT FROM OLD.is_active) THEN
    IF COALESCE(public.current_user_role(), '') NOT IN ('super_admin', 'admin') THEN
      RAISE EXCEPTION 'Forbidden: Only administrators can modify user roles or activation status';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_profile_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_profile_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

-- ============================================================================
-- 4. AUTO-PROVISION CUSTOMER PROFILE ON SUPABASE AUTH SIGNUP
-- ============================================================================

CREATE SEQUENCE IF NOT EXISTS public.customer_code_seq START 1;

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_customer_role_id UUID;
  v_full_name TEXT;
  v_phone TEXT;
  v_locale TEXT;
  v_customer_code TEXT;
BEGIN
  SELECT id INTO v_customer_role_id FROM public.roles WHERE slug = 'customer' LIMIT 1;
  IF v_customer_role_id IS NULL THEN
    RAISE EXCEPTION 'System role customer is missing';
  END IF;

  v_full_name := COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''), SPLIT_PART(NEW.email, '@', 1));
  v_phone := NULLIF(TRIM(NEW.raw_user_meta_data ->> 'phone'), '');
  v_locale := CASE WHEN (NEW.raw_user_meta_data ->> 'preferred_locale') = 'ta' THEN 'ta' ELSE 'en' END;

  -- Strictly force 'customer' role on self-registration regardless of client metadata
  INSERT INTO public.profiles (id, role_id, full_name, email, phone, preferred_locale)
  VALUES (NEW.id, v_customer_role_id, v_full_name, NEW.email, v_phone, v_locale)
  ON CONFLICT (id) DO NOTHING;

  v_customer_code := 'CUST-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(NEXTVAL('public.customer_code_seq')::TEXT, 6, '0');

  INSERT INTO public.customers (profile_id, customer_code, full_name, email, phone)
  VALUES (NEW.id, v_customer_code, v_full_name, NEW.email, COALESCE(v_phone, 'Pending'))
  ON CONFLICT (profile_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_auth_user();

-- ============================================================================
-- 5. COMPLETE ROW LEVEL SECURITY POLICIES ACROSS ALL MODULES
-- ============================================================================

-- Roles & Permissions (authenticated read; admin/super_admin write)
CREATE POLICY "Authenticated read roles" ON public.roles
  FOR SELECT TO authenticated USING (TRUE);

CREATE POLICY "Super admin manage roles" ON public.roles
  FOR ALL USING (public.current_user_role() = 'super_admin')
  WITH CHECK (public.current_user_role() = 'super_admin');

CREATE POLICY "Authenticated read permissions" ON public.permissions
  FOR SELECT TO authenticated USING (TRUE);

CREATE POLICY "Authenticated read role_permissions" ON public.role_permissions
  FOR SELECT TO authenticated USING (TRUE);

-- Customers: customers can update only their own contact details
CREATE POLICY "Customer update own record" ON public.customers
  FOR UPDATE USING (profile_id = auth.uid())
  WITH CHECK (profile_id = auth.uid());

-- Customer Addresses: customer CRUD scoped strictly to own customer record
CREATE POLICY "Customer insert own addresses" ON public.customer_addresses
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.customers c WHERE c.id = customer_id AND c.profile_id = auth.uid())
    OR public.is_staff()
  );

CREATE POLICY "Customer update own addresses" ON public.customer_addresses
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.customers c WHERE c.id = customer_id AND c.profile_id = auth.uid())
    OR public.is_staff()
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.customers c WHERE c.id = customer_id AND c.profile_id = auth.uid())
    OR public.is_staff()
  );

CREATE POLICY "Customer delete own addresses" ON public.customer_addresses
  FOR DELETE USING (
    EXISTS (SELECT 1 FROM public.customers c WHERE c.id = customer_id AND c.profile_id = auth.uid())
    OR public.is_admin_or_manager()
  );

-- Service Devices: customer manages own registered devices; staff reads/manages
CREATE POLICY "Customer read own devices" ON public.service_devices
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.customers c WHERE c.id = customer_id AND c.profile_id = auth.uid())
    OR public.is_staff()
  );

CREATE POLICY "Customer insert own devices" ON public.service_devices
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.customers c WHERE c.id = customer_id AND c.profile_id = auth.uid())
    OR public.is_staff()
  );

CREATE POLICY "Customer update own devices" ON public.service_devices
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.customers c WHERE c.id = customer_id AND c.profile_id = auth.uid())
    OR public.is_staff()
  );

-- Service Requests: customer can insert own service requests; staff manages workflow
CREATE POLICY "Customer insert own service requests" ON public.service_requests
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.customers c WHERE c.id = customer_id AND c.profile_id = auth.uid())
    OR public.is_staff()
  );

CREATE POLICY "Staff update service requests" ON public.service_requests
  FOR UPDATE USING (public.is_staff())
  WITH CHECK (public.is_staff());

-- Service Status History, Assignments, Diagnosis, Estimates, Parts, Warranties
CREATE POLICY "Customer read own service history" ON public.service_status_history
  FOR SELECT USING (
    (customer_visible = TRUE AND EXISTS (
      SELECT 1 FROM public.service_requests sr
      JOIN public.customers c ON c.id = sr.customer_id
      WHERE sr.id = service_request_id AND c.profile_id = auth.uid()
    ))
    OR public.is_staff()
  );

CREATE POLICY "Staff insert service history" ON public.service_status_history
  FOR INSERT WITH CHECK (public.is_staff());

CREATE POLICY "Staff manage service assignments" ON public.service_assignments
  FOR ALL USING (public.is_admin_or_manager() OR technician_id = auth.uid())
  WITH CHECK (public.is_admin_or_manager());

CREATE POLICY "Staff manage service diagnosis" ON public.service_diagnosis
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY "Customer read own estimates" ON public.service_estimates
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.service_requests sr
      JOIN public.customers c ON c.id = sr.customer_id
      WHERE sr.id = service_request_id AND c.profile_id = auth.uid()
    )
    OR public.is_staff()
  );

CREATE POLICY "Staff manage estimates" ON public.service_estimates
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY "Customer read own estimate items" ON public.service_estimate_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.service_estimates se
      JOIN public.service_requests sr ON sr.id = se.service_request_id
      JOIN public.customers c ON c.id = sr.customer_id
      WHERE se.id = estimate_id AND c.profile_id = auth.uid()
    )
    OR public.is_staff()
  );

CREATE POLICY "Staff manage estimate items" ON public.service_estimate_items
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY "Staff manage service parts" ON public.service_parts
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY "Customer read own warranties" ON public.service_warranties
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.service_requests sr
      JOIN public.customers c ON c.id = sr.customer_id
      WHERE sr.id = service_request_id AND c.profile_id = auth.uid()
    )
    OR public.is_staff()
  );

CREATE POLICY "Staff manage warranties" ON public.service_warranties
  FOR ALL USING (public.is_admin_or_manager()) WITH CHECK (public.is_admin_or_manager());

-- Customer Support Requests
CREATE POLICY "Customer manage own support requests" ON public.customer_support_requests
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.customers c WHERE c.id = customer_id AND c.profile_id = auth.uid())
    OR public.is_staff()
  );

CREATE POLICY "Customer create own support requests" ON public.customer_support_requests
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.customers c WHERE c.id = customer_id AND c.profile_id = auth.uid())
  );

CREATE POLICY "Staff update support requests" ON public.customer_support_requests
  FOR UPDATE USING (public.is_staff()) WITH CHECK (public.is_staff());

-- Sales, Invoices, Payments (Strictly isolated from unauthorized roles & other customers)
CREATE POLICY "Customer read own sales" ON public.sales
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.customers c WHERE c.id = customer_id AND c.profile_id = auth.uid())
    OR public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff')
  );

CREATE POLICY "Sales and admin manage sales" ON public.sales
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff'));

CREATE POLICY "Customer read own sale items" ON public.sale_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.sales s
      JOIN public.customers c ON c.id = s.customer_id
      WHERE s.id = sale_id AND c.profile_id = auth.uid()
    )
    OR public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff')
  );

CREATE POLICY "Sales and admin manage sale items" ON public.sale_items
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff'));

CREATE POLICY "Customer read own invoices" ON public.invoices
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.customers c WHERE c.id = customer_id AND c.profile_id = auth.uid())
    OR public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff')
  );

CREATE POLICY "Sales and admin manage invoices" ON public.invoices
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff'));

CREATE POLICY "Customer read own payments" ON public.payments
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.sales s
      JOIN public.customers c ON c.id = s.customer_id
      WHERE s.id = sale_id AND c.profile_id = auth.uid()
    )
    OR public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff')
  );

CREATE POLICY "Sales and admin manage payments" ON public.payments
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'sales_staff'));

-- Inventory, Suppliers, Purchases, Expenses & Governance (Strictly role-gated)
CREATE POLICY "Inventory staff and admins manage inventory" ON public.inventory
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'inventory_staff'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'inventory_staff'));

CREATE POLICY "Staff read serial numbers" ON public.product_serial_numbers
  FOR SELECT USING (public.is_staff());

CREATE POLICY "Inventory staff manage serial numbers" ON public.product_serial_numbers
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'inventory_staff'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'inventory_staff'));

CREATE POLICY "Inventory staff read movements" ON public.inventory_movements
  FOR SELECT USING (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'inventory_staff'));

CREATE POLICY "Inventory staff insert movements" ON public.inventory_movements
  FOR INSERT WITH CHECK (public.is_staff());

CREATE POLICY "Inventory staff manage adjustments" ON public.stock_adjustments
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'inventory_staff'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'inventory_staff'));

CREATE POLICY "Inventory and admin manage suppliers" ON public.suppliers
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'inventory_staff'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'inventory_staff'));

CREATE POLICY "Inventory and admin manage purchase orders" ON public.purchase_orders
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'inventory_staff'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'inventory_staff'));

CREATE POLICY "Inventory and admin manage PO items" ON public.purchase_order_items
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'inventory_staff'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'admin', 'manager', 'inventory_staff'));

CREATE POLICY "Admin and manager manage expenses" ON public.expenses
  FOR ALL USING (public.is_admin_or_manager()) WITH CHECK (public.is_admin_or_manager());

CREATE POLICY "Users manage own notifications" ON public.notifications
  FOR ALL USING (recipient_profile_id = auth.uid()) WITH CHECK (recipient_profile_id = auth.uid());

CREATE POLICY "Admin read audit logs" ON public.audit_logs
  FOR SELECT USING (public.current_user_role() IN ('super_admin', 'admin'));
