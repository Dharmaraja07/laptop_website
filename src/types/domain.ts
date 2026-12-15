export type SupportedLocale = 'en' | 'ta';

export type DeviceCategory =
  | 'laptop'
  | 'desktop'
  | 'printer'
  | 'monitor'
  | 'networking'
  | 'other';

export interface LocalizedText {
  en: string;
  ta: string;
}

export interface ProductCategory {
  id: string;
  slug: string;
  name: LocalizedText;
  description: LocalizedText;
  icon: string;
  imageUrl?: string;
  sortOrder: number;
  productCount?: number;
}

export interface Brand {
  id: string;
  slug: string;
  name: string;
  logoUrl?: string;
}

export interface ProductImage {
  id: string;
  url: string;
  altText: string;
  isPrimary: boolean;
}

export interface ProductVariant {
  id: string;
  sku: string;
  variantName: string;
  attributes: Record<string, string>;
  priceOverride?: number;
  stockQuantity: number;
}

export interface Product {
  id: string;
  sku: string;
  barcode?: string;
  slug: string;
  categoryId: string;
  categorySlug: string;
  brandId: string;
  brandName: string;
  name: LocalizedText;
  shortDescription: LocalizedText;
  description: LocalizedText;
  specifications: Record<string, string>;
  basePrice: number;
  compareAtPrice?: number;
  taxRate: number;
  warrantyMonths: number;
  stockQuantity: number;
  reorderLevel: number;
  isSerialized: boolean;
  isFeatured: boolean;
  isOffer?: boolean;
  offerBadge?: LocalizedText;
  images: ProductImage[];
  variants?: ProductVariant[];
}

export interface ServiceCategory {
  id: string;
  slug: string;
  name: LocalizedText;
  description: LocalizedText;
  deviceType: DeviceCategory | 'software' | 'amc';
  imageUrl: string;
  priceMin: number;
  priceMax?: number;
  estimatedDuration: LocalizedText;
  warrantyDays: number;
  isAvailable: boolean;
  highlights: LocalizedText[];
}

export interface ServiceStatusStep {
  code: string;
  label: LocalizedText;
  colorToken: 'blue' | 'cyan' | 'amber' | 'green' | 'red';
  step: number;
}

export interface ServiceHistoryEntry {
  statusCode: string;
  label: LocalizedText;
  note?: string;
  timestamp: string;
}

export interface TrackedServiceTicket {
  ticketNumber: string;
  trackingToken: string;
  device: {
    category: DeviceCategory;
    brand: string;
    model: string;
  };
  status: ServiceStatusStep;
  reportedIssue: string;
  expectedDeliveryDate?: string;
  createdAt: string;
  updatedAt: string;
  estimatedTotal?: number;
  warrantyDays?: number;
  history: ServiceHistoryEntry[];
}

export interface WebsiteBanner {
  id: string;
  placement: 'hero' | 'promo' | 'announcement';
  badge?: LocalizedText;
  title: LocalizedText;
  subtitle: LocalizedText;
  ctaLabel: LocalizedText;
  ctaHref: string;
  secondaryCtaLabel?: LocalizedText;
  secondaryCtaHref?: string;
  imageUrl?: string;
  sortOrder: number;
}

export interface Testimonial {
  id: string;
  customerName: string;
  roleOrCompany: string;
  rating: number;
  quote: LocalizedText;
  serviceType: string;
}

export interface FaqItem {
  id: string;
  category: 'sales' | 'service' | 'warranty' | 'billing';
  question: LocalizedText;
  answer: LocalizedText;
}

export interface WebsiteSettings {
  businessName: string;
  tagline: LocalizedText;
  logoUrl?: string;
  faviconUrl?: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: LocalizedText;
  workingHours: LocalizedText;
  gstin: string;
  upiId?: string;
  upiQrUrl?: string;
  codEnabled?: boolean;
  storePickupEnabled?: boolean;
  socialLinks: {
    linkedin?: string;
    instagram?: string;
    youtube?: string;
    x?: string;
  };
  seoTitle: LocalizedText;
  seoDescription: LocalizedText;
  footerText: LocalizedText;
  metrics: {
    yearsExperience: string;
    devicesRepaired: string;
    enterpriseClients: string;
    avgTurnaround: string;
  };
}

export interface ProductReview {
  id: string;
  productId: string;
  reviewerName: string;
  rating: number;
  title: string;
  comment: string;
  isVerifiedPurchase: boolean;
  createdAt: string;
}

export interface TrackedCustomerOrder {
  orderNumber: string;
  status: string;
  fulfillmentType: 'delivery' | 'pickup';
  paymentMethod: string;
  paymentStatus: string;
  totalAmount: number;
  paidAmount: number;
  createdAt: string;
  items: Array<{
    productName: string;
    sku: string;
    quantity: number;
    lineTotal: number;
  }>;
  history: Array<{
    toStatus: string;
    note?: string;
    createdAt: string;
  }>;
}
