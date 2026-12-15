import { z } from 'zod';

export const createProductSchema = z.object({
  sku: z.string().trim().min(3, 'Enter unique SKU').max(40),
  barcode: z.string().trim().max(40).optional().or(z.literal('')),
  nameEn: z.string().trim().min(2, 'Enter product name').max(140),
  categorySlug: z.string().min(1, 'Select category'),
  brandName: z.string().min(1, 'Select brand'),
  costPrice: z.coerce.number().min(0),
  sellingPrice: z.coerce.number().min(1, 'Selling price must be > 0'),
  taxRate: z.coerce.number().min(0).max(50),
  initialStock: z.coerce.number().int().min(0).max(10000),
  reorderLevel: z.coerce.number().int().min(0).max(500),
  warrantyMonths: z.coerce.number().int().min(0).max(120),
  isSerialized: z.boolean(),
});

export type CreateProductInput = z.infer<typeof createProductSchema>;

export const stockAdjustmentSchema = z.object({
  productId: z.string().min(1, 'Select product'),
  warehouseLocation: z.string().min(1),
  quantityChange: z.coerce
    .number()
    .int()
    .refine((v) => v !== 0, 'Adjustment cannot be zero'),
  reason: z.enum(['damage', 'theft', 'audit_correction', 'return', 'opening_stock']),
  notes: z.string().trim().max(300).optional().or(z.literal('')),
});

export type StockAdjustmentInput = z.infer<typeof stockAdjustmentSchema>;

export const stockTransferSchema = z
  .object({
    productId: z.string().min(1, 'Select product'),
    fromWarehouse: z.string().min(1),
    toWarehouse: z.string().min(1),
    quantity: z.coerce.number().int().min(1),
    notes: z.string().trim().max(300).optional().or(z.literal('')),
  })
  .refine((v) => v.fromWarehouse !== v.toWarehouse, {
    message: 'Source and destination warehouses must differ',
    path: ['toWarehouse'],
  });

export type StockTransferInput = z.infer<typeof stockTransferSchema>;

export const supplierSchema = z.object({
  name: z.string().trim().min(2, 'Enter supplier name').max(140),
  contactPerson: z.string().trim().max(100).optional().or(z.literal('')),
  phone: z
    .string()
    .trim()
    .regex(/^[+\d\s()-]{8,20}$/, 'Enter valid phone number'),
  email: z.string().trim().email('Invalid email').optional().or(z.literal('')),
  gstNumber: z.string().trim().max(20).optional().or(z.literal('')),
  paymentTerms: z.string().trim().max(80).optional().or(z.literal('')),
});

export type SupplierInput = z.infer<typeof supplierSchema>;

export const purchaseOrderSchema = z.object({
  supplierId: z.string().min(1, 'Select supplier'),
  expectedDate: z.string().optional().or(z.literal('')),
  notes: z.string().trim().max(400).optional().or(z.literal('')),
  items: z
    .array(
      z.object({
        productId: z.string().min(1, 'Select product'),
        quantityOrdered: z.coerce.number().int().min(1),
        unitCost: z.coerce.number().min(0),
        taxRate: z.coerce.number().min(0).max(50),
      })
    )
    .min(1, 'Add at least one item'),
});

export type PurchaseOrderInput = z.infer<typeof purchaseOrderSchema>;

export const supplierPaymentSchema = z.object({
  supplierId: z.string().min(1),
  purchaseOrderId: z.string().optional().or(z.literal('')),
  amount: z.coerce.number().min(1, 'Amount must be > 0'),
  method: z.enum(['cash', 'upi', 'bank_transfer', 'cheque']),
  referenceNumber: z.string().trim().max(80).optional().or(z.literal('')),
});

export type SupplierPaymentInput = z.infer<typeof supplierPaymentSchema>;

export const saleReturnSchema = z.object({
  saleId: z.string().min(1),
  reason: z.string().trim().min(4, 'Enter return reason').max(300),
  condition: z.enum(['restock', 'damaged']),
  refundMethod: z.enum(['cash', 'upi', 'card_manual', 'bank_transfer']),
  items: z
    .array(
      z.object({
        saleItemId: z.string().min(1),
        quantity: z.coerce.number().int().min(0),
      })
    )
    .min(1),
});

export type SaleReturnInput = z.infer<typeof saleReturnSchema>;

export const purchaseReturnSchema = z.object({
  purchaseOrderId: z.string().min(1, 'Select purchase order'),
  reason: z.string().trim().min(4, 'Enter return reason').max(300),
  creditNoteNumber: z.string().trim().max(60).optional().or(z.literal('')),
  refundStatus: z.enum(['pending', 'credit_note', 'partial_refund', 'refunded']),
  refundedAmount: z.coerce.number().min(0).default(0),
  attachmentUrl: z.string().trim().optional().or(z.literal('')),
  items: z
    .array(
      z.object({
        poItemId: z.string().min(1),
        quantity: z.coerce.number().int().min(0),
      })
    )
    .min(1),
});

export type PurchaseReturnInput = z.infer<typeof purchaseReturnSchema>;
