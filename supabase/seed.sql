-- SMARTTECH Development Seed Dataset
-- Inserts system roles, RBAC permissions, 13 standard service workflow statuses, and CMS defaults

INSERT INTO public.roles (slug, name, description) VALUES
  ('super_admin', 'Super Admin', 'Full unrestricted platform ownership'),
  ('admin', 'Administrator', 'Business & operations administrator'),
  ('manager', 'Service & Store Manager', 'Operations manager across sales and repairs'),
  ('technician', 'Service Technician', 'Diagnoses and repairs assigned devices'),
  ('sales_staff', 'Sales Staff', 'POS billing, customer intake and enquiries'),
  ('inventory_staff', 'Inventory Staff', 'Stock, purchase orders and warehouse control'),
  ('customer', 'Customer', 'Registered retail & service customer')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.permissions (code, module, description) VALUES
  ('users.manage', 'auth', 'Create, edit and deactivate staff accounts and roles'),
  ('settings.manage', 'cms', 'Update website settings, banners, FAQs and testimonials'),
  ('reports.financial.view', 'reports', 'View profit, GST, expenses and revenue analytics'),
  ('pos.operate', 'pos', 'Create POS sales, accept payments and issue invoices'),
  ('pos.refund', 'pos', 'Process refunds and sales returns'),
  ('inventory.view', 'inventory', 'View product stock levels and serial numbers'),
  ('inventory.manage', 'inventory', 'Create products, adjust stock and receive purchase orders'),
  ('service.view_all', 'service', 'View all customer service requests and assignments'),
  ('service.view_assigned', 'service', 'View and update assigned repair tickets'),
  ('service.assign', 'service', 'Assign technicians and prepare repair estimates'),
  ('customers.manage', 'crm', 'Create and update customer records'),
  ('customer.portal', 'customer', 'Manage own profile, addresses, devices, repairs and invoices')
ON CONFLICT (code) DO NOTHING;

-- Map permissions cleanly per role
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON (
  r.slug IN ('super_admin', 'admin')
  OR (r.slug = 'manager' AND p.code IN (
    'settings.manage', 'reports.financial.view', 'pos.operate', 'pos.refund',
    'inventory.view', 'inventory.manage', 'service.view_all', 'service.assign', 'customers.manage'
  ))
  OR (r.slug = 'technician' AND p.code IN ('service.view_assigned', 'inventory.view'))
  OR (r.slug = 'sales_staff' AND p.code IN ('pos.operate', 'inventory.view', 'customers.manage', 'service.view_all'))
  OR (r.slug = 'inventory_staff' AND p.code IN ('inventory.view', 'inventory.manage'))
  OR (r.slug = 'customer' AND p.code = 'customer.portal')
)
ON CONFLICT DO NOTHING;

INSERT INTO public.service_statuses (code, label_en, label_ta, color_token, sort_order, is_terminal) VALUES
  ('request_received', 'Request Received', 'கோரிக்கை பெறப்பட்டது', 'blue', 1, FALSE),
  ('device_received', 'Device Received', 'சாதனம் பெறப்பட்டது', 'blue', 2, FALSE),
  ('initial_inspection', 'Initial Inspection', 'ஆரம்ப ஆய்வு', 'cyan', 3, FALSE),
  ('diagnosis', 'Diagnosis', 'பழுது கண்டறிதல்', 'cyan', 4, FALSE),
  ('estimate_prepared', 'Estimate Prepared', 'மதிப்பீடு தயார்', 'amber', 5, FALSE),
  ('waiting_approval', 'Waiting for Customer Approval', 'வாடிக்கையாளர் ஒப்புதலுக்காக காத்திருக்கிறது', 'amber', 6, FALSE),
  ('approved', 'Approved', 'ஒப்புதல் அளிக்கப்பட்டது', 'blue', 7, FALSE),
  ('waiting_parts', 'Waiting for Spare Parts', 'உதிரி பாகங்களுக்காக காத்திருக்கிறது', 'amber', 8, FALSE),
  ('repair_in_progress', 'Repair In Progress', 'பழுதுபார்ப்பு நடைபெறுகிறது', 'blue', 9, FALSE),
  ('quality_testing', 'Quality Testing', 'தரச் சோதனை', 'cyan', 10, FALSE),
  ('ready_for_delivery', 'Ready for Delivery', 'விநியோகத்திற்குத் தயார்', 'green', 11, FALSE),
  ('delivered', 'Delivered', 'ஒப்படைக்கப்பட்டது', 'green', 12, TRUE),
  ('cancelled', 'Cancelled', 'ரத்து செய்யப்பட்டது', 'red', 13, TRUE)
ON CONFLICT (code) DO NOTHING;
