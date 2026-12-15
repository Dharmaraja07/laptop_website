import { useCallback, useEffect, useState } from 'react';
import { Clock, Lock, Package, SearchCheck } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { publicRepository } from '@/repositories/publicRepository';
import type { TrackedCustomerOrder } from '@/types/domain';
import { formatCurrency, formatDateTime } from '@/utils/format';

export function TrackOrderPage() {
  const [searchParams] = useSearchParams();
  const initialOrder = searchParams.get('order') || '';
  const initialPhone = searchParams.get('phone') || '';

  const [orderNumber, setOrderNumber] = useState(initialOrder);
  const [phoneLast4, setPhoneLast4] = useState(initialPhone);
  const [result, setResult] = useState<TrackedCustomerOrder | null>(null);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);

  const runLookup = useCallback(async (ord: string, ph: string) => {
    if (!ord.trim() || ph.replace(/\D/g, '').length < 4) return;
    setLoading(true);
    try {
      const found = await publicRepository.trackCustomerOrder(ord, ph);
      setResult(found);
      setSearched(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialOrder && initialPhone) {
      void runLookup(initialOrder, initialPhone);
    }
  }, [initialOrder, initialPhone, runLookup]);

  return (
    <div className="container max-w-4xl space-y-8 py-10 sm:py-14">
      <div className="space-y-2 border-b border-border/70 pb-6">
        <Badge variant="outline" className="gap-1.5">
          <Lock className="h-3.5 w-3.5 text-secondary" />
          Phone-Verified Order Lookup
        </Badge>
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-4xl">
          Track Your Hardware Order
        </h1>
        <p className="text-sm text-muted-foreground sm:text-base">
          Enter your order number (e.g., ORD-2026-000101) and the last 4 digits of your phone
          number to view live fulfillment &amp; payment verification status.
        </p>
      </div>

      <Card className="shadow-elevated">
        <CardContent className="p-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runLookup(orderNumber, phoneLast4);
            }}
            className="grid gap-4 sm:grid-cols-12 sm:items-end"
          >
            <div className="space-y-1.5 sm:col-span-5">
              <Label htmlFor="to-num">Order Number</Label>
              <Input
                id="to-num"
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="ORD-2026-000101"
                className="font-mono uppercase"
                required
              />
            </div>
            <div className="space-y-1.5 sm:col-span-4">
              <Label htmlFor="to-ph">Last 4 Phone Digits</Label>
              <Input
                id="to-ph"
                value={phoneLast4}
                onChange={(e) => setPhoneLast4(e.target.value)}
                placeholder="e.g., 2510"
                maxLength={10}
                className="font-mono"
                required
              />
            </div>
            <div className="sm:col-span-3">
              <Button type="submit" variant="secondary" className="w-full" disabled={loading}>
                <SearchCheck className="h-4 w-4" />
                {loading ? 'Checking...' : 'Track Order'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {searched && !result && (
        <Card className="border-destructive/30">
          <CardContent className="p-8 text-center text-sm font-medium text-destructive">
            No order matched that Order Number and Phone combination.
          </CardContent>
        </Card>
      )}

      {result && (
        <div className="space-y-6">
          <Card className="shadow-elevated">
            <CardHeader className="flex flex-col gap-3 border-b border-border/60 bg-muted/20 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-mono text-xs font-semibold text-secondary">
                  {result.orderNumber}
                </p>
                <CardTitle className="mt-1 flex items-center gap-2 text-xl capitalize">
                  <Package className="h-5 w-5 text-secondary" />
                  {result.status.replace(/_/g, ' ')}
                </CardTitle>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline" className="capitalize">
                  {result.fulfillmentType}
                </Badge>
                <Badge
                  variant={result.paymentStatus === 'paid' ? 'success' : 'warning'}
                  className="capitalize"
                >
                  Payment: {result.paymentStatus.replace(/_/g, ' ')}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-5 pt-6">
              <div className="divide-y divide-border/70 rounded-xl border border-border/80 bg-muted/15 px-4 text-xs">
                {result.items.map((it, idx) => (
                  <div key={idx} className="flex items-center justify-between py-2.5">
                    <span>
                      <span className="font-semibold text-foreground">{it.productName}</span>{' '}
                      <span className="font-mono text-muted-foreground">({it.sku})</span> &times;{' '}
                      {it.quantity}
                    </span>
                    <span className="font-semibold tabular-nums">
                      {formatCurrency(it.lineTotal)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold">
                <span>Order Total (incl. GST)</span>
                <span className="tabular-nums text-secondary">
                  {formatCurrency(result.totalAmount)} (Paid: {formatCurrency(result.paidAmount)})
                </span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Order Fulfillment Timeline</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="space-y-4 border-l-2 border-border/80 pl-5">
                {[...result.history].reverse().map((h, i) => (
                  <li key={i} className="space-y-0.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold capitalize text-foreground">
                        {h.toStatus.replace(/_/g, ' ')}
                      </span>
                      <span className="inline-flex items-center gap-1 text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {formatDateTime(h.createdAt)}
                      </span>
                    </div>
                    {h.note && <p className="text-muted-foreground">{h.note}</p>}
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
