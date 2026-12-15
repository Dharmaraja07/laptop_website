# SMARTTECH Database Setup Guide (Supabase PostgreSQL)

## 1. Prerequisites

- A free [Supabase](https://supabase.com) account and project.
- Access to the Supabase **SQL Editor** (or Supabase CLI).

## 2. Run Migrations in Exact Order

Execute each migration file in `supabase/migrations/` sequentially:

1. `supabase/migrations/0001_initial_schema.sql` — Normalized tables, indexes, foreign keys, check constraints, and `updated_at` triggers.
2. `supabase/migrations/0002_rls_and_rpc.sql` — Row Level Security activation, public catalogue read policies, customer/service isolation, `create_public_service_request`, and `track_service_ticket` RPCs.
3. `supabase/migrations/0003_auth_rbac_customer_portal.sql` — `customer_support_requests`, `has_permission()`, `prevent_profile_privilege_escalation()` trigger, `handle_new_auth_user()` trigger (forces `customer` role on signup), and full module RLS policies.
4. `supabase/migrations/0004_service_center_rpc.sql` — `service_warranty_claims` plus transactional service RPCs (`assign_service_technician`, `transition_service_status`, `prepare_service_estimate`, `respond_to_service_estimate`, `add_service_part_usage`, `issue_service_warranty`).
5. `supabase/migrations/0005_inventory_purchases_pos_rpc.sql` — `purchase_returns`, `supplier_payments`, `sale_returns`, plus row-locked inventory & POS RPCs (`adjust_inventory_stock`, `transfer_inventory_stock`, `receive_purchase_order`, `record_supplier_payment`, `complete_pos_sale`).
6. `supabase/migrations/0006_complete_erp_modules.sql` — `service_attachments`, storage buckets (`product-images`, `service-attachments`) and RLS policies, `product_enquiries`, `contact_messages`, `enquiry_assignments`, `enquiry_activity_history`, `carts`, `cart_items`, `orders`, `order_items`, `order_status_history`, `order_cancellations`, `order_returns`, `order_payments`, `place_customer_order`, `verify_order_payment`, `create_purchase_return`, `process_pos_sale_return`, `protect_last_super_admin()` trigger, `admin_update_user_role_status`, `admin_update_role_permissions`, and `submit_public_enquiry` / `submit_contact_message` RPCs.
7. `supabase/migrations/0007_fix_profile_escalation_trigger_for_admin_sql.sql` — Updates `prevent_profile_privilege_escalation()` so Supabase SQL Editor bootstrap and the `admin-invite-staff` Edge Function can assign roles while blocking non-admin JWT escalation.
8. `supabase/seed.sql` — Inserts the 7 system roles (`super_admin`, `admin`, `manager`, `technician`, `sales_staff`, `inventory_staff`, `customer`), 12 permissions, `role_permissions` mappings, and 13 bilingual service workflow statuses.

## 3. Deploy Edge Function for Staff Provisioning

Deploy `supabase/functions/admin-invite-staff/index.ts` via the Supabase CLI so Super Admin and Admin users can invite/create staff accounts without exposing service-role credentials in the browser:

```bash
supabase functions deploy admin-invite-staff
```

## 4. Promote Your First Super Admin

Self-registrations always default to the `customer` role via `handle_new_auth_user()`. After signing up your primary owner account through `/register` (or creating it in Supabase Auth > Users), promote it once in the SQL Editor:

```sql
UPDATE public.profiles
SET role_id = (SELECT id FROM public.roles WHERE slug = 'super_admin')
WHERE email = 'owner@yourdomain.example';
```

## 4. Storage Buckets (Optional for Device/Product Photos)

Create two private/public buckets in Supabase Storage as needed:
- `product-images` (public read, `admin`/`inventory_staff` write; restrict MIME types to `image/jpeg, image/png, image/webp`, max 5 MB).
- `service-attachments` (private, signed URLs only for ticket owner and assigned staff).
