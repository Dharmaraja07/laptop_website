import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Layers, Plus, Save, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/hooks/useToast';
import { inventoryRepository } from '@/repositories/inventoryRepository';
import type { InventoryItemRecord } from '@/types/inventory';

export function ProductEditDialog({
  product,
  onClose,
}: {
  product: InventoryItemRecord | null;
  onClose: () => void;
}) {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [nameEn, setNameEn] = useState('');
  const [costPrice, setCostPrice] = useState(0);
  const [sellingPrice, setSellingPrice] = useState(0);
  const [taxRate, setTaxRate] = useState(18);
  const [reorderLevel, setReorderLevel] = useState(3);
  const [warrantyMonths, setWarrantyMonths] = useState(12);
  const [isFeatured, setIsFeatured] = useState(false);
  const [isOffer, setIsOffer] = useState(false);
  const [offerBadgeEn, setOfferBadgeEn] = useState('');
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    if (product) {
      setNameEn(product.productName);
      setCostPrice(product.costPrice);
      setSellingPrice(product.sellingPrice);
      setTaxRate(product.taxRate);
      setReorderLevel(product.reorderLevel);
      setWarrantyMonths(product.warrantyMonths);
      setIsFeatured(false);
      setIsOffer(false);
      setOfferBadgeEn('');
      setIsActive(true);
    }
  }, [product]);

  const saveMut = useMutation({
    mutationFn: () =>
      inventoryRepository.updateProduct(
        product!.productId,
        {
          nameEn,
          costPrice,
          sellingPrice,
          taxRate,
          reorderLevel,
          warrantyMonths,
          isFeatured,
          isOffer,
          offerBadgeEn,
          isActive,
        },
        user!
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['inventory-items'] });
      void qc.invalidateQueries({ queryKey: ['products'] });
      toast({ title: 'Product details updated', variant: 'success' });
      onClose();
    },
    onError: (e) => toast({ title: e instanceof Error ? e.message : 'Error', variant: 'error' }),
  });

  return (
    <Dialog open={Boolean(product)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit Product — {product?.sku}</DialogTitle>
          <DialogDescription>
            Update pricing, tax rate, reorder alert level, and storefront offer badges.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMut.mutate();
          }}
          className="space-y-3"
        >
          <div className="space-y-1">
            <Label htmlFor="ep-name">Product Name</Label>
            <Input id="ep-name" value={nameEn} onChange={(e) => setNameEn(e.target.value)} required />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor="ep-cost">Cost ₹</Label>
              <Input
                id="ep-cost"
                type="number"
                value={costPrice}
                onChange={(e) => setCostPrice(Number(e.target.value || 0))}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="ep-sell">Sell Price ₹</Label>
              <Input
                id="ep-sell"
                type="number"
                value={sellingPrice}
                onChange={(e) => setSellingPrice(Number(e.target.value || 0))}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="ep-tax">GST %</Label>
              <Input
                id="ep-tax"
                type="number"
                value={taxRate}
                onChange={(e) => setTaxRate(Number(e.target.value || 0))}
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="ep-reorder">Reorder Level</Label>
              <Input
                id="ep-reorder"
                type="number"
                value={reorderLevel}
                onChange={(e) => setReorderLevel(Number(e.target.value || 0))}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="ep-wrn">Warranty (Months)</Label>
              <Input
                id="ep-wrn"
                type="number"
                value={warrantyMonths}
                onChange={(e) => setWarrantyMonths(Number(e.target.value || 0))}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-4 pt-1 text-xs">
            <label className="flex items-center gap-2">
              <Checkbox checked={isFeatured} onCheckedChange={(c) => setIsFeatured(Boolean(c))} />
              Featured on Home
            </label>
            <label className="flex items-center gap-2">
              <Checkbox checked={isOffer} onCheckedChange={(c) => setIsOffer(Boolean(c))} />
              Special Offer
            </label>
            <label className="flex items-center gap-2">
              <Checkbox checked={isActive} onCheckedChange={(c) => setIsActive(Boolean(c))} />
              Active in Storefront
            </label>
          </div>

          {isOffer && (
            <div className="space-y-1">
              <Label htmlFor="ep-badge">Offer Badge Text</Label>
              <Input
                id="ep-badge"
                value={offerBadgeEn}
                onChange={(e) => setOfferBadgeEn(e.target.value)}
                placeholder="e.g., Festive Save ₹4,000"
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="secondary" disabled={saveMut.isPending}>
              <Save className="h-4 w-4" />
              Save Changes
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ProductVariantsDialog({
  product,
  onClose,
}: {
  product: InventoryItemRecord | null;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const qc = useQueryClient();

  const [sku, setSku] = useState('');
  const [variantName, setVariantName] = useState('');
  const [priceOverride, setPriceOverride] = useState('');

  const { data: variants = [] } = useQuery({
    queryKey: ['product-variants', product?.productId],
    queryFn: () => inventoryRepository.listProductVariants(product!.productId),
    enabled: Boolean(product),
  });

  const addMut = useMutation({
    mutationFn: () =>
      inventoryRepository.saveProductVariant(product!.productId, {
        sku,
        variantName,
        priceOverride: priceOverride ? Number(priceOverride) : undefined,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['product-variants', product?.productId] });
      void qc.invalidateQueries({ queryKey: ['products'] });
      setSku('');
      setVariantName('');
      setPriceOverride('');
      toast({ title: 'Variant saved', variant: 'success' });
    },
    onError: (e) => toast({ title: e instanceof Error ? e.message : 'Error', variant: 'error' }),
  });

  const delMut = useMutation({
    mutationFn: (variantId: string) =>
      inventoryRepository.deleteProductVariant(product!.productId, variantId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['product-variants', product?.productId] });
      void qc.invalidateQueries({ queryKey: ['products'] });
      toast({ title: 'Variant removed', variant: 'default' });
    },
  });

  return (
    <Dialog open={Boolean(product)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-secondary" />
            Product Variants — {product?.productName}
          </DialogTitle>
          <DialogDescription>
            Configure RAM/SSD/edition variants and optional price overrides.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addMut.mutate();
            }}
            className="grid gap-2 rounded-xl border border-border bg-muted/25 p-3 sm:grid-cols-12 sm:items-end"
          >
            <div className="space-y-1 sm:col-span-4">
              <Label className="text-xs">Variant SKU</Label>
              <Input
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder={`${product?.sku}-32G`}
                className="h-8 font-mono text-xs uppercase"
                required
              />
            </div>
            <div className="space-y-1 sm:col-span-4">
              <Label className="text-xs">Name</Label>
              <Input
                value={variantName}
                onChange={(e) => setVariantName(e.target.value)}
                placeholder="32GB / 1TB SSD"
                className="h-8 text-xs"
                required
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label className="text-xs">Price ₹</Label>
              <Input
                type="number"
                value={priceOverride}
                onChange={(e) => setPriceOverride(e.target.value)}
                className="h-8 text-xs"
              />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" size="sm" variant="secondary" className="h-8 w-full">
                <Plus className="h-3.5 w-3.5" />
              </Button>
            </div>
          </form>

          {variants.length === 0 ? (
            <p className="text-center text-xs text-muted-foreground py-4">
              No variants configured for this product yet.
            </p>
          ) : (
            <div className="divide-y divide-border rounded-xl border border-border text-xs">
              {variants.map((v) => (
                <div key={v.id} className="flex items-center justify-between p-3">
                  <div>
                    <p className="font-semibold">{v.variantName}</p>
                    <p className="font-mono text-muted-foreground">
                      {v.sku}
                      {v.priceOverride != null ? ` • ₹${v.priceOverride.toLocaleString('en-IN')}` : ''}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7 text-destructive"
                    onClick={() => delMut.mutate(v.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
