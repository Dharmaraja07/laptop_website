import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ImagePlus, Star, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/useToast';
import { storageRepository, type ProductImageEntry } from '@/repositories/storageRepository';
import type { InventoryItemRecord } from '@/types/inventory';

export function ProductImagesDialog({
  product,
  onClose,
}: {
  product: InventoryItemRecord | null;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [altText, setAltText] = useState('');
  const [progress, setProgress] = useState<number | null>(null);

  const { data: images = [] } = useQuery({
    queryKey: ['product-images', product?.productId],
    queryFn: () => storageRepository.listProductImages(product!.productId),
    enabled: Boolean(product),
  });

  const uploadMut = useMutation({
    mutationFn: async (files: FileList) => {
      if (!product) return;
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i];
        await storageRepository.uploadProductImage(
          product.productId,
          file,
          altText || product.productName,
          (pct) => setProgress(pct)
        );
      }
    },
    onSuccess: () => {
      setProgress(null);
      setAltText('');
      void qc.invalidateQueries({ queryKey: ['product-images', product?.productId] });
      void qc.invalidateQueries({ queryKey: ['products'] });
      toast({ title: 'Product image(s) uploaded', variant: 'success' });
    },
    onError: (e) => {
      setProgress(null);
      toast({ title: e instanceof Error ? e.message : 'Upload failed', variant: 'error' });
    },
  });

  const primaryMut = useMutation({
    mutationFn: (img: ProductImageEntry) =>
      storageRepository.setPrimaryProductImage(img.productId, img.id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['product-images', product?.productId] });
      toast({ title: 'Primary image updated', variant: 'success' });
    },
  });

  const deleteMut = useMutation({
    mutationFn: (img: ProductImageEntry) => storageRepository.deleteProductImage(img),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['product-images', product?.productId] });
      toast({ title: 'Image deleted', variant: 'default' });
    },
  });

  return (
    <Dialog open={Boolean(product)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Product Images — {product?.productName}</DialogTitle>
          <DialogDescription>
            Upload JPEG, PNG, or WebP images (max 5 MB each) to Supabase Storage.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="pimg-alt">Alt Text / Caption</Label>
              <Input
                id="pimg-alt"
                value={altText}
                onChange={(e) => setAltText(e.target.value)}
                placeholder={product?.productName || 'Product photo'}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pimg-file">Select Image File(s)</Label>
              <Input
                id="pimg-file"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                disabled={uploadMut.isPending}
                onChange={(e) => {
                  if (e.target.files?.length) {
                    uploadMut.mutate(e.target.files);
                  }
                }}
              />
            </div>
          </div>

          {progress !== null && (
            <div className="space-y-1">
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full bg-secondary transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="text-xs text-muted-foreground">Uploading... {progress}%</p>
            </div>
          )}

          {images.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
              <ImagePlus className="mb-2 h-6 w-6" />
              No uploaded images yet. Select files above to upload.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-3">
              {images.map((img) => (
                <div key={img.id} className="overflow-hidden rounded-xl border border-border bg-card">
                  <div className="relative h-36 bg-muted">
                    <img
                      src={img.url}
                      alt={img.altText}
                      className="h-full w-full object-cover"
                    />
                    {img.isPrimary && (
                      <Badge variant="secondary" className="absolute left-2 top-2">
                        Primary
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-1 p-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={img.isPrimary || primaryMut.isPending}
                      onClick={() => primaryMut.mutate(img)}
                      title="Set as primary"
                    >
                      <Star className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="text-destructive"
                      disabled={deleteMut.isPending}
                      onClick={() => deleteMut.mutate(img)}
                      title="Delete image"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
