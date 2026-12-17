import { GitCompare, Trash2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { HardwareVisual } from '@/components/shared/HardwareVisual';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useCompare } from '@/hooks/useCompare';
import { useLocaleText } from '@/hooks/usePublicData';
import { formatCurrency } from '@/utils/format';

export function CompareBarAndDialog() {
  const { items, isOpen, setOpen, removeCompare, clearCompare } = useCompare();
  const { pick } = useLocaleText();
  const { t } = useTranslation();

  if (items.length === 0) return null;

  const allSpecKeys = Array.from(
    new Set(items.flatMap((item) => Object.keys(item.specifications)))
  );

  return (
    <>
      <div className="fixed bottom-20 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-full border border-white/[0.12] bg-[#080B12]/95 px-4 py-2 text-white shadow-elevated backdrop-blur-2xl sm:bottom-6">
        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#397BFF]/20">
          <GitCompare className="h-3.5 w-3.5 text-[#00D4FF]" />
        </div>
        <span className="whitespace-nowrap text-xs font-medium sm:text-sm">
          {t('common.compareProducts')} <span className="font-mono text-[#00D4FF]">({items.length}/3)</span>
        </span>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="h-7 rounded-full px-3.5 text-xs"
          onClick={() => setOpen(true)}
        >
          {t('nav.compare')}
        </Button>
        <button
          type="button"
          onClick={clearCompare}
          className="rounded-full p-1 text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
          aria-label="Clear comparison"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <Dialog open={isOpen} onOpenChange={setOpen}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>{t('common.compareProducts')}</DialogTitle>
            <DialogDescription>
              Side-by-side hardware specification and warranty comparison.
            </DialogDescription>
          </DialogHeader>

          <div className="overflow-x-auto rounded-xl border border-border/70">
            <table className="w-full min-w-[540px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/35">
                  <th className="w-36 px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Model
                  </th>
                  {items.map((product) => (
                    <th key={product.id} className="min-w-[180px] px-4 py-3.5 align-top">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          to={`/products/${product.slug}`}
                          onClick={() => setOpen(false)}
                          className="font-display font-semibold text-foreground hover:text-secondary"
                        >
                          {pick(product.name)}
                        </Link>
                        <button
                          type="button"
                          onClick={() => removeCompare(product.id)}
                          className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                          aria-label={`Remove ${pick(product.name)}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="mt-2.5 h-24 w-full">
                        <HardwareVisual
                          visualKey={product.images[0]?.url || 'laptop-pro'}
                          label={pick(product.name)}
                          className="p-2"
                        />
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                <tr>
                  <td className="px-4 py-3 font-medium text-muted-foreground">Price</td>
                  {items.map((product) => (
                    <td key={product.id} className="px-4 py-3 font-bold tabular-nums text-secondary">
                      {formatCurrency(product.basePrice)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-muted-foreground">Brand</td>
                  {items.map((product) => (
                    <td key={product.id} className="px-4 py-3 font-medium">
                      {product.brandName}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-muted-foreground">
                    {t('common.warranty')}
                  </td>
                  {items.map((product) => (
                    <td key={product.id} className="px-4 py-3">
                      {product.warrantyMonths} {t('common.months')}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-muted-foreground">
                    {t('common.availability')}
                  </td>
                  {items.map((product) => (
                    <td key={product.id} className="px-4 py-3">
                      {product.stockQuantity > 0
                        ? `${product.stockQuantity} units`
                        : t('common.outOfStock')}
                    </td>
                  ))}
                </tr>
                {allSpecKeys.map((specKey) => (
                  <tr key={specKey} className="hover:bg-muted/20">
                    <td className="px-4 py-2.5 font-medium text-muted-foreground">{specKey}</td>
                    {items.map((product) => (
                      <td key={product.id} className="px-4 py-2.5 text-foreground">
                        {product.specifications[specKey] ?? '—'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
