import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { GitCompare, Heart, ShieldCheck, ShoppingCart } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { HardwareVisual } from '@/components/shared/HardwareVisual';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useAuth } from '@/features/auth/AuthContext';
import { useCart } from '@/hooks/useCart';
import { useCompare } from '@/hooks/useCompare';
import { useLocaleText } from '@/hooks/usePublicData';
import { useToast } from '@/hooks/useToast';
import { customerRepository } from '@/repositories/customerRepository';
import type { Product } from '@/types/domain';
import { cn, formatCurrency } from '@/utils/format';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { pick } = useLocaleText();
  const { t } = useTranslation();
  const { toggleCompare, isCompared } = useCompare();
  const { user } = useAuth();
  const { addItem } = useCart();
  const { toast } = useToast();
  const qc = useQueryClient();
  const compared = isCompared(product.id);

  const { data: wishlistIds = [] } = useQuery({
    queryKey: ['wishlist-ids', user?.id || 'guest'],
    queryFn: () => customerRepository.getWishlistIds(user),
  });

  const wishlisted = wishlistIds.includes(product.id);
  const wishlistMut = useMutation({
    mutationFn: () => customerRepository.toggleWishlist(product.id, user),
    onSuccess: (next) => {
      qc.setQueryData(['wishlist-ids', user?.id || 'guest'], next);
      toast({
        title: next.includes(product.id) ? 'Saved to wishlist' : 'Removed from wishlist',
        variant: 'default',
      });
    },
  });

  const stockVariant =
    product.stockQuantity <= 0
      ? 'destructive'
      : product.stockQuantity <= product.reorderLevel
        ? 'warning'
        : 'success';

  const stockLabel =
    product.stockQuantity <= 0
      ? t('common.outOfStock')
      : product.stockQuantity <= product.reorderLevel
        ? `${t('common.lowStock')} (${product.stockQuantity})`
        : t('common.inStock');

  return (
    <Card className="group flex h-full flex-col overflow-hidden transition-all duration-200 hover:-translate-y-1 hover:border-secondary/40 hover:shadow-elevated">
      <Link to={`/products/${product.slug}`} className="relative block h-52 overflow-hidden p-3 pb-0">
        <HardwareVisual
          visualKey={product.images[0]?.url || 'laptop-pro'}
          label={pick(product.name)}
          className="transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div className="absolute left-5 top-5 flex flex-wrap gap-1.5">
          <Badge variant="outline" className="bg-card/90 backdrop-blur-md shadow-subtle">
            {product.brandName}
          </Badge>
          {product.isOffer && product.offerBadge && (
            <Badge variant="secondary" className="shadow-subtle">
              {pick(product.offerBadge)}
            </Badge>
          )}
        </div>
      </Link>

      <CardContent className="flex flex-1 flex-col justify-between gap-4 p-5">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-medium text-muted-foreground">
              {product.sku}
            </span>
            <Badge variant={stockVariant}>{stockLabel}</Badge>
          </div>

          <Link to={`/products/${product.slug}`} className="block">
            <h3 className="line-clamp-2 font-display text-base font-semibold leading-snug text-foreground transition-colors group-hover:text-secondary">
              {pick(product.name)}
            </h3>
          </Link>

          <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
            {pick(product.shortDescription)}
          </p>
        </div>

        <div className="space-y-3.5 border-t border-border/70 pt-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-lg font-bold tabular-nums text-foreground">
                {formatCurrency(product.basePrice)}
              </span>
              {product.compareAtPrice && product.compareAtPrice > product.basePrice && (
                <span className="text-xs text-muted-foreground line-through tabular-nums">
                  {formatCurrency(product.compareAtPrice)}
                </span>
              )}
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-muted/50 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-secondary" />
              {product.warrantyMonths}m
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button asChild size="sm" variant="default" className="flex-1">
              <Link to={`/products/${product.slug}`}>{t('common.learnMore')}</Link>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={product.stockQuantity <= 0}
              onClick={() => {
                addItem(product, undefined, 1);
                toast({ title: `Added ${pick(product.name)} to cart`, variant: 'success' });
              }}
              className="px-2.5"
              title="Add to Cart"
              aria-label={`Add ${pick(product.name)} to cart`}
            >
              <ShoppingCart className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              size="sm"
              variant={wishlisted ? 'secondary' : 'outline'}
              onClick={() => wishlistMut.mutate()}
              className="px-2.5"
              title={wishlisted ? 'Remove from Wishlist' : 'Save to Wishlist'}
              aria-label={wishlisted ? 'Remove from Wishlist' : 'Save to Wishlist'}
            >
              <Heart className={cn('h-4 w-4', wishlisted && 'fill-current')} />
            </Button>
            <Button
              type="button"
              size="sm"
              variant={compared ? 'secondary' : 'outline'}
              onClick={() => toggleCompare(product)}
              className={cn('px-2.5')}
              title={compared ? t('common.removeFromCompare') : t('common.addToCompare')}
              aria-label={compared ? t('common.removeFromCompare') : t('common.addToCompare')}
            >
              <GitCompare className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
