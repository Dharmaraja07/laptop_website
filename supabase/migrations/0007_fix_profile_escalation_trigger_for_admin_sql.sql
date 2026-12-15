-- SMARTTECH Universal Computer Sales & Service Management Platform
-- Migration 0007: Allow SQL Editor (postgres) and Edge Function Admin API (auth.uid() IS NULL)
-- to bootstrap Super Admin and assign staff roles while strictly blocking non-admin JWT updates.

CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_jwt_role TEXT := COALESCE(current_setting('request.jwt.claim.role', true), '');
BEGIN
  IF (NEW.role_id IS DISTINCT FROM OLD.role_id OR NEW.is_active IS DISTINCT FROM OLD.is_active) THEN
    IF v_jwt_role = 'anon' THEN
      RAISE EXCEPTION 'Forbidden: Anonymous users cannot modify profiles';
    END IF;

    -- When called by an authenticated JWT user, enforce super_admin/admin role.
    -- Server-side SQL Editor (postgres) and Edge Function admin client have auth.uid() IS NULL.
    IF auth.uid() IS NOT NULL AND COALESCE(public.current_user_role(), '') NOT IN ('super_admin', 'admin') THEN
      RAISE EXCEPTION 'Forbidden: Only administrators can modify user roles or activation status';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
