import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Filter, Mic, MicOff, Search, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { AiProviderBadge } from '@/components/shared/AiProviderBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { MotionReveal, PageHeader } from '@/components/shared/TechMotion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { ProductCard } from '@/features/products/ProductCard';
import {
  useBrands,
  useLocaleText,
  useProductCategories,
  useProducts,
} from '@/hooks/usePublicData';
import { useVoiceInput } from '@/hooks/useVoiceInput';
import { findProductsWithAi, type ProductFinderResult } from '@/services/aiService';
import { formatCurrency } from '@/utils/format';

type PriceBand = 'all' | 'under-15k' | '15k-50k' | '50k-120k' | 'above-120k';
type SortOption = 'featured' | 'price-asc' | 'price-desc';

export function ProductsPage({
  initialView = 'all',
}: {
  initialView?: 'all' | 'offers' | 'accessories';
}) {
  const { t, i18n } = useTranslation();
  const { pick } = useLocaleText();
  const locale = i18n.language === 'ta' ? 'ta' : 'en';
  const [searchParams, setSearchParams] = useSearchParams();

  const initialCategory =
    searchParams.get('category') || (initialView === 'accessories' ? 'accessories' : 'all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedBrand, setSelectedBrand] = useState('all');
  const [priceBand, setPriceBand] = useState<PriceBand>('all');
  const [aiMaxPrice, setAiMaxPrice] = useState<number | null>(null);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [offersOnly, setOffersOnly] = useState(initialView === 'offers');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<ProductFinderResult | null>(null);
  const PAGE_SIZE = 9;

  const { data: categories } = useProductCategories();
  const { data: brands } = useBrands();
  const { data: products, isLoading } = useProducts();

  const voice = useVoiceInput(locale, (transcript) => {
    setAiPrompt(transcript);
    void runAiFinder(transcript);
  });

  const handleCategoryChange = (slug: string) => {
    setSelectedCategory(slug);
    if (slug === 'all') {
      searchParams.delete('category');
    } else {
      searchParams.set('category', slug);
    }
    setSearchParams(searchParams, { replace: true });
  };

  const resetFilters = () => {
    setSearchQuery('');
    handleCategoryChange('all');
    setSelectedBrand('all');
    setPriceBand('all');
    setAiMaxPrice(null);
    setInStockOnly(false);
    setOffersOnly(false);
    setSortBy('featured');
    setAiPrompt('');
    setAiResult(null);
  };

  async function runAiFinder(overrideQuery?: string) {
    const query = (overrideQuery ?? aiPrompt).trim();
    if (query.length < 2 || !products?.length) return;
    setAiLoading(true);
    try {
      const res = await findProductsWithAi({
        query,
        products,
        categories: categories ?? [],
        brands: brands ?? [],
        locale,
      });
      setAiResult(res);
      handleCategoryChange(res.filters.categorySlug ?? 'all');
      setSelectedBrand(res.filters.brand ?? 'all');
      setPriceBand(res.filters.priceBand);
      setAiMaxPrice(res.filters.maxPrice);
      setInStockOnly(res.filters.inStockOnly);
      if (res.filters.offersOnly) setOffersOnly(true);
    } finally {
      setAiLoading(false);
    }
  }

  const filteredProducts = useMemo(() => {
    const list = (products ?? []).filter((product) => {
      if (offersOnly && !product.isOffer) return false;
      if (selectedCategory !== 'all' && product.categorySlug !== selectedCategory) return false;
      if (selectedBrand !== 'all' && product.brandName.toLowerCase() !== selectedBrand) {
        return false;
      }
      if (inStockOnly && product.stockQuantity <= 0) return false;
      if (aiMaxPrice !== null && product.basePrice > aiMaxPrice) return false;

      if (priceBand === 'under-15k' && product.basePrice >= 15000) return false;
      if (priceBand === '15k-50k' && (product.basePrice < 15000 || product.basePrice > 50000)) {
        return false;
      }
      if (priceBand === '50k-120k' && (product.basePrice < 50000 || product.basePrice > 120000)) {
        return false;
      }
      if (priceBand === 'above-120k' && product.basePrice <= 120000) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const haystack = [
          product.name.en,
          product.name.ta,
          product.sku,
          product.brandName,
          product.shortDescription.en,
          ...Object.values(product.specifications),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => a.basePrice - b.basePrice);
    }
    if (sortBy === 'price-desc') {
      return [...list].sort((a, b) => b.basePrice - a.basePrice);
    }
    return [...list].sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured));
  }, [products, offersOnly, selectedCategory, selectedBrand, inStockOnly, aiMaxPrice, priceBand, searchQuery, sortBy]);

  const activeFilterCount =
    (selectedCategory !== 'all' ? 1 : 0) +
    (selectedBrand !== 'all' ? 1 : 0) +
    (priceBand !== 'all' ? 1 : 0) +
    (aiMaxPrice !== null ? 1 : 0) +
    (inStockOnly ? 1 : 0) +
    (offersOnly ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedProducts = useMemo(
    () => filteredProducts.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredProducts, safePage]
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCategory, selectedBrand, priceBand, inStockOnly, offersOnly, searchQuery, sortBy]);

  return (
    <div className="container py-10 sm:py-14">
      <PageHeader
        badge={<Badge variant="secondary">GST-Ready Hardware Catalogue</Badge>}
        title={t('products.title')}
        subtitle={t('products.subtitle')}
        actions={
          <>
            <Badge variant="outline" className="px-3.5 py-1.5 font-mono text-xs">
              {filteredProducts.length} / {products?.length ?? 0} items
            </Badge>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="lg:hidden"
              onClick={() => setMobileFiltersOpen((prev) => !prev)}
            >
              <Filter className="h-4 w-4" />
              Filters {activeFilterCount > 0 ? `(${activeFilterCount})` : ''}
            </Button>
          </>
        }
      />

      {/* AI Hardware Finder (100% Free Hybrid Local + Free-Tier Cloud) */}
      <div className="mb-6 rounded-2xl border border-[#397BFF]/25 bg-gradient-to-r from-[#397BFF]/[0.06] via-card/90 to-secondary/[0.06] p-4 shadow-card backdrop-blur-xl dark:bg-[#101624]/90 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#397BFF]/15 text-[#397BFF]">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-sm font-semibold text-foreground">
                {t('ai.productFinderTitle')}
              </h2>
              <p className="text-xs text-muted-foreground">{t('ai.productFinderSubtitle')}</p>
            </div>
          </div>
          {aiResult ? (
            <AiProviderBadge provider={aiResult.provider} cached={aiResult.cached} />
          ) : null}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runAiFinder();
          }}
          className="mt-3 flex flex-col gap-2 sm:flex-row"
        >
          <Input
            aria-label={t('ai.productFinderTitle')}
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder={t('ai.productFinderPlaceholder')}
            className="flex-1 bg-background/80"
          />
          <div className="flex items-center gap-2">
            {voice.isSupported ? (
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={voice.toggleListening}
                aria-label={t('ai.voiceInput')}
                title={t('ai.voiceInput')}
              >
                {voice.isListening ? (
                  <MicOff className="h-4 w-4 text-destructive" />
                ) : (
                  <Mic className="h-4 w-4" />
                )}
              </Button>
            ) : null}
            <Button type="submit" variant="secondary" disabled={aiLoading || aiPrompt.trim().length < 2}>
              <Sparkles className="h-4 w-4" />
              {aiLoading ? t('ai.analyzing') : t('ai.findMatch')}
            </Button>
            {aiResult ? (
              <Button type="button" variant="ghost" size="sm" onClick={resetFilters}>
                {t('common.resetFilters')}
              </Button>
            ) : null}
          </div>
        </form>

        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {[
            'Coding laptop under ₹60k',
            'In-stock printer under ₹30k',
            'ThinkPad with 32GB RAM',
          ].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => {
                setAiPrompt(preset);
                void runAiFinder(preset);
              }}
              className="rounded-full border border-border/70 bg-background/70 px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:border-[#397BFF]/50 hover:text-foreground"
            >
              {preset}
            </button>
          ))}
        </div>

        {aiResult ? (
          <div className="mt-3 space-y-2 rounded-xl border border-border/70 bg-background/80 p-3 text-xs">
            <p className="font-medium text-foreground">{aiResult.summary}</p>
            {aiResult.recommendedProducts.length > 0 ? (
              <div className="flex flex-wrap gap-2 pt-1">
                {aiResult.recommendedProducts.map((item) => (
                  <Link
                    key={item.id}
                    to={`/products/${item.slug}`}
                    className="inline-flex items-center gap-2 rounded-lg border border-[#397BFF]/25 bg-[#397BFF]/5 px-2.5 py-1.5 font-medium text-foreground transition-colors hover:border-[#397BFF] hover:bg-[#397BFF]/10"
                  >
                    <span>{pick(item.name)}</span>
                    <span className="font-mono text-[11px] text-secondary">
                      {formatCurrency(item.basePrice)}
                    </span>
                  </Link>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Category Quick Strip */}
      <div className="mb-7 flex gap-2 overflow-x-auto pb-2">
        <button
          type="button"
          onClick={() => handleCategoryChange('all')}
          className={`shrink-0 rounded-full border px-4 py-1.5 text-xs font-medium transition-all ${
            selectedCategory === 'all'
              ? 'border-[#397BFF] bg-[#397BFF] text-white shadow-glow'
              : 'border-border/80 bg-card text-muted-foreground hover:border-[#397BFF]/40 hover:text-foreground dark:border-white/[0.08] dark:bg-[#101624]'
          }`}
        >
          {t('common.allCategories')}
        </button>
        {categories?.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => handleCategoryChange(cat.slug)}
            className={`shrink-0 rounded-full border px-4 py-1.5 text-xs font-medium transition-all ${
              selectedCategory === cat.slug
                ? 'border-[#397BFF] bg-[#397BFF] text-white shadow-glow'
                : 'border-border/80 bg-card text-muted-foreground hover:border-[#397BFF]/40 hover:text-foreground dark:border-white/[0.08] dark:bg-[#101624]'
            }`}
          >
            {pick(cat.name)}
          </button>
        ))}
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Sidebar Filters */}
        <aside
          className={`space-y-5 rounded-2xl border border-border/80 bg-card/90 p-5 shadow-card backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#101624]/90 lg:sticky lg:top-28 lg:col-span-3 lg:block lg:self-start ${
            mobileFiltersOpen ? 'block' : 'hidden'
          }`}
        >
          <div className="flex items-center justify-between border-b border-border/60 pb-3">
            <h2 className="flex items-center gap-2 font-display text-xs font-semibold uppercase tracking-[0.12em] text-foreground">
              <SlidersHorizontal className="h-3.5 w-3.5 text-secondary" />
              Filters
            </h2>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-medium text-secondary hover:underline"
              >
                {t('common.resetFilters')}
              </button>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="catalog-search">{t('products.searchLabel')}</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                id="catalog-search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('common.searchPlaceholder')}
                className="pl-9 pr-8"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label>{t('common.allBrands')}</Label>
            <Select value={selectedBrand} onValueChange={setSelectedBrand}>
              <SelectTrigger>
                <SelectValue placeholder={t('common.allBrands')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('common.allBrands')}</SelectItem>
                {brands?.map((brand) => (
                  <SelectItem key={brand.id} value={brand.name.toLowerCase()}>
                    {brand.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>{t('common.priceRange')}</Label>
            <Select value={priceBand} onValueChange={(v) => setPriceBand(v as PriceBand)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Prices</SelectItem>
                <SelectItem value="under-15k">Under ₹15,000</SelectItem>
                <SelectItem value="15k-50k">₹15,000 – ₹50,000</SelectItem>
                <SelectItem value="50k-120k">₹50,000 – ₹1,20,000</SelectItem>
                <SelectItem value="above-120k">Above ₹1,20,000</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>{t('products.sortBy')}</Label>
            <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortOption)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="featured">{t('products.sortFeatured')}</SelectItem>
                <SelectItem value="price-asc">{t('products.sortPriceAsc')}</SelectItem>
                <SelectItem value="price-desc">{t('products.sortPriceDesc')}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2.5 border-t border-border/60 pt-3">
            <Checkbox
              id="in-stock-only"
              checked={inStockOnly}
              onCheckedChange={(checked) => setInStockOnly(Boolean(checked))}
            />
            <Label htmlFor="in-stock-only" className="cursor-pointer font-normal">
              {t('products.inStockOnly')}
            </Label>
          </div>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-9">
          {isLoading ? (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <Skeleton key={n} className="h-80 w-full rounded-2xl" />
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <EmptyState
              title={t('common.noResults')}
              description="Try adjusting your search keywords, brand, or price range."
              actionLabel={t('common.resetFilters')}
              onAction={resetFilters}
            />
          ) : (
            <div className="space-y-6">
              <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {paginatedProducts.map((product, idx) => (
                  <MotionReveal key={product.id} delay={Math.min(idx * 0.05, 0.25)} className="h-full">
                    <ProductCard product={product} />
                  </MotionReveal>
                ))}
              </div>
              {totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-border/70 pt-4 text-xs">
                  <span className="text-muted-foreground">
                    Page {safePage} of {totalPages} ({filteredProducts.length} products)
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={safePage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Prev
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={safePage >= totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    >
                      Next
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
