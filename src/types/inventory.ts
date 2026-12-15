export type StockMovementType =
  | 'purchase_receipt'
  | 'sale'
  | 'service_part'
  | 'adjustment_in'
  | 'adjustment_out'
  | 'return_in'
  | 'damaged'
  | 'transfer';

export type SerialStatus = 'in_stock' | 'reserved' | 'sold' | 'damaged' | 'returned';

export interface InventoryItemRecord {
  id: string;
  productId: string;
  sku: string;
  barcode?: string;
  productName: string;
  categorySlug: string;
  brandName: string;
  warehouseLocation: string;
  quantityOnHand: number;
  quantityReserved: number;
  reorderLevel: number;
  costPrice: number;
  sellingPrice: number;
  taxRate: number;
  isSerialized: boolean;
  warrantyMonths: number;
}

export interface ProductSerialRecord {
  id: string;
  productId: string;
  sku: string;
  productName: string;
  serialNumber: string;
  status: SerialStatus;
  purchaseOrderNumber?: string;
  saleNumber?: string;
  notes?: string;
  updatedAt: string;
}

export interface InventoryMovementRecord {
  id: string;
  productId: string;
  sku: string;
  productName: string;
  movementType: StockMovementType;
  quantityDelta: number;
  referenceType?: string;
  referenceNumber?: string;
  performedByName: string;
  notes?: string;
  createdAt: string;
}

export interface SupplierRecord {
  id: string;
  supplierCode: string;
  name: string;
  contactPerson?: string;
  email?: string;
  phone: string;
  gstNumber?: string;
  address?: string;
  paymentTerms?: string;
  outstandingBalance: number;
  isActive: boolean;
}

export interface PurchaseOrderItemRecord {
  id: string;
  productId: string;
  sku: string;
  productName: string;
  isSerialized: boolean;
  quantityOrdered: number;
  quantityReceived: number;
  unitCost: number;
  taxRate: number;
  lineTotal: number;
}

export interface PurchaseOrderRecord {
  id: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  status: 'draft' | 'ordered' | 'partial' | 'received' | 'cancelled';
  orderDate: string;
  expectedDate?: string;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  notes?: string;
  items: PurchaseOrderItemRecord[];
}

export interface SupplierPaymentRecord {
  id: string;
  supplierId: string;
  supplierName: string;
  poNumber?: string;
  amount: number;
  method: 'cash' | 'upi' | 'bank_transfer' | 'cheque';
  referenceNumber?: string;
  paidAt: string;
}

export type PurchaseReturnRefundStatus = 'pending' | 'credit_note' | 'partial_refund' | 'refunded';

export interface PurchaseReturnItemRecord {
  id?: string;
  poItemId?: string;
  productId: string;
  productName: string;
  quantity: number;
  unitCost: number;
  lineTotal: number;
}

export interface PurchaseReturnRecord {
  id: string;
  returnNumber: string;
  purchaseOrderId: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  totalAmount: number;
  reason: string;
  creditNoteNumber?: string;
  refundStatus: PurchaseReturnRefundStatus;
  refundedAmount: number;
  attachmentUrl?: string;
  items: PurchaseReturnItemRecord[];
  createdAt: string;
}
