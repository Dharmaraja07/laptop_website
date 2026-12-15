import { DEFAULT_WEBSITE_SETTINGS } from '@/data/cmsSeed';
import { requireSupabase } from '@/lib/supabase';
import { enquiryRepository } from '@/repositories/enquiryRepository';
import { serviceCenterRepository } from '@/repositories/serviceCenterRepository';
import type {
  ContactFormInput,
  ProductEnquiryInput,
  ServiceBookingInput,
} from '@/schemas/public';
import type { UserProfile } from '@/types/auth';
import type {
  Brand,
  DeviceCategory,
  FaqItem,
  Product,
  ProductCategory,
  ProductReview,
  ServiceCategory,
  Testimonial,
  TrackedCustomerOrder,
  TrackedServiceTicket,
  WebsiteBanner,
  WebsiteSettings,
} from '@/types/domain';

function mapProductRow(row: Record<string, unknown>): Product {
  const cat = row.product_categories as Record<string, unknown> | null;
  const brand = row.brands as Record<string, unknown> | null;
  const invRows = Array.isArray(row.inventory) ? (row.inventory as Record<string, unknown>[]) : [];
  const totalStock = invRows.reduce(
    (sum, r) => sum + Math.max(0, Number(r.quantity_on_hand ?? 0) - Number(r.quantity_reserved ?? 0)),
    0
  );
  const reorderLevel = invRows[0] ? Number(invRows[0].reorder_level ?? 3) : 3;

  const imgs = Array.isArray(row.product_images)
    ? (row.product_images as Record<string, unknown>[])
        .sort((a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0))
        .map((img) => ({
          id: String(img.id),
          url: String(img.url),
          altText: String(img.alt_text || row.name_en || ''),
          isPrimary: Boolean(img.is_primary),
        }))
    : [];

  const variants = Array.isArray(row.product_variants)
    ? (row.product_variants as Record<string, unknown>[])
        .filter((v) => v.is_active !== false)
        .map((v) => ({
          id: String(v.id),
          sku: String(v.sku),
          variantName: String(v.variant_name),
          attributes: (v.attributes as Record<string, string>) || {},
          priceOverride: v.price_override != null ? Number(v.price_override) : undefined,
          stockQuantity: totalStock,
        }))
    : [];

  return {
    id: String(row.id),
    sku: String(row.sku),
    barcode: row.barcode ? String(row.barcode) : undefined,
    slug: String(row.slug),
    categoryId: String(row.category_id),
    categorySlug: String(cat?.slug ?? 'accessories'),
    brandId: String(row.brand_id),
    brandName: String(brand?.name ?? ''),
    name: {
      en: String(row.name_en || ''),
      ta: String(row.name_ta || row.name_en || ''),
    },
    shortDescription: {
      en: String(row.short_description_en || ''),
      ta: String(row.short_description_ta || row.short_description_en || ''),
    },
    description: {
      en: String(row.description_en || ''),
      ta: String(row.description_ta || row.description_en || ''),
    },
    specifications: (row.specifications as Record<string, string>) || {},
    basePrice: Number(row.base_price ?? 0),
    compareAtPrice: row.compare_at_price != null ? Number(row.compare_at_price) : undefined,
    taxRate: Number(row.tax_rate ?? 18),
    warrantyMonths: Number(row.warranty_months ?? 12),
    stockQuantity: totalStock,
    reorderLevel,
    isSerialized: Boolean(row.is_serialized),
    isFeatured: Boolean(row.is_featured),
    isOffer: Boolean(row.is_offer),
    offerBadge: row.offer_badge_en
      ? {
          en: String(row.offer_badge_en),
          ta: String(row.offer_badge_ta || row.offer_badge_en),
        }
      : undefined,
    images: imgs,
    variants: variants.length > 0 ? variants : undefined,
  };
}

