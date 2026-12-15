import { adminRepository } from '@/repositories/adminRepository';
import type { PermissionCode, RoleSlug } from '@/types/auth';

export const ALL_PERMISSIONS: PermissionCode[] = [
  'users.manage',
  'settings.manage',
  'reports.financial.view',
  'pos.operate',
  'pos.refund',
  'inventory.view',
  'inventory.manage',
  'service.view_all',
  'service.view_assigned',
  'service.assign',
  'customers.manage',
  'customer.portal',
];

export const ROLE_PERMISSIONS: Record<RoleSlug, PermissionCode[]> = {
  super_admin: ALL_PERMISSIONS,
  admin: ALL_PERMISSIONS,
  manager: [
    'settings.manage',
    'reports.financial.view',
    'pos.operate',
    'pos.refund',
    'inventory.view',
    'inventory.manage',
    'service.view_all',
    'service.assign',
    'customers.manage',
  ],
  technician: ['service.view_assigned', 'inventory.view'],
  sales_staff: ['pos.operate', 'inventory.view', 'customers.manage', 'service.view_all'],
  inventory_staff: ['inventory.view', 'inventory.manage'],
  customer: ['customer.portal'],
};

export const ROLE_LABELS: Record<RoleSlug, string> = {
  super_admin: 'Super Admin',
  admin: 'Administrator',
  manager: 'Manager',
  technician: 'Technician',
  sales_staff: 'Sales Staff',
  inventory_staff: 'Inventory Staff',
  customer: 'Customer',
};

export function getEffectiveRolePermissions(role: RoleSlug): PermissionCode[] {
  if (role === 'super_admin' || role === 'admin') {
    return ROLE_PERMISSIONS[role];
  }
  const overrides = adminRepository.getRolePermissionsOverridesSync();
  return overrides[role] ?? ROLE_PERMISSIONS[role] ?? [];
}

export function hasPermission(role: RoleSlug | undefined | null, permission: PermissionCode): boolean {
  if (!role) return false;
  return getEffectiveRolePermissions(role).includes(permission);
}

export function hasAnyRole(role: RoleSlug | undefined | null, allowedRoles: RoleSlug[]): boolean {
  if (!role) return false;
  return allowedRoles.includes(role);
}

export function isStaffRole(role: RoleSlug | undefined | null): boolean {
  if (!role) return false;
  return role !== 'customer';
}

export function getDefaultRouteForRole(role: RoleSlug): string {
  switch (role) {
    case 'super_admin':
    case 'admin':
    case 'manager':
      return '/admin';
    case 'technician':
      return '/technician';
    case 'sales_staff':
      return '/sales';
    case 'inventory_staff':
      return '/inventory';
    case 'customer':
    default:
      return '/customer';
  }
}
