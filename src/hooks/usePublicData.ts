import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { publicRepository } from '@/repositories/publicRepository';
import type { LocalizedText, SupportedLocale } from '@/types/domain';

export function useLocaleText() {
  const { i18n } = useTranslation();
  const locale: SupportedLocale = i18n.language === 'ta' ? 'ta' : 'en';

  const pick = (text: LocalizedText | undefined | null): string => {
    if (!text) return '';
    return locale === 'ta' ? text.ta || text.en : text.en;
  };

  return { locale, pick };
}

export function useWebsiteSettings() {
  return useQuery({
    queryKey: ['website-settings'],
    queryFn: () => publicRepository.getWebsiteSettings(),
  });
}

export function useWebsiteBanners() {
  return useQuery({
    queryKey: ['website-banners'],
    queryFn: () => publicRepository.getBanners(),
  });
}

export function useProductCategories() {
  return useQuery({
    queryKey: ['product-categories'],
    queryFn: () => publicRepository.getProductCategories(),
  });
}

export function useBrands() {
  return useQuery({
    queryKey: ['brands'],
    queryFn: () => publicRepository.getBrands(),
  });
}

export function useProducts() {
  return useQuery({
    queryKey: ['products'],
    queryFn: () => publicRepository.getProducts(),
  });
}

export function useProduct(slug: string | undefined) {
  return useQuery({
    queryKey: ['product', slug],
    queryFn: () => (slug ? publicRepository.getProductBySlug(slug) : Promise.resolve(null)),
    enabled: Boolean(slug),
  });
}

export function useServices() {
  return useQuery({
    queryKey: ['services'],
    queryFn: () => publicRepository.getServices(),
  });
}

export function useTestimonials() {
  return useQuery({
    queryKey: ['testimonials'],
    queryFn: () => publicRepository.getTestimonials(),
  });
}

export function useFaqs() {
  return useQuery({
    queryKey: ['faqs'],
    queryFn: () => publicRepository.getFaqs(),
  });
}
