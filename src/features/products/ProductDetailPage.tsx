import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CheckCircle2,
  GitCompare,
  Heart,
  MessageSquarePlus,
  ShieldCheck,
  ShoppingCart,
  Star,
  Wrench,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { EmptyState } from '@/components/shared/EmptyState';
import { HardwareVisual } from '@/components/shared/HardwareVisual';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/features/auth/AuthContext';
import { ProductCard } from '@/features/products/ProductCard';
import { ProductEnquiryModal } from '@/features/products/ProductEnquiryModal';
import { useCart } from '@/hooks/useCart';
import { useCompare } from '@/hooks/useCompare';
import { useLocaleText, useProduct, useProducts } from '@/hooks/usePublicData';
import { useToast } from '@/hooks/useToast';
import { customerRepository } from '@/repositories/customerRepository';
import { publicRepository } from '@/repositories/publicRepository';
import { formatCurrency, formatDate } from '@/utils/format';

export function ProductDetailPage() {
  const { slug } = useParams();
  const { t } = useTranslation();
  const { pick } = useLocaleText();
  const { data: product, isLoading } = useProduct(slug);
  const { data: allProducts } = useProducts();
  const { toggleCompare, isCompared } = useCompare();
  const { user } = useAuth();
  const { addItem } = useCart();
  const { toast } = useToast();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [enquiryOpen, setEnquiryOpen] = useState(false);

  const [revName, setRevName] = useState(user?.fullName || '');
  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState('');
  const [revComment, setRevComment] = useState('');

  const { data: reviews = [] } = useQuery({
    queryKey: ['product-reviews', product?.id],
    queryFn: () => publicRepository.getProductReviews(product!.id),
    enabled: Boolean(product?.id),
  });

  const { data: wishlistIds = [] } = useQuery({
    queryKey: ['wishlist-ids', user?.id || 'guest'],
    queryFn: () => customerRepository.getWishlistIds(user),
  });

  const wishlistMut = useMutation({
    mutationFn: () => customerRepository.toggleWishlist(product!.id, user),
    onSuccess: (next) => {
      qc.setQueryData(['wishlist-ids', user?.id || 'guest'], next);
      toast({
        title: next.includes(product!.id) ? 'Saved to wishlist' : 'Removed from wishlist',
        variant: 'default',
      });
    },
  });

  const reviewMut = useMutation({
    mutationFn: () =>
      publicRepository.submitProductReview(
        {
          productId: product!.id,
          reviewerName: revName || user?.fullName || 'Verified Buyer',
          rating: revRating,
          title: revTitle,
          comment: revComment,
        },
        user
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['product-reviews', product?.id] });
      setRevTitle('');
      setRevComment('');
      toast({ title: 'Review published', variant: 'success' });
    },
    onError: (e) => toast({ title: e instanceof Error ? e.message : 'Failed', variant: 'error' }),
  });

  if (isLoading) {
    return (
      <div className="container py-10 space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid gap-8 lg:grid-cols-2">
          <Skeleton className="h-96 w-full rounded-2xl" />
          <Skeleton className="h-96 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="container py-14">
        <EmptyState
          title="Product not found"
          description="The requested hardware item could not be found or has been archived."
          actionLabel={t('common.backToProducts')}
          onAction={() => {
            window.location.href = '/products';
          }}
        />
      </div>
    );
  }

  const activeVariant =
    product.variants?.find((v) => v.id === selectedVariantId) ?? product.variants?.[0];
  const displayPrice = activeVariant?.priceOverride ?? product.basePrice;
  const displaySku = activeVariant?.sku ?? product.sku;
  const displayStock = activeVariant?.stockQuantity ?? product.stockQuantity;

  const activeImage = product.images[selectedImageIdx] ?? product.images[0];
  const relatedProducts = (allProducts ?? [])
    .filter((p) => p.id !== product.id && (p.categorySlug === product.categorySlug || p.isFeatured))
    .slice(0, 3);

  const compared = isCompared(product.id);

  return (
    <div className="container py-10 sm:py-14">
      <div className="mb-7">
        <Link
          to="/products"
          className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-card px-3.5 py-1.5 text-xs font-medium text-muted-foreground shadow-subtle transition-colors hover:border-secondary/40 hover:text-secondary"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {t('common.backToProducts')}
        </Link>
      </div>

      <div className="grid gap-10 lg:grid-cols-12">
        {/* Gallery */}
        <div className="space-y-4 lg:col-span-6">
          <Card className="overflow-hidden p-4 shadow-elevated">
            <div className="h-72 sm:h-[26rem]">
              <HardwareVisual
                visualKey={activeImage?.url || 'laptop-pro'}
                label={pick(product.name)}
              />
            </div>
          </Card>

          {product.images.length > 1 && (
            <div className="flex gap-3">
              {product.images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  className={`h-20 w-24 overflow-hidden rounded-xl border p-1.5 transition-all ${
                    idx === selectedImageIdx
                      ? 'border-secondary ring-2 ring-secondary/25 shadow-card'
                      : 'border-border/80 hover:border-secondary/40'
                  }`}
                >
                  <HardwareVisual visualKey={img.url} label={img.altText} className="p-2" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Summary & Controls */}
        <div className="space-y-6 lg:col-span-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">{product.brandName}</Badge>
              <Badge variant="secondary" className="font-mono">
                SKU: {displaySku}
              </Badge>
              {displayStock > 0 ? (
                <Badge variant={displayStock <= product.reorderLevel ? 'warning' : 'success'}>
                  {displayStock <= product.reorderLevel
                    ? `${t('common.lowStock')} (${displayStock})`
                    : `${t('common.inStock')} (${displayStock})`}
                </Badge>
              ) : (
                <Badge variant="destructive">{t('common.outOfStock')}</Badge>
              )}
            </div>

            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-4xl">
              {pick(product.name)}
            </h1>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              {pick(product.description)}
            </p>
          </div>

          {/* Price Block */}
          <div className="relative overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-br from-card to-surface-secondary/70 p-5 shadow-card dark:border-white/[0.08] dark:from-[#151D2D] dark:to-[#101624]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#00D4FF]/50 to-transparent"
            />
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="font-display text-3xl font-extrabold tabular-nums text-foreground">
                {formatCurrency(displayPrice)}
              </span>
              {product.compareAtPrice && product.compareAtPrice > displayPrice && (
                <>
                  <span className="text-base text-muted-foreground line-through tabular-nums">
                    {formatCurrency(product.compareAtPrice)}
                  </span>
                  <Badge variant="accent" className="font-mono">
                    Save {Math.round(((product.compareAtPrice - displayPrice) / product.compareAtPrice) * 100)}%
                  </Badge>
                </>
              )}
              <Badge variant="outline">GST {product.taxRate}%</Badge>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">{t('common.gstIncluded')}</p>
          </div>

          {/* Variants */}
          {product.variants && product.variants.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                Select Configuration
              </p>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((variant) => {
                  const isActive = activeVariant?.id === variant.id;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => setSelectedVariantId(variant.id)}
                      className={`rounded-xl border px-4 py-2.5 text-xs font-semibold transition-all ${
                        isActive
                          ? 'border-secondary bg-secondary/10 text-secondary shadow-subtle ring-1 ring-secondary/20'
                          : 'border-border/80 bg-card text-foreground hover:border-foreground/25 hover:bg-muted/40'
                      }`}
                    >
                      {variant.variantName}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Guarantees */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex items-center gap-3 rounded-xl border border-border/80 bg-card p-3.5 shadow-subtle">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-secondary/10 text-secondary">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div className="text-xs">
                <p className="font-semibold text-foreground">
                  {product.warrantyMonths} {t('common.months')} {t('common.warranty')}
                </p>
                <p className="text-muted-foreground">Serial-tracked GST invoice</p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-border/80 bg-card p-3.5 shadow-subtle">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-success/10 text-success">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div className="text-xs">
                <p className="font-semibold text-foreground">In-Store Setup Available</p>
                <p className="text-muted-foreground">OS &amp; RAM/SSD customization</p>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap gap-3 pt-1">
            <Button
              type="button"
              size="lg"
              variant="secondary"
              disabled={displayStock <= 0}
              onClick={() => {
                addItem(product, activeVariant?.id, 1);
                toast({ title: `Added ${pick(product.name)} to cart`, variant: 'success' });
              }}
            >
              <ShoppingCart className="h-4 w-4" />
              Add to Cart
            </Button>
            <Button
              type="button"
              size="lg"
              variant="default"
              disabled={displayStock <= 0}
              onClick={() => {
                addItem(product, activeVariant?.id, 1);
                navigate('/cart');
              }}
            >
              Order Now
            </Button>
            <Button
              type="button"
              size="lg"
              variant="outline"
              className="flex-1 sm:flex-none"
              onClick={() => setEnquiryOpen(true)}
            >
              <MessageSquarePlus className="h-4 w-4" />
              {t('common.enquireNow')}
            </Button>
            <Button
              type="button"
              size="lg"
              variant={compared ? 'default' : 'outline'}
              onClick={() => toggleCompare(product)}
            >
              <GitCompare className="h-4 w-4" />
              {compared ? t('common.removeFromCompare') : t('common.addToCompare')}
            </Button>
            <Button
              type="button"
              size="lg"
              variant={wishlistIds.includes(product.id) ? 'secondary' : 'outline'}
              onClick={() => wishlistMut.mutate()}
            >
              <Heart className={`h-4 w-4 ${wishlistIds.includes(product.id) ? 'fill-current' : ''}`} />
              {wishlistIds.includes(product.id) ? 'Wishlisted' : 'Wishlist'}
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/book-service">
                <Wrench className="h-4 w-4" />
                Upgrade / Service
              </Link>
            </Button>
          </div>
        </div>
      </div>

      {/* Specifications Table */}
      <section className="mt-14">
        <Card className="overflow-hidden">
          <div className="border-b border-border/70 bg-muted/30 px-6 py-4">
            <h2 className="font-display text-lg font-bold text-foreground">
              {t('common.specifications')}
            </h2>
          </div>
          <CardContent className="p-0">
            <div className="divide-y divide-border/60">
              {Object.entries(product.specifications).map(([key, value], idx) => (
                <div
                  key={key}
                  className={`grid gap-2 px-6 py-3.5 text-sm sm:grid-cols-3 sm:items-center ${
                    idx % 2 === 1 ? 'bg-muted/15' : ''
                  }`}
                >
                  <span className="font-medium text-muted-foreground">{key}</span>
                  <span className="font-medium text-foreground sm:col-span-2">{value}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Customer Reviews & Ratings */}
      <section className="mt-14 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-foreground sm:text-2xl">
              Customer Reviews &amp; Ratings ({reviews.length})
            </h2>
            {reviews.length > 0 && (
              <p className="text-xs text-muted-foreground">
                Average Rating:{' '}
                {(reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)} / 5.0
              </p>
            )}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <CardContent className="space-y-3 p-5">
              <h3 className="font-display text-sm font-semibold">Write a Review</h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  reviewMut.mutate();
                }}
                className="space-y-3"
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="rev-name" className="text-xs">Your Name</Label>
                    <Input
                      id="rev-name"
                      value={revName}
                      onChange={(e) => setRevName(e.target.value)}
                      required
                      placeholder="e.g., Arjun K"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="rev-rating" className="text-xs">Rating (1–5)</Label>
                    <Input
                      id="rev-rating"
                      type="number"
                      min={1}
                      max={5}
                      value={revRating}
                      onChange={(e) => setRevRating(Math.min(5, Math.max(1, Number(e.target.value) || 5)))}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="rev-title" className="text-xs">Headline</Label>
                  <Input
                    id="rev-title"
                    value={revTitle}
                    onChange={(e) => setRevTitle(e.target.value)}
                    required
                    placeholder="Solid build and fast NVMe speeds"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="rev-body" className="text-xs">Review</Label>
                  <Textarea
                    id="rev-body"
                    value={revComment}
                    onChange={(e) => setRevComment(e.target.value)}
                    required
                    placeholder="Share thermals, battery life, or store delivery experience..."
                  />
                </div>
                <Button type="submit" size="sm" variant="secondary" disabled={reviewMut.isPending}>
                  Submit Review
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="space-y-3 lg:col-span-7">
            {reviews.length === 0 ? (
              <Card>
                <CardContent className="p-8 text-center text-sm text-muted-foreground">
                  No reviews yet. Be the first to review this hardware!
                </CardContent>
              </Card>
            ) : (
              reviews.map((rev) => (
                <Card key={rev.id}>
                  <CardContent className="space-y-2 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1 text-warning">
                        {Array.from({ length: rev.rating }).map((_, idx) => (
                          <Star key={idx} className="h-3.5 w-3.5 fill-current" />
                        ))}
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {rev.reviewerName} &bull; {formatDate(rev.createdAt)}
                      </span>
                    </div>
                    <p className="text-sm font-semibold">{rev.title}</p>
                    <p className="text-xs leading-relaxed text-muted-foreground">{rev.comment}</p>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="mt-14">
          <h2 className="mb-6 font-display text-xl font-bold text-foreground sm:text-2xl">
            {t('common.relatedProducts')}
          </h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {relatedProducts.map((rel) => (
              <ProductCard key={rel.id} product={rel} />
            ))}
          </div>
        </section>
      )}

      <ProductEnquiryModal
        open={enquiryOpen}
        onOpenChange={setEnquiryOpen}
        productId={product.id}
        productName={pick(product.name)}
      />
    </div>
  );
}
