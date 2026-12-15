export type PaymentMethod = 'cash' | 'upi' | 'card_manual' | 'bank_transfer';

export interface PosCartItem {
  productId: string;
  sku: string;
  barcode?: string;
  productName: string;
  unitPrice: number;
  taxRate: number;
  quantity: number;
  discountAmount: number;
  isSerialized: boolean;
  selectedSerials: string[];
  maxStock: number;
}

export interface PaymentEntry {
  method: PaymentMethod;
  amount: number;
  referenceNumber?: string;
}

export interface SaleItemRecord {
  id: string;
  productId: string;
  sku: string;
  description: string;
  quantity: number;
  unitPrice: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  lineTotal: number;
  serialNumbers: string[];
  returnedQuantity: number;
}

export interface PaymentRecord {
  id: string;
  method: PaymentMethod | 'refund';
  amount: number;
  referenceNumber?: string;
  paidAt: string;
}

export interface SaleReturnRecord {
  id: string;
  returnNumber: string;
  saleId: string;
  reason: string;
  condition: 'restock' | 'damaged';
  refundMethod: PaymentMethod;
  refundAmount: number;
  items: Array<{
    saleItemId: string;
    description: string;
    quantity: number;
    refundAmount: number;
  }>;
  createdAt: string;
}

export interface SaleRecord {
  id: string;
  saleNumber: string;
  invoiceNumber: string;
  customerId?: string;
  billingName: string;
  billingPhone?: string;
  billingAddress?: string;
  billingGstin?: string;
  channel: 'pos' | 'online' | 'service_billing';
  status: 'completed' | 'partial_refund' | 'refunded' | 'cancelled';
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  salesStaffName: string;
  notes?: string;
  items: SaleItemRecord[];
  payments: PaymentRecord[];
  returns: SaleReturnRecord[];
  createdAt: string;
}
