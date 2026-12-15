# Backup & Security Operations Guide

## 1. Security Architecture Summary
- **Row Level Security (RLS)**: Enabled on all 40+ tables in `public.*`. Customers can access only their own profile, addresses, devices, service tickets, estimates, invoices, and support tickets.
- **Anti-Privilege-Escalation**: `prevent_profile_privilege_escalation` trigger prevents non-admin users from altering `role_id` or `is_active`. `handle_new_auth_user` forces `'customer'` role on signup.
- **Public Ticket Lookup Privacy**: `track_service_ticket(p_ticket_number, p_verification)` requires both ticket number and private 6-character token (or last 4 phone digits) and omits customer PII.
- **No Exposed Secrets**: Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` exist in frontend environment variables. Never commit `.env` or expose `service_role` keys.

## 2. Database Backups (Free Tier)
Because Supabase Free Tier does not include automated Point-in-Time Recovery (PITR), schedule weekly logical backups via `pg_dump` from a trusted workstation or CI runner using your Supabase connection string (stored only in secure CI secrets, never in repo files):

```bash
pg_dump --format=custom --no-owner --no-privileges "$SUPABASE_DB_URL" -f "smarttech-backup-$(date +%F).dump"
```

Verify restores periodically against a staging Supabase project:

```bash
pg_restore --clean --if-exists --no-owner --dbname="$STAGING_DB_URL" smarttech-backup-YYYY-MM-DD.dump
```

## 3. Audit Log Review
Administrators can inspect all configuration, expense, CMS, and permission changes inside `/admin` -> **Permissions & Audit**.
