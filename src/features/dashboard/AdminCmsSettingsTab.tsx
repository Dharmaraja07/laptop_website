import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Globe, Pencil, Plus, Save, Sparkles, Star, Tags, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/features/auth/AuthContext';
import {
  useBrands,
  useFaqs,
  useProductCategories,
  useServices,
  useTestimonials,
  useWebsiteBanners,
  useWebsiteSettings,
} from '@/hooks/usePublicData';
import { useToast } from '@/hooks/useToast';
import { adminRepository } from '@/repositories/adminRepository';
import { generateBilingualCopyWithAi } from '@/services/aiService';
import type {
  FaqItem,
  ServiceCategory,
  WebsiteBanner,
  WebsiteSettings,
} from '@/types/domain';

export function AdminCmsSettingsTab() {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: settings } = useWebsiteSettings();
  const { data: banners = [] } = useWebsiteBanners();
  const { data: testimonials = [] } = useTestimonials();
  const { data: faqs = [] } = useFaqs();
  const { data: categories = [] } = useProductCategories();
  const { data: brands = [] } = useBrands();
  const { data: services = [] } = useServices();

  const [draftSettings, setDraftSettings] = useState<WebsiteSettings | null>(null);
  const [heroDraft, setHeroDraft] = useState<WebsiteBanner | null>(null);
  const [selectedBannerId, setSelectedBannerId] = useState<string>('');

  const [newFaqCategory, setNewFaqCategory] = useState<FaqItem['category']>('service');
  const [newFaqQEn, setNewFaqQEn] = useState('');
  const [newFaqQTa, setNewFaqQTa] = useState('');
  const [newFaqAEn, setNewFaqAEn] = useState('');
  const [newFaqATa, setNewFaqATa] = useState('');
  const [faqAiLoading, setFaqAiLoading] = useState(false);
  const [editingFaq, setEditingFaq] = useState<FaqItem | null>(null);

  const [testCustomerName, setTestCustomerName] = useState('');
  const [testRole, setTestRole] = useState('');
  const [testServiceType, setTestServiceType] = useState('Laptop Repair');
  const [testRating, setTestRating] = useState(5);
  const [testQuoteEn, setTestQuoteEn] = useState('');
  const [testQuoteTa, setTestQuoteTa] = useState('');

  const [catNameEn, setCatNameEn] = useState('');
  const [catNameTa, setCatNameTa] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [brandName, setBrandName] = useState('');
  const [brandSlug, setBrandSlug] = useState('');
  const [editingService, setEditingService] = useState<ServiceCategory | null>(null);

  useEffect(() => {
    if (settings) setDraftSettings(settings);
  }, [settings]);

  useEffect(() => {
    if (banners.length === 0) return;
    const match =
      banners.find((b) => b.id === selectedBannerId) ||
      banners.find((b) => b.placement === 'hero') ||
      banners[0];
    if (match) {
      setSelectedBannerId(match.id);
      setHeroDraft(match);
    }
  }, [banners, selectedBannerId]);

  const saveSettingsMut = useMutation({
    mutationFn: () => adminRepository.saveWebsiteSettings(draftSettings!, user!),
    onSuccess: (saved) => {
      qc.setQueryData(['website-settings'], saved);
      void qc.invalidateQueries({ queryKey: ['admin-audit-logs'] });
      toast({
        title: 'Business settings saved & published to public website',
        variant: 'success',
      });
    },
  });

  const saveBannerMut = useMutation({
    mutationFn: () => adminRepository.saveBanner(heroDraft!, user!),
    onSuccess: (updated) => {
      qc.setQueryData(['website-banners'], updated);
      void qc.invalidateQueries({ queryKey: ['admin-audit-logs'] });
      toast({ title: 'Banner saved and published live', variant: 'success' });
    },
  });

  const deleteBannerMut = useMutation({
    mutationFn: (id: string) => adminRepository.deleteBanner(id, user!),
    onSuccess: (updated) => {
      qc.setQueryData(['website-banners'], updated);
      setSelectedBannerId(updated[0]?.id || '');
      void qc.invalidateQueries({ queryKey: ['admin-audit-logs'] });
      toast({ title: 'Banner deleted', variant: 'default' });
    },
  });

  const addFaqMut = useMutation({
    mutationFn: () =>
      adminRepository.addFaq(
        {
          category: newFaqCategory,
          question: { en: newFaqQEn.trim(), ta: newFaqQTa.trim() || newFaqQEn.trim() },
          answer: { en: newFaqAEn.trim(), ta: newFaqATa.trim() || newFaqAEn.trim() },
        },
        user!
      ),
    onSuccess: (updated) => {
      qc.setQueryData(['faqs'], updated);
      setNewFaqQEn('');
      setNewFaqQTa('');
      setNewFaqAEn('');
      setNewFaqATa('');
      toast({ title: 'FAQ published', variant: 'success' });
    },
  });

  const updateFaqMut = useMutation({
    mutationFn: (faq: FaqItem) => adminRepository.updateFaq(faq, user!),
    onSuccess: (updated) => {
      qc.setQueryData(['faqs'], updated);
      setEditingFaq(null);
      toast({ title: 'FAQ updated', variant: 'success' });
    },
  });

  const deleteFaqMut = useMutation({
    mutationFn: (id: string) => adminRepository.deleteFaq(id, user!),
    onSuccess: (updated) => {
      qc.setQueryData(['faqs'], updated);
      toast({ title: 'FAQ removed', variant: 'default' });
    },
  });

  const addTestimonialMut = useMutation({
    mutationFn: () =>
      adminRepository.addTestimonial(
        {
          customerName: testCustomerName.trim(),
          roleOrCompany: testRole.trim() || 'Verified Customer',
          rating: testRating,
          serviceType: testServiceType.trim() || 'Hardware Service',
          quote: { en: testQuoteEn.trim(), ta: testQuoteTa.trim() || testQuoteEn.trim() },
        },
        user!
      ),
    onSuccess: (updated) => {
      qc.setQueryData(['testimonials'], updated);
      setTestCustomerName('');
      setTestRole('');
      setTestQuoteEn('');
      setTestQuoteTa('');
      toast({ title: 'Testimonial published', variant: 'success' });
    },
  });

  const deleteTestimonialMut = useMutation({
    mutationFn: (id: string) => adminRepository.deleteTestimonial(id, user!),
    onSuccess: (updated) => {
      qc.setQueryData(['testimonials'], updated);
      toast({ title: 'Testimonial removed', variant: 'default' });
    },
  });

  const saveCategoryMut = useMutation({
    mutationFn: () =>
      adminRepository.saveProductCategory(
        {
          slug: (catSlug || catNameEn)
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-'),
          name: { en: catNameEn.trim(), ta: catNameTa.trim() || catNameEn.trim() },
          description: { en: `${catNameEn.trim()} catalogue`, ta: catNameTa.trim() || catNameEn.trim() },
          icon: 'laptop',
          sortOrder: categories.length + 1,
        },
        user!
      ),
    onSuccess: (updated) => {
      qc.setQueryData(['product-categories'], updated);
      setCatNameEn('');
      setCatNameTa('');
      setCatSlug('');
      toast({ title: 'Category saved', variant: 'success' });
    },
  });

  const deleteCategoryMut = useMutation({
    mutationFn: (id: string) => adminRepository.deleteProductCategory(id, user!),
    onSuccess: (updated) => {
      qc.setQueryData(['product-categories'], updated);
      toast({ title: 'Category archived', variant: 'default' });
    },
  });

  const saveBrandMut = useMutation({
    mutationFn: () =>
      adminRepository.saveBrand(
        {
          slug: (brandSlug || brandName)
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-'),
          name: brandName.trim(),
        },
        user!
      ),
    onSuccess: (updated) => {
      qc.setQueryData(['brands'], updated);
      setBrandName('');
      setBrandSlug('');
      toast({ title: 'Brand saved', variant: 'success' });
    },
  });

  const deleteBrandMut = useMutation({
    mutationFn: (id: string) => adminRepository.deleteBrand(id, user!),
    onSuccess: (updated) => {
      qc.setQueryData(['brands'], updated);
      toast({ title: 'Brand archived', variant: 'default' });
    },
  });

  const saveServiceMut = useMutation({
    mutationFn: (srv: ServiceCategory) => adminRepository.saveServiceCategory(srv, user!),
    onSuccess: (updated) => {
      qc.setQueryData(['services'], updated);
      setEditingService(null);
      toast({ title: 'Service category updated', variant: 'success' });
    },
  });

  if (!draftSettings) return null;

  return (
    <div className="space-y-6">
      {/* Business Settings Editor */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Globe className="h-4 w-4 text-secondary" />
            Business Settings &amp; Bilingual Storefront Identity
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="cms-bname">Business Name</Label>
              <Input
                id="cms-bname"
                value={draftSettings.businessName}
                onChange={(e) =>
                  setDraftSettings({ ...draftSettings, businessName: e.target.value })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cms-phone">Phone</Label>
              <Input
                id="cms-phone"
                value={draftSettings.phone}
                onChange={(e) => setDraftSettings({ ...draftSettings, phone: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cms-gst">GSTIN</Label>
              <Input
                id="cms-gst"
                value={draftSettings.gstin}
                onChange={(e) => setDraftSettings({ ...draftSettings, gstin: e.target.value })}
                className="font-mono uppercase"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="cms-email">Support Email</Label>
              <Input
                id="cms-email"
                value={draftSettings.email}
                onChange={(e) => setDraftSettings({ ...draftSettings, email: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cms-wa">WhatsApp</Label>
              <Input
                id="cms-wa"
                value={draftSettings.whatsapp}
                onChange={(e) => setDraftSettings({ ...draftSettings, whatsapp: e.target.value })}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="cms-addr-en">Address (English)</Label>
              <Input
                id="cms-addr-en"
                value={draftSettings.address.en}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    address: { ...draftSettings.address, en: e.target.value },
                  })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cms-addr-ta">Address (தமிழ்)</Label>
              <Input
                id="cms-addr-ta"
                value={draftSettings.address.ta}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    address: { ...draftSettings.address, ta: e.target.value },
                  })
                }
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="cms-hrs-en">Working Hours (English)</Label>
              <Input
                id="cms-hrs-en"
                value={draftSettings.workingHours.en}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    workingHours: { ...draftSettings.workingHours, en: e.target.value },
                  })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cms-hrs-ta">Working Hours (தமிழ்)</Label>
              <Input
                id="cms-hrs-ta"
                value={draftSettings.workingHours.ta}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    workingHours: { ...draftSettings.workingHours, ta: e.target.value },
                  })
                }
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="cms-tag-en">Tagline (English)</Label>
              <Input
                id="cms-tag-en"
                value={draftSettings.tagline.en}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    tagline: { ...draftSettings.tagline, en: e.target.value },
                  })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cms-tag-ta">Tagline (தமிழ்)</Label>
              <Input
                id="cms-tag-ta"
                value={draftSettings.tagline.ta}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    tagline: { ...draftSettings.tagline, ta: e.target.value },
                  })
                }
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="cms-upi">Business UPI ID (Manual Payment)</Label>
              <Input
                id="cms-upi"
                value={draftSettings.upiId || ''}
                onChange={(e) => setDraftSettings({ ...draftSettings, upiId: e.target.value })}
                placeholder="smarttech.store@upi"
                className="font-mono"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cms-upi-qr">Custom UPI QR Image URL (optional)</Label>
              <Input
                id="cms-upi-qr"
                value={draftSettings.upiQrUrl || ''}
                onChange={(e) => setDraftSettings({ ...draftSettings, upiQrUrl: e.target.value })}
                placeholder="https://... or /upi-qr.png"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cms-favicon">Logo / Favicon URL (optional)</Label>
              <Input
                id="cms-favicon"
                value={draftSettings.faviconUrl || ''}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    faviconUrl: e.target.value,
                    logoUrl: e.target.value,
                  })
                }
                placeholder="https://.../favicon.png"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={draftSettings.codEnabled ?? true}
                onChange={(e) =>
                  setDraftSettings({ ...draftSettings, codEnabled: e.target.checked })
                }
              />
              Enable Cash on Delivery (COD)
            </label>
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={draftSettings.storePickupEnabled ?? true}
                onChange={(e) =>
                  setDraftSettings({ ...draftSettings, storePickupEnabled: e.target.checked })
                }
              />
              Enable Store Pickup
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="cms-seo-title">SEO Browser Title (English)</Label>
              <Input
                id="cms-seo-title"
                value={draftSettings.seoTitle.en}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    seoTitle: { ...draftSettings.seoTitle, en: e.target.value },
                  })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cms-seo-desc">SEO Meta Description (English)</Label>
              <Input
                id="cms-seo-desc"
                value={draftSettings.seoDescription.en}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    seoDescription: { ...draftSettings.seoDescription, en: e.target.value },
                  })
                }
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="cms-soc-ig">Instagram URL</Label>
              <Input
                id="cms-soc-ig"
                value={draftSettings.socialLinks?.instagram || ''}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    socialLinks: { ...draftSettings.socialLinks, instagram: e.target.value },
                  })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cms-soc-yt">YouTube URL</Label>
              <Input
                id="cms-soc-yt"
                value={draftSettings.socialLinks?.youtube || ''}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    socialLinks: { ...draftSettings.socialLinks, youtube: e.target.value },
                  })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cms-soc-li">LinkedIn URL</Label>
              <Input
                id="cms-soc-li"
                value={draftSettings.socialLinks?.linkedin || ''}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    socialLinks: { ...draftSettings.socialLinks, linkedin: e.target.value },
                  })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cms-footer-en">Footer Copyright (EN)</Label>
              <Input
                id="cms-footer-en"
                value={draftSettings.footerText.en}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    footerText: { ...draftSettings.footerText, en: e.target.value },
                  })
                }
              />
            </div>
          </div>

          <Button
            type="button"
            variant="secondary"
            onClick={() => saveSettingsMut.mutate()}
            disabled={saveSettingsMut.isPending}
          >
            <Save className="h-4 w-4" />
            Save &amp; Publish Business Settings
          </Button>
        </CardContent>
      </Card>

      {/* Website Banners Editor (Hero, Promo, Announcement) */}
      {heroDraft && (
        <Card>
          <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <CardTitle className="text-base">Homepage Hero &amp; Promo Banners (CMS)</CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={heroDraft.id}
                onValueChange={(id) => {
                  const found = banners.find((b) => b.id === id);
                  if (found) {
                    setSelectedBannerId(found.id);
                    setHeroDraft(found);
                  }
                }}
              >
                <SelectTrigger className="w-56">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {banners.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      [{b.placement}] {b.title.en.slice(0, 28)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  const newBan: WebsiteBanner = {
                    id: `banner-${Date.now()}`,
                    placement: 'promo',
                    title: { en: 'New Promo Offer', ta: 'புதிய சலுகை' },
                    subtitle: { en: 'Limited-time store bundle', ta: 'குறுகிய கால சலுகை' },
                    ctaLabel: { en: 'Shop Deals', ta: 'சலுகைகள் பார்க்க' },
                    ctaHref: '/products',
                    sortOrder: banners.length + 1,
                  };
                  setSelectedBannerId(newBan.id);
                  setHeroDraft(newBan);
                }}
              >
                <Plus className="h-4 w-4" />
                New Banner
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Placement</Label>
                <Select
                  value={heroDraft.placement}
                  onValueChange={(v) =>
                    setHeroDraft({ ...heroDraft, placement: v as WebsiteBanner['placement'] })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="hero">Hero</SelectItem>
                    <SelectItem value="promo">Promo</SelectItem>
                    <SelectItem value="announcement">Announcement</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ban-cta-label">CTA Button Label (EN)</Label>
                <Input
                  id="ban-cta-label"
                  value={heroDraft.ctaLabel.en}
                  onChange={(e) =>
                    setHeroDraft({
                      ...heroDraft,
                      ctaLabel: { ...heroDraft.ctaLabel, en: e.target.value },
                    })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ban-cta-href">CTA Target Route</Label>
                <Input
                  id="ban-cta-href"
                  value={heroDraft.ctaHref}
                  onChange={(e) => setHeroDraft({ ...heroDraft, ctaHref: e.target.value })}
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ban-title-en">Hero Headline (English)</Label>
                <Input
                  id="ban-title-en"
                  value={heroDraft.title.en}
                  onChange={(e) =>
                    setHeroDraft({
                      ...heroDraft,
                      title: { ...heroDraft.title, en: e.target.value },
                    })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ban-title-ta">Hero Headline (தமிழ்)</Label>
                <Input
                  id="ban-title-ta"
                  value={heroDraft.title.ta}
                  onChange={(e) =>
                    setHeroDraft({
                      ...heroDraft,
                      title: { ...heroDraft.title, ta: e.target.value },
                    })
                  }
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ban-sub-en">Hero Subtitle (English)</Label>
                <Textarea
                  id="ban-sub-en"
                  value={heroDraft.subtitle.en}
                  onChange={(e) =>
                    setHeroDraft({
                      ...heroDraft,
                      subtitle: { ...heroDraft.subtitle, en: e.target.value },
                    })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ban-sub-ta">Hero Subtitle (தமிழ்)</Label>
                <Textarea
                  id="ban-sub-ta"
                  value={heroDraft.subtitle.ta}
                  onChange={(e) =>
                    setHeroDraft({
                      ...heroDraft,
                      subtitle: { ...heroDraft.subtitle, ta: e.target.value },
                    })
                  }
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="secondary" onClick={() => saveBannerMut.mutate()}>
                <Save className="h-4 w-4" />
                Save Hero Banner
              </Button>
              {banners.some((b) => b.id === heroDraft.id) && banners.length > 1 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => deleteBannerMut.mutate(heroDraft.id)}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                  Delete Banner
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* FAQs & Testimonials Manager */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Manage FAQs ({faqs.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2 rounded-xl border border-border bg-muted/30 p-3">
              <Select
                value={newFaqCategory}
                onValueChange={(v) => setNewFaqCategory(v as FaqItem['category'])}
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="service">Service</SelectItem>
                  <SelectItem value="sales">Sales</SelectItem>
                  <SelectItem value="warranty">Warranty</SelectItem>
                  <SelectItem value="billing">Billing &amp; GST</SelectItem>
                </SelectContent>
              </Select>
              <Input
                value={newFaqQEn}
                onChange={(e) => setNewFaqQEn(e.target.value)}
                placeholder="New Question (English)"
              />
              <Input
                value={newFaqQTa}
                onChange={(e) => setNewFaqQTa(e.target.value)}
                placeholder="New Question (Tamil - optional)"
              />
              <Textarea
                value={newFaqAEn}
                onChange={(e) => setNewFaqAEn(e.target.value)}
                placeholder="Answer (English)"
              />
              <Textarea
                value={newFaqATa}
                onChange={(e) => setNewFaqATa(e.target.value)}
                placeholder="Answer (Tamil - optional)"
              />
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={!newFaqQEn.trim() || !newFaqAEn.trim()}
                  onClick={() => addFaqMut.mutate()}
                >
                  <Plus className="h-4 w-4" />
                  Add FAQ
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!newFaqQEn.trim() || faqAiLoading}
                  onClick={async () => {
                    setFaqAiLoading(true);
                    try {
                      const res = await generateBilingualCopyWithAi(newFaqQEn.trim());
                      setNewFaqQEn(res.titleEn);
                      setNewFaqQTa(res.titleTa);
                      if (!newFaqAEn.trim()) setNewFaqAEn(res.bodyEn);
                      if (!newFaqATa.trim()) setNewFaqATa(res.bodyTa);
                    } finally {
                      setFaqAiLoading(false);
                    }
                  }}
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#397BFF]" />
                  {faqAiLoading ? 'Drafting...' : 'Draft Tamil + Answer (Free AI)'}
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              {faqs.map((faq) =>
                editingFaq?.id === faq.id ? (
                  <div key={faq.id} className="space-y-2 rounded-lg border border-secondary p-3 text-xs">
                    <Input
                      value={editingFaq.question.en}
                      onChange={(e) =>
                        setEditingFaq({
                          ...editingFaq,
                          question: { ...editingFaq.question, en: e.target.value },
                        })
                      }
                    />
                    <Textarea
                      value={editingFaq.answer.en}
                      onChange={(e) =>
                        setEditingFaq({
                          ...editingFaq,
                          answer: { ...editingFaq.answer, en: e.target.value },
                        })
                      }
                    />
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => updateFaqMut.mutate(editingFaq)}
                      >
                        Save
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setEditingFaq(null)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div
                    key={faq.id}
                    className="flex items-start justify-between gap-2 rounded-lg border border-border p-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold">
                        [{faq.category}] {faq.question.en}
                      </p>
                      <p className="mt-0.5 text-muted-foreground">{faq.answer.en}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingFaq(faq)}
                        className="text-muted-foreground hover:text-secondary"
                        aria-label="Edit FAQ"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteFaqMut.mutate(faq.id)}
                        className="text-muted-foreground hover:text-destructive"
                        aria-label="Delete FAQ"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                )
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Published Testimonials ({testimonials.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2 rounded-xl border border-border bg-muted/30 p-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <Input
                  value={testCustomerName}
                  onChange={(e) => setTestCustomerName(e.target.value)}
                  placeholder="Customer Name"
                />
                <Input
                  value={testRole}
                  onChange={(e) => setTestRole(e.target.value)}
                  placeholder="Company / City"
                />
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <Input
                  value={testServiceType}
                  onChange={(e) => setTestServiceType(e.target.value)}
                  placeholder="Service / Product Type"
                />
                <Select
                  value={String(testRating)}
                  onValueChange={(v) => setTestRating(Number(v))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[5, 4, 3, 2, 1].map((r) => (
                      <SelectItem key={r} value={String(r)}>
                        {r} Stars
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Textarea
                value={testQuoteEn}
                onChange={(e) => setTestQuoteEn(e.target.value)}
                placeholder="Customer Quote (English)"
              />
              <Input
                value={testQuoteTa}
                onChange={(e) => setTestQuoteTa(e.target.value)}
                placeholder="Quote (Tamil - optional)"
              />
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={!testCustomerName.trim() || !testQuoteEn.trim()}
                onClick={() => addTestimonialMut.mutate()}
              >
                <Star className="h-4 w-4" />
                Add Testimonial
              </Button>
            </div>

            <div className="space-y-2">
              {testimonials.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-2 rounded-lg border border-border p-3 text-xs"
                >
                  <div>
                    <p className="font-semibold">
                      {item.customerName} ({item.roleOrCompany}) &bull; {item.rating}★
                    </p>
                    <p className="mt-0.5 text-muted-foreground">{item.quote.en}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteTestimonialMut.mutate(item.id)}
                    className="text-muted-foreground hover:text-destructive"
                    aria-label="Delete testimonial"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Catalogue Categories, Brands & Service Categories CMS */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Tags className="h-4 w-4 text-secondary" />
            Catalogue Categories, Brands &amp; Service Packages (CMS)
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-6 lg:grid-cols-3">
          {/* Product Categories */}
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Product Categories ({categories.length})
            </p>
            <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-2.5">
              <Input
                value={catNameEn}
                onChange={(e) => setCatNameEn(e.target.value)}
                placeholder="Category Name (EN)"
              />
              <Input
                value={catNameTa}
                onChange={(e) => setCatNameTa(e.target.value)}
                placeholder="Name (TA - optional)"
              />
              <Input
                value={catSlug}
                onChange={(e) => setCatSlug(e.target.value)}
                placeholder="slug (auto if blank)"
                className="font-mono text-xs"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!catNameEn.trim()}
                onClick={() => saveCategoryMut.mutate()}
              >
                <Plus className="h-3.5 w-3.5" />
                Save Category
              </Button>
            </div>
            <div className="space-y-1.5">
              {categories.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-md border border-border px-2.5 py-1.5 text-xs"
                >
                  <span>
                    {c.name.en} <span className="font-mono text-muted-foreground">({c.slug})</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteCategoryMut.mutate(c.id)}
                    className="text-muted-foreground hover:text-destructive"
                    aria-label={`Delete category ${c.name.en}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Brands */}
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Hardware Brands ({brands.length})
            </p>
            <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-2.5">
              <Input
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                placeholder="Brand Name (e.g. Lenovo)"
              />
              <Input
                value={brandSlug}
                onChange={(e) => setBrandSlug(e.target.value)}
                placeholder="slug (auto if blank)"
                className="font-mono text-xs"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!brandName.trim()}
                onClick={() => saveBrandMut.mutate()}
              >
                <Plus className="h-3.5 w-3.5" />
                Save Brand
              </Button>
            </div>
            <div className="space-y-1.5">
              {brands.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between rounded-md border border-border px-2.5 py-1.5 text-xs"
                >
                  <span>
                    {b.name} <span className="font-mono text-muted-foreground">({b.slug})</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteBrandMut.mutate(b.id)}
                    className="text-muted-foreground hover:text-destructive"
                    aria-label={`Delete brand ${b.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Service Packages */}
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Service Packages ({services.length})
            </p>
            <div className="space-y-2">
              {services.map((srv) =>
                editingService?.id === srv.id ? (
                  <div
                    key={srv.id}
                    className="space-y-2 rounded-lg border border-secondary p-2.5 text-xs"
                  >
                    <Input
                      value={editingService.name.en}
                      onChange={(e) =>
                        setEditingService({
                          ...editingService,
                          name: { ...editingService.name, en: e.target.value },
                        })
                      }
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <Input
                        type="number"
                        value={editingService.priceMin}
                        onChange={(e) =>
                          setEditingService({
                            ...editingService,
                            priceMin: Number(e.target.value) || 0,
                          })
                        }
                        placeholder="Min ₹"
                      />
                      <Input
                        type="number"
                        value={editingService.warrantyDays}
                        onChange={(e) =>
                          setEditingService({
                            ...editingService,
                            warrantyDays: Number(e.target.value) || 0,
                          })
                        }
                        placeholder="Warranty days"
                      />
                    </div>
                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={editingService.isAvailable}
                        onChange={(e) =>
                          setEditingService({ ...editingService, isAvailable: e.target.checked })
                        }
                      />
                      Visible on Public Site
                    </label>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => saveServiceMut.mutate(editingService)}
                      >
                        Save
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setEditingService(null)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div
                    key={srv.id}
                    className="flex items-center justify-between rounded-md border border-border px-2.5 py-1.5 text-xs"
                  >
                    <div>
                      <p className="font-medium">{srv.name.en}</p>
                      <p className="text-[11px] text-muted-foreground">
                        ₹{srv.priceMin}+ &bull; {srv.warrantyDays}d warranty
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setEditingService(srv)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
