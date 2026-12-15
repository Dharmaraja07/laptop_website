import type { RoleSlug } from './auth';

export type EnquiryStatus =
  | 'new'
  | 'assigned'
  | 'contacted'
  | 'quotation_prepared'
  | 'quotation_sent'
  | 'negotiation'
  | 'converted'
  | 'lost';

export interface EnquiryActivityEntry {
  id: string;
  actorName: string;
  activityType: string;
  note: string;
  createdAt: string;
}

export interface ProductEnquiryRecord {
  id: string;
  referenceId: string;
  productId?: string;
  productName: string;
  customerId?: string;
  customerName: string;
  phone: string;
  email?: string;
  message: string;
  status: EnquiryStatus;
  assignedToId?: string;
  assignedToName?: string;
  quotationAmount?: number;
  quotationNotes?: string;
  internalNotes?: string;
  convertedSaleId?: string;
  convertedOrderId?: string;
  activities: EnquiryActivityEntry[];
  createdAt: string;
  updatedAt: string;
}

export type ContactMessageStatus = 'new' | 'read' | 'replied' | 'resolved' | 'archived';

export interface ContactMessageRecord {
  id: string;
  referenceId: string;
  name: string;
  phone: string;
  email?: string;
  subject: string;
  message: string;
  status: ContactMessageStatus;
  assignedToId?: string;
  assignedToName?: string;
  replyNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StaffUserRecord {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: RoleSlug;
  roleName: string;
  isActive: boolean;
  lastSignInAt?: string;
  createdAt: string;
}

export type OrderFulfillmentType = 'delivery' | 'pickup';
export type OrderPaymentMethod = 'cash' | 'upi_manual' | 'cod' | 'in_store';
export type OrderPaymentStatus = 'pending' | 'partially_paid' | 'paid' | 'refunded';
export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'ready_for_pickup'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'return_requested'
  | 'returned';

export interface CartItem {
  productId: string;
  variantId?: string;
  sku: string;
  slug: string;
  productName: string;
  variantName?: string;
  unitPrice: number;
  taxRate: number;
  quantity: number;
  maxStock: number;
  imageUrl?: string;
}

export interface OrderItemRecord {
  id: string;
  productId: string;
  variantId?: string;
  sku: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  taxAmount: number;
  lineTotal: number;
}

export interface OrderPaymentRecord {
  id: string;
  method: OrderPaymentMethod | 'refund';
  amount: number;
  referenceNumber?: string;
  status: 'submitted' | 'verified' | 'rejected' | 'refunded';
  verifiedByName?: string;
  notes?: string;
  createdAt: string;
}

export interface OrderStatusHistoryEntry {
  id: string;
  fromStatus?: string;
  toStatus: OrderStatus;
  note?: string;
  createdAt: string;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  idempotencyKey?: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  fulfillmentType: OrderFulfillmentType;
  shippingAddress?: {
    label?: string;
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    postalCode: string;
  };
  status: OrderStatus;
  paymentMethod: OrderPaymentMethod;
  paymentStatus: OrderPaymentStatus;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  upiReference?: string;
  saleId?: string;
  notes?: string;
  items: OrderItemRecord[];
  payments: OrderPaymentRecord[];
  history: OrderStatusHistoryEntry[];
  cancellationRequest?: {
    reason: string;
    status: 'requested' | 'approved' | 'rejected';
    createdAt: string;
  };
  returnRequest?: {
    reason: string;
    condition: 'restock' | 'damaged';
    status: 'requested' | 'approved' | 'rejected' | 'completed';
    refundAmount: number;
    createdAt: string;
  };
  createdAt: string;
  updatedAt: string;
}

export type ServiceAttachmentType =
  | 'device_photo'
  | 'condition_photo'
  | 'diagnosis_photo'
  | 'repair_progress'
  | 'completion_photo'
  | 'document';

export interface ServiceAttachmentRecord {
  id: string;
  serviceRequestId: string;
  attachmentType: ServiceAttachmentType;
  storagePath: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  previewUrl?: string;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  recipientProfileId: string;
  title: string;
  body: string;
  type: 'info' | 'success' | 'warning' | 'error';
  link?: string;
  entityType?: string;
  entityId?: string;
  isRead: boolean;
  createdAt: string;
}
