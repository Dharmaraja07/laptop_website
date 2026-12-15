import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Filter, Search, SlidersHorizontal, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { EmptyState } from '@/components/shared/EmptyState';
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

type PriceBand = 'all' | 'under-15k' | '15k-50k' | '50k-120k' | 'above-120k';
type SortOption = 'featured' | 'price-asc' | 'price-desc';

export function ProductsPage({
  initialView = 'all',
}: {
  initialView?: 'all' | 'offers' | 'accessories';
}) {
  const { t } = useTranslation();
  const { pick } = useLocaleText();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialCategory =
    searchParams.get('category') || (initialView === 'accessories' ? 'accessories' : 'all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedBrand, setSelectedBrand] = useState('all');
  const [priceBand, setPriceBand] = useState<PriceBand>('all');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [offersOnly, setOffersOnly] = useState(initialView === 'offers');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 9;

  const { data: categories } = useProductCategories();
  const { data: brands } = useBrands();
  const { data: products, isLoading } = useProducts();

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
    setInStockOnly(false);
    setOffersOnly(false);
    setSortBy('featured');
  };

  const filteredProducts = useMemo(() => {
    const list = (products ?? []).filter((product) => {
      if (offersOnly && !product.isOffer) return false;
      if (selectedCategory !== 'all' && product.categorySlug !== selectedCategory) return false;
      if (selectedBrand !== 'all' && product.brandName.toLowerCase() !== selectedBrand) {
        return false;
      }
      if (inStockOnly && product.stockQuantity <= 0) return false;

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
  }, [products, offersOnly, selectedCategory, selectedBrand, inStockOnly, priceBand, searchQuery, sortBy]);

  const activeFilterCount =
    (selectedCategory !== 'all' ? 1 : 0) +
    (selectedBrand !== 'all' ? 1 : 0) +
    (priceBand !== 'all' ? 1 : 0) +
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
      {/* Header */}
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-border/70 pb-6 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <Badge variant="secondary">GST-Ready Hardware Catalogue</Badge>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-4xl">
            {t('products.title')}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            {t('products.subtitle')}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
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
        </div>
      </div>

      {/* Category Quick Strip */}
      <div className="mb-7 flex gap-2 overflow-x-auto pb-2">
        <button
          type="button"
          onClick={() => handleCategoryChange('all')}
          className={`shrink-0 rounded-full border px-4 py-1.5 text-xs font-medium transition-all ${
            selectedCategory === 'all'
              ? 'border-secondary bg-secondary text-secondary-foreground shadow-subtle'
              : 'border-border/80 bg-card text-muted-foreground hover:border-foreground/20 hover:text-foreground'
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
                ? 'border-secondary bg-secondary text-secondary-foreground shadow-subtle'
                : 'border-border/80 bg-card text-muted-foreground hover:border-foreground/20 hover:text-foreground'
            }`}
          >
            {pick(cat.name)}
          </button>
        ))}
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Sidebar Filters */}
        <aside
          className={`space-y-5 rounded-2xl border border-border/80 bg-card/90 p-5 shadow-card backdrop-blur-sm lg:sticky lg:top-28 lg:col-span-3 lg:block lg:self-start ${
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
                {paginatedProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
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
