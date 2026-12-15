import { requireSupabase } from '@/lib/supabase';
import type { ExpenseRecord } from '@/services/analyticsService';
import type { PermissionCode, RoleSlug, UserProfile } from '@/types/auth';
import type {
  Brand,
  FaqItem,
  ProductCategory,
  ServiceCategory,
  Testimonial,
  WebsiteBanner,
  WebsiteSettings,
} from '@/types/domain';

export interface AuditLogEntry {
  id: string;
  actorName: string;
  actorRole: string;
  action: string;
  tableName: string;
  summary: string;
  createdAt: string;
}

const ROLE_PERMS_CACHE_KEY = 'smarttech_role_permissions_v2';

function readCachedRolePerms(): Partial<Record<RoleSlug, PermissionCode[]>> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(ROLE_PERMS_CACHE_KEY);
    return raw ? (JSON.parse(raw) as Partial<Record<RoleSlug, PermissionCode[]>>) : {};
  } catch {
    return {};
  }
}

function writeCachedRolePerms(value: Partial<Record<RoleSlug, PermissionCode[]>>): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(ROLE_PERMS_CACHE_KEY, JSON.stringify(value));
}

export const adminRepository = {
  async appendAuditLog(
    actor: UserProfile,
    action: string,
    tableName: string,
    summary: string
  ): Promise<void> {
    const client = requireSupabase();
    const { error } = await client.from('audit_logs').insert({
      actor_id: actor.id,
      action,
      table_name: tableName,
      new_data: { summary, actor_name: actor.fullName, actor_role: actor.role },
    });
    if (error) throw new Error(error.message);
  },

  async listAuditLogs(): Promise<AuditLogEntry[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('audit_logs')
      .select(
        `
        id,
        action,
        table_name,
        new_data,
        created_at,
        profiles:actor_id ( full_name, roles:role_id ( slug ) )
      `
      )
      .order('created_at', { ascending: false })
      .limit(200);

    if (error) throw new Error(`Unable to load audit logs: ${error.message}`);
    return (data ?? []).map((row) => {
      const prof = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
      const roleObj = prof && (Array.isArray(prof.roles) ? prof.roles[0] : prof.roles);
      const newData = (row.new_data as Record<string, unknown>) || {};
      return {
        id: row.id,
        actorName: prof?.full_name || String(newData.actor_name || 'System'),
        actorRole: roleObj?.slug || String(newData.actor_role || 'system'),
        action: row.action,
        tableName: row.table_name,
        summary: String(newData.summary || `${row.action} on ${row.table_name}`),
        createdAt: row.created_at,
      };
    });
  },

  async saveWebsiteSettings(
    settings: WebsiteSettings,
    actor: UserProfile
  ): Promise<WebsiteSettings> {
    const client = requireSupabase();
    const { data: existing } = await client
      .from('website_settings')
      .select('id')
      .limit(1)
      .maybeSingle();

    const payload = {
      ...(existing?.id ? { id: existing.id } : {}),
      business_name: settings.businessName,
      logo_url: settings.logoUrl || null,
      favicon_url: settings.faviconUrl || null,
      tagline_en: settings.tagline.en,
      tagline_ta: settings.tagline.ta,
      phone: settings.phone,
      whatsapp: settings.whatsapp,
      email: settings.email,
      address_en: settings.address.en,
      address_ta: settings.address.ta,
      working_hours_en: settings.workingHours.en,
      working_hours_ta: settings.workingHours.ta,
      gstin: settings.gstin,
      upi_id: settings.upiId || null,
      upi_qr_url: settings.upiQrUrl || null,
      cod_enabled: settings.codEnabled ?? true,
      store_pickup_enabled: settings.storePickupEnabled ?? true,
      social_links: settings.socialLinks,
      seo_title_en: settings.seoTitle.en,
      seo_title_ta: settings.seoTitle.ta,
      seo_description_en: settings.seoDescription.en,
      seo_description_ta: settings.seoDescription.ta,
      footer_text_en: settings.footerText.en,
      footer_text_ta: settings.footerText.ta,
    };

    const { error } = await client.from('website_settings').upsert(payload);
    if (error) throw new Error(`Failed to save website settings: ${error.message}`);

    await this.appendAuditLog(
      actor,
      'UPDATE',
      'website_settings',
      `Updated business settings (${settings.businessName})`
    );
    return settings;
  },

  async saveBanner(banner: WebsiteBanner, actor: UserProfile): Promise<WebsiteBanner[]> {
    const client = requireSupabase();
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      banner.id
    );
    const payload = {
      ...(isUuid ? { id: banner.id } : {}),
      placement: banner.placement,
      badge_en: banner.badge?.en || null,
      badge_ta: banner.badge?.ta || null,
      title_en: banner.title.en,
      title_ta: banner.title.ta,
      subtitle_en: banner.subtitle.en,
      subtitle_ta: banner.subtitle.ta,
      cta_label_en: banner.ctaLabel.en,
      cta_label_ta: banner.ctaLabel.ta,
      cta_href: banner.ctaHref,
      image_url: banner.imageUrl || null,
      sort_order: banner.sortOrder,
      is_active: true,
    };
    const { error } = await client.from('website_banners').upsert(payload);
    if (error) throw new Error(`Failed to save banner: ${error.message}`);

    await this.appendAuditLog(
      actor,
      'UPDATE',
      'website_banners',
      `Updated banner "${banner.title.en}"`
    );
    const { data: rows, error: listErr } = await client
      .from('website_banners')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });
    if (listErr) throw new Error(listErr.message);
    return (rows ?? []).map((row) => ({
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

  async addTestimonial(
    item: Omit<Testimonial, 'id'>,
    actor: UserProfile
  ): Promise<Testimonial[]> {
    const client = requireSupabase();
    const { error } = await client.from('testimonials').insert({
      customer_name: item.customerName,
      role_or_company: item.roleOrCompany,
      rating: item.rating,
      quote_en: item.quote.en,
      quote_ta: item.quote.ta,
      service_type: item.serviceType,
      is_featured: true,
    });
    if (error) throw new Error(`Failed to add testimonial: ${error.message}`);

    await this.appendAuditLog(
      actor,
      'INSERT',
      'testimonials',
      `Added testimonial from ${item.customerName}`
    );
    const { data: rows, error: listErr } = await client
      .from('testimonials')
      .select('*')
      .eq('is_featured', true)
      .order('created_at', { ascending: false });
    if (listErr) throw new Error(listErr.message);
    return (rows ?? []).map((row) => ({
      id: row.id,
      customerName: row.customer_name,
      roleOrCompany: row.role_or_company || '',
      rating: Number(row.rating ?? 5),
      quote: { en: row.quote_en, ta: row.quote_ta || row.quote_en },
      serviceType: row.service_type || 'General',
    }));
  },

  async deleteTestimonial(id: string, actor: UserProfile): Promise<Testimonial[]> {
    const client = requireSupabase();
    const { error } = await client.from('testimonials').delete().eq('id', id);
    if (error) throw new Error(`Failed to delete testimonial: ${error.message}`);

    await this.appendAuditLog(actor, 'DELETE', 'testimonials', `Removed testimonial ${id}`);
    const { data: rows, error: listErr } = await client
      .from('testimonials')
      .select('*')
      .eq('is_featured', true)
      .order('created_at', { ascending: false });
    if (listErr) throw new Error(listErr.message);
    return (rows ?? []).map((row) => ({
      id: row.id,
      customerName: row.customer_name,
      roleOrCompany: row.role_or_company || '',
      rating: Number(row.rating ?? 5),
      quote: { en: row.quote_en, ta: row.quote_ta || row.quote_en },
      serviceType: row.service_type || 'General',
    }));
  },

  async addFaq(item: Omit<FaqItem, 'id'>, actor: UserProfile): Promise<FaqItem[]> {
    const client = requireSupabase();
    const { error } = await client.from('faqs').insert({
      category: item.category,
      question_en: item.question.en,
      question_ta: item.question.ta,
      answer_en: item.answer.en,
      answer_ta: item.answer.ta,
      is_active: true,
    });
    if (error) throw new Error(`Failed to add FAQ: ${error.message}`);

    await this.appendAuditLog(actor, 'INSERT', 'faqs', `Added FAQ "${item.question.en}"`);
    const { data: rows, error: listErr } = await client
      .from('faqs')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });
    if (listErr) throw new Error(listErr.message);
    return (rows ?? []).map((row) => ({
      id: row.id,
      category: row.category as FaqItem['category'],
      question: { en: row.question_en, ta: row.question_ta || row.question_en },
      answer: { en: row.answer_en, ta: row.answer_ta || row.answer_en },
    }));
  },

  async deleteFaq(id: string, actor: UserProfile): Promise<FaqItem[]> {
    const client = requireSupabase();
    const { error } = await client.from('faqs').delete().eq('id', id);
    if (error) throw new Error(`Failed to delete FAQ: ${error.message}`);

    await this.appendAuditLog(actor, 'DELETE', 'faqs', `Removed FAQ ${id}`);
    const { data: rows, error: listErr } = await client
      .from('faqs')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });
    if (listErr) throw new Error(listErr.message);
    return (rows ?? []).map((row) => ({
      id: row.id,
      category: row.category as FaqItem['category'],
      question: { en: row.question_en, ta: row.question_ta || row.question_en },
      answer: { en: row.answer_en, ta: row.answer_ta || row.answer_en },
    }));
  },

  async listExpenses(): Promise<ExpenseRecord[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('expenses')
      .select(
        `
        id,
        category,
        description,
        amount,
        expense_date,
        profiles:recorded_by ( full_name )
      `
      )
      .order('expense_date', { ascending: false });

    if (error) throw new Error(`Unable to load expenses: ${error.message}`);
    return (data ?? []).map((row) => {
      const prof = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
      return {
        id: row.id,
        category: row.category,
        description: row.description,
        amount: Number(row.amount ?? 0),
        expenseDate: row.expense_date,
        recordedByName: prof?.full_name || 'Staff',
      };
    });
  },

  async addExpense(
    input: { category: string; description: string; amount: number; expenseDate: string },
    actor: UserProfile
  ): Promise<ExpenseRecord> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('expenses')
      .insert({
        category: input.category,
        description: input.description,
        amount: input.amount,
        expense_date: input.expenseDate,
        recorded_by: actor.id,
      })
      .select('*')
      .single();

    if (error) throw new Error(`Failed to record expense: ${error.message}`);
    await this.appendAuditLog(
      actor,
      'INSERT',
      'expenses',
      `Recorded expense ₹${input.amount} (${input.category})`
    );
    return {
      id: data.id,
      category: data.category,
      description: data.description,
      amount: Number(data.amount),
      expenseDate: data.expense_date,
      recordedByName: actor.fullName,
    };
  },

  getRolePermissionsOverridesSync(): Partial<Record<RoleSlug, PermissionCode[]>> {
    return readCachedRolePerms();
  },

  async fetchRolePermissionsMatrix(): Promise<Partial<Record<RoleSlug, PermissionCode[]>>> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('role_permissions')
      .select('roles:role_id ( slug ), permissions:permission_id ( code )');
    if (error) throw new Error(error.message);
    const matrix: Partial<Record<RoleSlug, PermissionCode[]>> = {};
    for (const row of data ?? []) {
      const r = Array.isArray(row.roles) ? row.roles[0] : row.roles;
      const p = Array.isArray(row.permissions) ? row.permissions[0] : row.permissions;
      if (r?.slug && p?.code) {
        const slug = r.slug as RoleSlug;
        matrix[slug] = [...(matrix[slug] ?? []), p.code as PermissionCode];
      }
    }
    writeCachedRolePerms(matrix);
    return matrix;
  },

  async updateRolePermissions(
    role: RoleSlug,
    permissions: PermissionCode[],
    _actor: UserProfile
  ): Promise<void> {
    if (role === 'super_admin' || role === 'admin') {
      throw new Error('Super Admin and Admin core permissions cannot be locked out');
    }

    const client = requireSupabase();
    const { error } = await client.rpc('admin_update_role_permissions', {
      p_role_slug: role,
      p_permission_codes: permissions,
    });
    if (error) throw new Error(error.message);
    const current = this.getRolePermissionsOverridesSync();
    writeCachedRolePerms({ ...current, [role]: permissions });
  },

  async deleteBanner(id: string, actor: UserProfile): Promise<WebsiteBanner[]> {
    const client = requireSupabase();
    const { error } = await client.from('website_banners').delete().eq('id', id);
    if (error) throw new Error(`Failed to delete banner: ${error.message}`);
    await this.appendAuditLog(actor, 'DELETE', 'website_banners', `Removed banner ${id}`);
    const { data: rows, error: listErr } = await client
      .from('website_banners')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });
    if (listErr) throw new Error(listErr.message);
    return (rows ?? []).map((row) => ({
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

  async updateFaq(item: FaqItem, actor: UserProfile): Promise<FaqItem[]> {
    const client = requireSupabase();
    const { error } = await client
      .from('faqs')
      .update({
        category: item.category,
        question_en: item.question.en,
        question_ta: item.question.ta,
        answer_en: item.answer.en,
        answer_ta: item.answer.ta,
      })
      .eq('id', item.id);
    if (error) throw new Error(`Failed to update FAQ: ${error.message}`);
    await this.appendAuditLog(actor, 'UPDATE', 'faqs', `Updated FAQ "${item.question.en}"`);
    const { data: rows, error: listErr } = await client
      .from('faqs')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });
    if (listErr) throw new Error(listErr.message);
    return (rows ?? []).map((row) => ({
      id: row.id,
      category: row.category as FaqItem['category'],
      question: { en: row.question_en, ta: row.question_ta || row.question_en },
      answer: { en: row.answer_en, ta: row.answer_ta || row.answer_en },
    }));
  },

  async deleteExpense(expenseId: string, actor: UserProfile): Promise<void> {
    const client = requireSupabase();
    const { error } = await client.from('expenses').delete().eq('id', expenseId);
    if (error) throw new Error(`Failed to delete expense: ${error.message}`);
    await this.appendAuditLog(actor, 'DELETE', 'expenses', `Deleted expense ${expenseId}`);
  },

  async saveProductCategory(
    cat: Omit<ProductCategory, 'id'> & { id?: string },
    actor: UserProfile
  ): Promise<ProductCategory[]> {
    const client = requireSupabase();
    const payload = {
      ...(cat.id && /^[0-9a-f-]{36}$/i.test(cat.id) ? { id: cat.id } : {}),
      slug: cat.slug.trim().toLowerCase(),
      name_en: cat.name.en.trim(),
      name_ta: cat.name.ta.trim() || cat.name.en.trim(),
      description_en: cat.description.en.trim(),
      description_ta: cat.description.ta.trim() || cat.description.en.trim(),
      icon: cat.icon || 'laptop',
      sort_order: cat.sortOrder,
      is_active: true,
    };
    const { error } = await client.from('product_categories').upsert(payload, { onConflict: 'slug' });
    if (error) throw new Error(error.message);
    await this.appendAuditLog(actor, 'UPSERT', 'product_categories', `Saved category ${cat.name.en}`);
    const { data: rows, error: listErr } = await client
      .from('product_categories')
      .select('*')
      .eq('is_active', true)
      .is('deleted_at', null)
      .order('sort_order', { ascending: true });
    if (listErr) throw new Error(listErr.message);
    return (rows ?? []).map((row) => ({
      id: row.id,
      slug: row.slug,
      name: { en: row.name_en, ta: row.name_ta || row.name_en },
      description: { en: row.description_en || '', ta: row.description_ta || '' },
      icon: row.icon || 'laptop',
      sortOrder: Number(row.sort_order ?? 0),
    }));
  },

  async deleteProductCategory(id: string, actor: UserProfile): Promise<ProductCategory[]> {
    const client = requireSupabase();
    const { error } = await client.from('product_categories').update({ is_active: false }).eq('id', id);
    if (error) throw new Error(error.message);
    await this.appendAuditLog(actor, 'DELETE', 'product_categories', `Archived category ${id}`);
    const { data: rows } = await client
      .from('product_categories')
      .select('*')
      .eq('is_active', true)
      .is('deleted_at', null)
      .order('sort_order', { ascending: true });
    return (rows ?? []).map((row) => ({
      id: row.id,
      slug: row.slug,
      name: { en: row.name_en, ta: row.name_ta || row.name_en },
      description: { en: row.description_en || '', ta: row.description_ta || '' },
      icon: row.icon || 'laptop',
      sortOrder: Number(row.sort_order ?? 0),
    }));
  },

  async saveBrand(brand: Omit<Brand, 'id'> & { id?: string }, actor: UserProfile): Promise<Brand[]> {
    const client = requireSupabase();
    const payload = {
      ...(brand.id && /^[0-9a-f-]{36}$/i.test(brand.id) ? { id: brand.id } : {}),
      slug: brand.slug.trim().toLowerCase(),
      name: brand.name.trim(),
      logo_url: brand.logoUrl || null,
      is_active: true,
    };
    const { error } = await client.from('brands').upsert(payload, { onConflict: 'slug' });
    if (error) throw new Error(error.message);
    await this.appendAuditLog(actor, 'UPSERT', 'brands', `Saved brand ${brand.name}`);
    const { data: rows } = await client.from('brands').select('*').eq('is_active', true).order('name');
    return (rows ?? []).map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      logoUrl: row.logo_url || undefined,
    }));
  },

  async deleteBrand(id: string, actor: UserProfile): Promise<Brand[]> {
    const client = requireSupabase();
    const { error } = await client.from('brands').update({ is_active: false }).eq('id', id);
    if (error) throw new Error(error.message);
    await this.appendAuditLog(actor, 'DELETE', 'brands', `Archived brand ${id}`);
    const { data: rows } = await client.from('brands').select('*').eq('is_active', true).order('name');
    return (rows ?? []).map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      logoUrl: row.logo_url || undefined,
    }));
  },

  async saveServiceCategory(srv: ServiceCategory, actor: UserProfile): Promise<ServiceCategory[]> {
    const client = requireSupabase();
    const isUuid = /^[0-9a-f-]{36}$/i.test(srv.id);
    const { error } = await client.from('service_categories').upsert(
      {
        ...(isUuid ? { id: srv.id } : {}),
        slug: srv.slug.trim().toLowerCase(),
        name_en: srv.name.en.trim(),
        name_ta: srv.name.ta.trim() || srv.name.en.trim(),
        description_en: srv.description.en.trim(),
        description_ta: srv.description.ta.trim() || srv.description.en.trim(),
        image_url: srv.imageUrl || 'laptop-repair',
        price_min: srv.priceMin,
        price_max: srv.priceMax ?? null,
        estimated_duration: srv.estimatedDuration.en,
        warranty_days: srv.warrantyDays,
        is_available: srv.isAvailable,
      },
      { onConflict: 'slug' }
    );
    if (error) throw new Error(error.message);
    await this.appendAuditLog(actor, 'UPSERT', 'service_categories', `Saved service ${srv.name.en}`);
    const { data: rows } = await client.from('service_categories').select('*').order('sort_order');
    return (rows ?? []).map((row) => ({
      id: row.id,
      slug: row.slug,
      name: { en: row.name_en, ta: row.name_ta || row.name_en },
      description: { en: row.description_en, ta: row.description_ta || row.description_en },
      deviceType: srv.deviceType,
      imageUrl: row.image_url || 'laptop-repair',
      priceMin: Number(row.price_min ?? 0),
      priceMax: row.price_max != null ? Number(row.price_max) : undefined,
      estimatedDuration: { en: row.estimated_duration, ta: row.estimated_duration },
      warrantyDays: Number(row.warranty_days ?? 90),
      isAvailable: Boolean(row.is_available),
      highlights: srv.highlights || [],
    }));
  },
};
