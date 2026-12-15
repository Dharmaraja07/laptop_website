import type { DeviceCategory, SupportedLocale } from './domain';

export type RoleSlug =
  | 'super_admin'
  | 'admin'
  | 'manager'
  | 'technician'
  | 'sales_staff'
  | 'inventory_staff'
  | 'customer';

export type PermissionCode =
  | 'users.manage'
  | 'settings.manage'
  | 'reports.financial.view'
  | 'pos.operate'
  | 'pos.refund'
  | 'inventory.view'
  | 'inventory.manage'
  | 'service.view_all'
  | 'service.view_assigned'
  | 'service.assign'
  | 'customers.manage'
  | 'customer.portal';

export interface UserProfile {
  id: string;
  role: RoleSlug;
  roleName: string;
  fullName: string;
  email: string;
  phone: string | null;
  preferredLocale: SupportedLocale;
  isActive: boolean;
  customerId?: string;
  customerCode?: string;
}

export interface CustomerProfile {
  id: string;
  profileId: string;
  customerCode: string;
  fullName: string;
  email: string;
  phone: string;
  alternatePhone?: string;
  companyName?: string;
  gstNumber?: string;
}

export interface CustomerAddress {
  id: string;
  customerId: string;
  label: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
}

export interface CustomerDevice {
  id: string;
  customerId: string;
  deviceCategory: DeviceCategory;
  brand: string;
  model: string;
  serialNumber?: string;
  accessoriesReceived?: string;
  physicalCondition?: string;
  createdAt: string;
}

export interface CustomerServiceRecord {
  id: string;
  customerId: string;
  ticketNumber: string;
  trackingToken: string;
  deviceSummary: string;
  reportedIssue: string;
  statusCode: string;
  statusLabel: string;
  estimateAmount?: number;
  estimateStatus?: 'pending' | 'approved' | 'rejected';
  warrantyNumber?: string;
  warrantyExpiry?: string;
  createdAt: string;
}

export interface CustomerInvoiceRecord {
  id: string;
  customerId: string;
  invoiceNumber: string;
  saleNumber: string;
  issuedAt: string;
  totalAmount: number;
  paidAmount: number;
  status: 'paid' | 'partial' | 'unpaid';
  itemsSummary: string;
}

export interface CustomerSupportRequest {
  id: string;
  customerId: string;
  ticketCode: string;
  subject: string;
  category: 'general' | 'order' | 'service' | 'warranty' | 'billing';
  priority: 'low' | 'normal' | 'high';
  message: string;
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  staffReply?: string;
  createdAt: string;
}