export const publicRepository = {
  async getWebsiteSettings(): Promise<WebsiteSettings> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('website_settings')
      .select('*')
      .limit(1)
      .maybeSingle();

    if (error) throw new Error(`Unable to load website settings: ${error.message}`);
    if (!data) return DEFAULT_WEBSITE_SETTINGS;

    const social = (data.social_links as Record<string, string>) || {};
    return {
      ...DEFAULT_WEBSITE_SETTINGS,
      businessName: data.business_name ?? DEFAULT_WEBSITE_SETTINGS.businessName,
      logoUrl: data.logo_url || undefined,
      faviconUrl: data.favicon_url || undefined,
      phone: data.phone ?? DEFAULT_WEBSITE_SETTINGS.phone,
      whatsapp: data.whatsapp ?? DEFAULT_WEBSITE_SETTINGS.whatsapp,
      email: data.email ?? DEFAULT_WEBSITE_SETTINGS.email,
      gstin: data.gstin ?? DEFAULT_WEBSITE_SETTINGS.gstin,
      upiId: data.upi_id || undefined,
      upiQrUrl: data.upi_qr_url || undefined,
      codEnabled: data.cod_enabled ?? true,
      storePickupEnabled: data.store_pickup_enabled ?? true,
      socialLinks: {
        linkedin: social.linkedin,
        instagram: social.instagram,
        youtube: social.youtube,
        x: social.x,
      },
      tagline: {
        en: data.tagline_en ?? DEFAULT_WEBSITE_SETTINGS.tagline.en,
        ta: data.tagline_ta ?? DEFAULT_WEBSITE_SETTINGS.tagline.ta,
      },
      address: {
        en: data.address_en ?? DEFAULT_WEBSITE_SETTINGS.address.en,
        ta: data.address_ta ?? DEFAULT_WEBSITE_SETTINGS.address.ta,
      },
      workingHours: {
        en: data.working_hours_en ?? DEFAULT_WEBSITE_SETTINGS.workingHours.en,
        ta: data.working_hours_ta ?? DEFAULT_WEBSITE_SETTINGS.workingHours.ta,
      },
      seoTitle: {
        en: data.seo_title_en ?? DEFAULT_WEBSITE_SETTINGS.seoTitle.en,
        ta: data.seo_title_ta ?? DEFAULT_WEBSITE_SETTINGS.seoTitle.ta,
      },
      seoDescription: {
        en: data.seo_description_en ?? DEFAULT_WEBSITE_SETTINGS.seoDescription.en,
        ta: data.seo_description_ta ?? DEFAULT_WEBSITE_SETTINGS.seoDescription.ta,
      },
      footerText: {
        en: data.footer_text_en ?? DEFAULT_WEBSITE_SETTINGS.footerText.en,
        ta: data.footer_text_ta ?? DEFAULT_WEBSITE_SETTINGS.footerText.ta,
      },
    };
  },

  async getBanners(): Promise<WebsiteBanner[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('website_banners')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });

    if (error) throw new Error(`Unable to load banners: ${error.message}`);
    return (data ?? []).map((row) => ({
      id: row.id,
      placement: row.placement,
      badge: row.badge_en ? { en: row.badge_en, ta: row.badge_ta || row.badge_en } : undefined,
      title: { en: row.title_en, ta: row.title_ta || row.title_en },
      subtitle: { en: row.subtitle_en || '', ta: row.subtitle_ta || row.subtitle_en || '' },
      ctaLabel: {
        en: row.cta_label_en || 'Explore',
        ta: row.cta_label_ta || row.cta_label_en || 'Explore',
      },
      ctaHref: row.cta_href || '/products',
      imageUrl: row.image_url || undefined,
      sortOrder: Number(row.sort_order ?? 0),
    }));
  },

  async getProductCategories(): Promise<ProductCategory[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('product_categories')
      .select('*')
      .eq('is_active', true)
      .is('deleted_at', null)
      .order('sort_order', { ascending: true });

    if (error) throw new Error(`Unable to load categories: ${error.message}`);
    return (data ?? []).map((row) => ({
      id: row.id,
      slug: row.slug,
      name: { en: row.name_en, ta: row.name_ta || row.name_en },
      description: {
        en: row.description_en || '',
        ta: row.description_ta || row.description_en || '',
      },
      icon: row.icon || 'laptop',
      imageUrl: row.image_url || undefined,
      sortOrder: Number(row.sort_order ?? 0),
    }));
  },

  async getBrands(): Promise<Brand[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('brands')
      .select('*')
      .eq('is_active', true)
      .order('name', { ascending: true });

    if (error) throw new Error(`Unable to load brands: ${error.message}`);
    return (data ?? []).map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      logoUrl: row.logo_url || undefined,
    }));
  },

  async getProducts(): Promise<Product[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('products')
      .select(
        `
        *,
        product_categories ( slug ),
        brands ( name ),
        product_images ( id, url, alt_text, sort_order, is_primary ),
        product_variants ( id, sku, variant_name, attributes, price_override, is_active ),
        inventory ( quantity_on_hand, quantity_reserved, reorder_level )
      `
      )
      .eq('is_active', true)
      .is('deleted_at', null)
      .order('created_at', { ascending: false });

    if (error) throw new Error(`Unable to load product catalogue: ${error.message}`);
    return (data ?? []).map((row) => mapProductRow(row as unknown as Record<string, unknown>));
  },

  async getProductBySlug(slug: string): Promise<Product | null> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('products')
      .select(
        `
        *,
        product_categories ( slug ),
        brands ( name ),
        product_images ( id, url, alt_text, sort_order, is_primary ),
        product_variants ( id, sku, variant_name, attributes, price_override, is_active ),
        inventory ( quantity_on_hand, quantity_reserved, reorder_level )
      `
      )
      .eq('slug', slug)
      .eq('is_active', true)
      .is('deleted_at', null)
      .maybeSingle();

    if (error) throw new Error(`Unable to load product details: ${error.message}`);
    return data ? mapProductRow(data as unknown as Record<string, unknown>) : null;
  },

  async getServices(): Promise<ServiceCategory[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('service_categories')
      .select('*')
      .eq('is_available', true)
      .order('sort_order', { ascending: true });

    if (error) throw new Error(`Unable to load service categories: ${error.message}`);
    return (data ?? []).map((row) => ({
      id: row.id,
      slug: row.slug,
      name: { en: row.name_en, ta: row.name_ta || row.name_en },
      description: { en: row.description_en, ta: row.description_ta || row.description_en },
      deviceType: (row.slug.includes('printer')
        ? 'printer'
        : row.slug.includes('desktop')
          ? 'desktop'
          : row.slug.includes('amc')
            ? 'amc'
            : row.slug.includes('network')
              ? 'networking'
              : row.slug.includes('data') || row.slug.includes('os')
                ? 'software'
                : 'laptop') as DeviceCategory | 'software' | 'amc',
      imageUrl: row.image_url || 'laptop-repair',
      priceMin: Number(row.price_min ?? 0),
      priceMax: row.price_max != null ? Number(row.price_max) : undefined,
      estimatedDuration: { en: row.estimated_duration, ta: row.estimated_duration },
      warrantyDays: Number(row.warranty_days ?? 90),
      isAvailable: Boolean(row.is_available),
      highlights: [],
    }));
  },

  async getTestimonials(): Promise<Testimonial[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('testimonials')
      .select('*')
      .eq('is_featured', true)
      .order('created_at', { ascending: false });

    if (error) throw new Error(`Unable to load testimonials: ${error.message}`);
    return (data ?? []).map((row) => ({
      id: row.id,
      customerName: row.customer_name,
      roleOrCompany: row.role_or_company || '',
      rating: Number(row.rating ?? 5),
      quote: { en: row.quote_en, ta: row.quote_ta || row.quote_en },
      serviceType: row.service_type || 'General',
    }));
  },

  async getFaqs(): Promise<FaqItem[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('faqs')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });

    if (error) throw new Error(`Unable to load FAQs: ${error.message}`);
    return (data ?? []).map((row) => ({
      id: row.id,
      category: row.category as FaqItem['category'],
      question: { en: row.question_en, ta: row.question_ta || row.question_en },
      answer: { en: row.answer_en, ta: row.answer_ta || row.answer_en },
    }));
  },

  async createServiceBooking(
    input: ServiceBookingInput,
    actor?: UserProfile | null
  ): Promise<{
    ticketNumber: string;
    trackingToken: string;
    savedOffline: boolean;
  }> {
    return serviceCenterRepository.createTicket(input, actor);
  },

  async trackServiceTicket(
    ticketNumber: string,
    verification: string
  ): Promise<TrackedServiceTicket | null> {
    return serviceCenterRepository.trackTicketPublic(ticketNumber, verification);
  },

  async submitProductEnquiry(input: ProductEnquiryInput): Promise<{ referenceId: string }> {
    return enquiryRepository.submitEnquiry(input);
  },

  async submitContactMessage(input: ContactFormInput): Promise<{ referenceId: string }> {
    return enquiryRepository.submitContactMessage(input);
  },

  async getProductReviews(productId: string): Promise<ProductReview[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('product_reviews')
      .select('*')
      .eq('product_id', productId)
      .eq('is_published', true)
      .order('created_at', { ascending: false });
    if (error) throw new Error(`Unable to load product reviews: ${error.message}`);
    return (data ?? []).map((row) => ({
      id: row.id,
      productId: row.product_id,
      reviewerName: row.reviewer_name,
      rating: Number(row.rating ?? 5),
      title: row.title,
      comment: row.comment,
      isVerifiedPurchase: Boolean(row.is_verified_purchase),
      createdAt: row.created_at,
    }));
  },

  async submitProductReview(
    input: { productId: string; reviewerName: string; rating: number; title: string; comment: string },
    actor?: UserProfile | null
  ): Promise<ProductReview> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('product_reviews')
      .insert({
        product_id: input.productId,
        customer_id: actor?.customerId || null,
        profile_id: actor?.id || null,
        reviewer_name: input.reviewerName.trim(),
        rating: input.rating,
        title: input.title.trim(),
        comment: input.comment.trim(),
        is_verified_purchase: Boolean(actor?.customerId),
      })
      .select('*')
      .single();
    if (error || !data) throw new Error(error?.message || 'Unable to post review');
    return {
      id: data.id,
      productId: data.product_id,
      reviewerName: data.reviewer_name,
      rating: Number(data.rating),
      title: data.title,
      comment: data.comment,
      isVerifiedPurchase: Boolean(data.is_verified_purchase),
      createdAt: data.created_at,
    };
  },

  async trackCustomerOrder(
    orderNumber: string,
    phoneLast4: string
  ): Promise<TrackedCustomerOrder | null> {
    const cleanOrd = orderNumber.trim().toUpperCase();
    const cleanLast4 = phoneLast4.replace(/\D/g, '').slice(-4);
    if (!cleanOrd || cleanLast4.length !== 4) return null;

    const client = requireSupabase();
    const { data, error } = await client.rpc('track_customer_order', {
      p_order_number: cleanOrd,
      p_phone_last4: cleanLast4,
    });
    if (error) throw new Error(error.message);
    if (!data) return null;
    return {
      orderNumber: data.order_number,
      status: data.status,
      fulfillmentType: data.fulfillment_type,
      paymentMethod: data.payment_method,
      paymentStatus: data.payment_status,
      totalAmount: Number(data.total_amount ?? 0),
      paidAmount: Number(data.paid_amount ?? 0),
      createdAt: data.created_at,
      items: (data.items ?? []).map((it: Record<string, unknown>) => ({
        productName: String(it.product_name ?? ''),
        sku: String(it.sku ?? ''),
        quantity: Number(it.quantity ?? 1),
        lineTotal: Number(it.line_total ?? 0),
      })),
      history: (data.history ?? []).map((h: Record<string, unknown>) => ({
        toStatus: String(h.to_status ?? ''),
        note: h.note ? String(h.note) : undefined,
        createdAt: String(h.created_at ?? ''),
      })),
    };
  },
};
