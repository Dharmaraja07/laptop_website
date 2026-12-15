import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Enter your full name').max(120),
    phone: z
      .string()
      .trim()
      .regex(/^[+\d\s()-]{8,20}$/, 'Enter a valid phone number'),
    email: z.string().trim().email('Enter a valid email address'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Include at least one uppercase letter')
      .regex(/[0-9]/, 'Include at least one number'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export type RegisterInput = z.infer<typeof registerSchema>;

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Enter your registered email address'),
});

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const customerProfileSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name').max(120),
  phone: z
    .string()
    .trim()
    .regex(/^[+\d\s()-]{8,20}$/, 'Enter a valid phone number'),
  alternatePhone: z
    .string()
    .trim()
    .regex(/^[+\d\s()-]{8,20}$/, 'Enter a valid alternate phone number')
    .optional()
    .or(z.literal('')),
  companyName: z.string().trim().max(120).optional().or(z.literal('')),
  gstNumber: z
    .string()
    .trim()
    .regex(/^[0-9A-Z]{15}$/, 'GSTIN must be 15 alphanumeric characters')
    .optional()
    .or(z.literal('')),
  preferredLocale: z.enum(['en', 'ta']),
});

export type CustomerProfileInput = z.infer<typeof customerProfileSchema>;

export const customerAddressSchema = z.object({
  label: z.string().trim().min(2, 'Enter address label (e.g., Home, Office)').max(40),
  addressLine1: z.string().trim().min(5, 'Enter street address').max(200),
  addressLine2: z.string().trim().max(200).optional().or(z.literal('')),
  city: z.string().trim().min(2, 'Enter city').max(80),
  state: z.string().trim().min(2, 'Enter state').max(80),
  postalCode: z.string().trim().min(4, 'Enter postal code').max(12),
  country: z.string().trim().min(2).max(60),
  isDefault: z.boolean(),
});

export type CustomerAddressInput = z.infer<typeof customerAddressSchema>;

export const customerDeviceSchema = z.object({
  deviceCategory: z.enum(['laptop', 'desktop', 'printer', 'monitor', 'networking', 'other']),
  brand: z.string().trim().min(2, 'Enter brand name').max(60),
  model: z.string().trim().min(1, 'Enter model name').max(80),
  serialNumber: z.string().trim().max(80).optional().or(z.literal('')),
  physicalCondition: z.string().trim().max(200).optional().or(z.literal('')),
});

export type CustomerDeviceInput = z.infer<typeof customerDeviceSchema>;

export const supportRequestSchema = z.object({
  subject: z.string().trim().min(4, 'Enter a concise subject').max(140),
  category: z.enum(['general', 'order', 'service', 'warranty', 'billing']),
  priority: z.enum(['low', 'normal', 'high']),
  message: z.string().trim().min(10, 'Describe your question or issue').max(1500),
});

export type SupportRequestInput = z.infer<typeof supportRequestSchema>;
