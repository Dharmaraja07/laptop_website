import { describe, expect, it } from 'vitest';
import {
  getDefaultRouteForRole,
  hasAnyRole,
  hasPermission,
  isStaffRole,
} from '@/features/auth/rbac';

const srcModules = import.meta.glob<string>(
  ['/src/**/*.ts', '/src/**/*.tsx', '!/src/test/**'],
  { query: '?raw', import: 'default', eager: true }
);

const migrationModules = import.meta.glob<string>('/supabase/migrations/*.sql', {
  query: '?raw',
  import: 'default',
  eager: true,
});

describe('Security, Credential Hygiene, Production Purity & PostgreSQL RLS Invariants', () => {
  it('never exposes Supabase service-role keys, database passwords, or demo auth code in src/', () => {
    const entries = Object.entries(srcModules);
    expect(entries.length).toBeGreaterThan(20);

    for (const [filePath, content] of entries) {
      expect(content, `Service role reference in ${filePath}`).not.toMatch(
        /VITE_SUPABASE_SERVICE_ROLE/i
      );
      expect(content, `service_role string in ${filePath}`).not.toMatch(/service_role/i);
      expect(content, `Hardcoded Postgres URI in ${filePath}`).not.toMatch(
        /postgres:\/\/[^'"`\s]+:[^'"`\s]+@/i
      );
      expect(content, `Demo persona or quick login in ${filePath}`).not.toMatch(
        /DEMO_PERSONAS|signInDemoRole|Load Demo Ticket/
      );
    }
  });

  it('enables Row Level Security (RLS) on every table in PostgreSQL migrations', () => {
    const combinedSql = Object.keys(migrationModules)
      .sort()
      .map((key) => migrationModules[key])
      .join('\n');

    const tableMatches = Array.from(
      combinedSql.matchAll(/CREATE TABLE(?:\s+IF NOT EXISTS)?\s+public\.([a-z_]+)/g)
    ).map((m) => m[1]);

    expect(tableMatches.length).toBeGreaterThanOrEqual(35);

    for (const table of tableMatches) {
      const rlsRegex = new RegExp(
        `ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY;`,
        'i'
      );
      expect(combinedSql).toMatch(rlsRegex);
    }

    expect(combinedSql).toMatch(/prevent_profile_privilege_escalation/i);
    expect(combinedSql).toMatch(/handle_new_auth_user/i);
    expect(combinedSql).toMatch(/WHERE slug = 'customer'/i);
  });

  it('enforces least-privilege RBAC matrix across all 7 roles', () => {
    expect(hasPermission('customer', 'customer.portal')).toBe(true);
    expect(hasPermission('customer', 'users.manage')).toBe(false);
    expect(hasPermission('customer', 'pos.operate')).toBe(false);
    expect(hasPermission('customer', 'inventory.manage')).toBe(false);
    expect(hasPermission('customer', 'reports.financial.view')).toBe(false);
    expect(isStaffRole('customer')).toBe(false);

    expect(hasPermission('technician', 'service.view_assigned')).toBe(true);
    expect(hasPermission('technician', 'pos.operate')).toBe(false);
    expect(hasPermission('technician', 'users.manage')).toBe(false);
    expect(hasPermission('technician', 'reports.financial.view')).toBe(false);

    expect(hasPermission('sales_staff', 'pos.operate')).toBe(true);
    expect(hasPermission('sales_staff', 'pos.refund')).toBe(false);
    expect(hasPermission('sales_staff', 'users.manage')).toBe(false);

    expect(hasPermission('inventory_staff', 'inventory.manage')).toBe(true);
    expect(hasPermission('inventory_staff', 'pos.operate')).toBe(false);
    expect(hasPermission('inventory_staff', 'customers.manage')).toBe(false);

    expect(hasPermission('admin', 'users.manage')).toBe(true);
    expect(hasPermission('super_admin', 'users.manage')).toBe(true);
    expect(hasAnyRole('manager', ['admin', 'manager'])).toBe(true);

    expect(getDefaultRouteForRole('customer')).toBe('/customer');
    expect(getDefaultRouteForRole('technician')).toBe('/technician');
    expect(getDefaultRouteForRole('sales_staff')).toBe('/sales');
    expect(getDefaultRouteForRole('inventory_staff')).toBe('/inventory');
    expect(getDefaultRouteForRole('admin')).toBe('/admin');
  });
});
