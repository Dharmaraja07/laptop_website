import { z } from 'zod';

export const serviceDiagnosisSchema = z.object({
  findings: z.string().trim().min(5, 'Enter diagnostic findings').max(1500),
  internalNotes: z.string().trim().max(1000).optional().or(z.literal('')),
  recommendedAction: z.string().trim().max(800).optional().or(z.literal('')),
  repairImagesText: z.string().trim().max(1000).optional().or(z.literal('')),
});

export type ServiceDiagnosisInput = z.infer<typeof serviceDiagnosisSchema>;

export const estimateItemInputSchema = z.object({
  itemType: z.enum(['part', 'labor', 'other']),
  description: z.string().trim().min(2, 'Enter line item description').max(200),
  quantity: z.coerce.number().int().min(1, 'Min qty 1').max(100),
  unitPrice: z.coerce.number().min(0, 'Price must be >= 0').max(1000000),
  taxRate: z.coerce.number().min(0).max(50),
});

export const serviceEstimateFormSchema = z.object({
  items: z.array(estimateItemInputSchema).min(1, 'Add at least one estimate line item'),
  discountAmount: z.coerce.number().min(0).max(500000),
  notes: z.string().trim().max(600).optional().or(z.literal('')),
});

export type ServiceEstimateFormInput = z.infer<typeof serviceEstimateFormSchema>;

export const servicePartUsageSchema = z.object({
  productId: z.string().min(1, 'Select a spare part'),
  quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1').max(50),
});

export type ServicePartUsageInput = z.infer<typeof servicePartUsageSchema>;

export const serviceWarrantySchema = z.object({
  warrantyDays: z.coerce.number().int().min(0).max(1095),
  terms: z.string().trim().min(10, 'Enter warranty terms').max(800),
});

export type ServiceWarrantyInput = z.infer<typeof serviceWarrantySchema>;

export const warrantyClaimSchema = z.object({
  reportedIssue: z.string().trim().min(5, 'Describe the warranty claim issue').max(600),
  resolutionNotes: z.string().trim().max(600).optional().or(z.literal('')),
});

export type WarrantyClaimInput = z.infer<typeof warrantyClaimSchema>;

export const customServiceStatusSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3)
    .max(40)
    .regex(/^[a-z0-9_]+$/, 'Use lowercase letters, numbers, and underscores only'),
  labelEn: z.string().trim().min(2).max(60),
  labelTa: z.string().trim().min(2).max(80),
  colorToken: z.enum(['blue', 'cyan', 'amber', 'green', 'red']),
  sortOrder: z.coerce.number().int().min(1).max(99),
  isTerminal: z.boolean(),
});

export type CustomServiceStatusInput = z.infer<typeof customServiceStatusSchema>;
