import { z } from 'zod';

export const serviceBookingSchema = z.object({
  customerName: z.string().trim().min(2, 'Please enter customer name (at least 2 characters)').max(120),
  customerPhone: z
    .string()
    .trim()
    .regex(/^[+\d\s()-]{8,20}$/, 'Enter a valid phone number'),
  customerEmail: z.string().trim().email('Enter a valid email address').optional().or(z.literal('')),
  deviceCategory: z.enum(['laptop', 'desktop', 'printer', 'monitor', 'networking', 'other']),
  deviceBrand: z.string().trim().min(2, 'Enter device brand').max(60),
  deviceModel: z.string().trim().min(1, 'Enter device model').max(80),
  serialNumber: z.string().trim().max(80).optional().or(z.literal('')),
  accessoriesReceived: z.string().trim().max(200).optional().or(z.literal('')),
  reportedIssue: z.string().trim().min(10, 'Describe the issue in at least 10 characters').max(1000),
  physicalCondition: z.string().trim().max(300).optional().or(z.literal('')),
  customerNotes: z.string().trim().max(500).optional().or(z.literal('')),
  expectedDeliveryDate: z.string().optional().or(z.literal('')),
  serviceCategorySlug: z.string().optional(),
});

export type ServiceBookingInput = z.infer<typeof serviceBookingSchema>;

export const repairTrackingSchema = z.object({
  ticketNumber: z
    .string()
    .trim()
    .min(6, 'Enter a valid ticket number (e.g., SRV-2026-000001)')
    .max(30),
  verification: z
    .string()
    .trim()
    .min(4, 'Enter the 6-character tracking token or last 4 digits of your phone number')
    .max(20),
});

export type RepairTrackingInput = z.infer<typeof repairTrackingSchema>;

export const productEnquirySchema = z.object({
  productId: z.string().min(1),
  productName: z.string().min(1),
  customerName: z.string().trim().min(2, 'Please enter your name').max(120),
  phone: z
    .string()
    .trim()
    .regex(/^[+\d\s()-]{8,20}$/, 'Enter a valid phone number'),
  email: z.string().trim().email('Enter a valid email').optional().or(z.literal('')),
  quantity: z.coerce.number().int().min(1).max(500),
  message: z.string().trim().min(5, 'Add a brief note about your requirement').max(600),
});

export type ProductEnquiryInput = z.infer<typeof productEnquirySchema>;

export const contactFormSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name').max(120),
  email: z.string().trim().email('Enter a valid email address'),
  phone: z
    .string()
    .trim()
    .regex(/^[+\d\s()-]{8,20}$/, 'Enter a valid phone number'),
  subject: z.string().trim().min(3, 'Enter a subject').max(140),
  message: z.string().trim().min(10, 'Message must be at least 10 characters').max(1500),
});

export type ContactFormInput = z.infer<typeof contactFormSchema>;
