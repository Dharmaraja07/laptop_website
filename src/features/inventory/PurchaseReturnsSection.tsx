import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Printer, RotateCcw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
import { useToast } from '@/hooks/useToast';
import { inventoryRepository } from '@/repositories/inventoryRepository';
import type {
  PurchaseOrderRecord,
  PurchaseReturnRecord,
  PurchaseReturnRefundStatus,
} from '@/types/inventory';
import { formatCurrency, formatDateTime } from '@/utils/format';

export function PurchaseReturnsSection({
  purchaseOrders,
}: {
  purchaseOrders: PurchaseOrderRecord[];
}) {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedPoId, setSelectedPoId] = useState('');
  const [returnQtys, setReturnQtys] = useState<Record<string, number>>({});
  const [reason, setReason] = useState('');
  const [creditNoteNumber, setCreditNoteNumber] = useState('');
  const [refundStatus, setRefundStatus] = useState<PurchaseReturnRefundStatus>('credit_note');
  const [refundedAmount, setRefundedAmount] = useState(0);
  const [printDoc, setPrintDoc] = useState<PurchaseReturnRecord | null>(null);

  const { data: purchaseReturns = [] } = useQuery({
    queryKey: ['purchase-returns'],
    queryFn: () => inventoryRepository.listPurchaseReturns(),
  });

  const eligiblePos = purchaseOrders.filter((po) =>
    po.items.some((it) => it.quantityReceived > 0)
  );
  const selectedPo = eligiblePos.find((po) => po.id === selectedPoId) ?? eligiblePos[0];

  const createMut = useMutation({
    mutationFn: () => {
      if (!selectedPo) throw new Error('Select a received purchase order');
      const items = selectedPo.items
        .map((it) => ({ poItemId: it.id, quantity: returnQtys[it.id] ?? 0 }))
        .filter((i) => i.quantity > 0);
      if (items.length === 0) throw new Error('Enter return quantity > 0 for at least one item');
      return inventoryRepository.createPurchaseReturn(
        {
          purchaseOrderId: selectedPo.id,
          reason,
          creditNoteNumber,
          refundStatus,
          refundedAmount,
          items,
        },
        user!
      );
    },
    onSuccess: (created) => {
      void qc.invalidateQueries({ queryKey: ['purchase-returns'] });
      void qc.invalidateQueries({ queryKey: ['inventory-items'] });
      void qc.invalidateQueries({ queryKey: ['inventory-movements'] });
      void qc.invalidateQueries({ queryKey: ['suppliers'] });
      toast({ title: `Purchase Return ${created.returnNumber} recorded`, variant: 'success' });
      setCreateOpen(false);
      setReason('');
      setCreditNoteNumber('');
      setReturnQtys({});
      setRefundedAmount(0);
    },
    onError: (e) =>
      toast({ title: e instanceof Error ? e.message : 'Return failed', variant: 'error' }),
  });

  const markRefundMut = useMutation({
    mutationFn: (pr: PurchaseReturnRecord) =>
      inventoryRepository.recordPurchaseReturnRefund(
        pr.id,
        pr.totalAmount,
        'refunded',
        pr.creditNoteNumber || `CN-${pr.returnNumber}`
      ),
    onSuccess: (updated) => {
      void qc.invalidateQueries({ queryKey: ['purchase-returns'] });
      toast({
        title: `Supplier refund settled for ${updated.returnNumber}`,
        variant: 'success',
      });
    },
  });

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base">
              Supplier Purchase Returns &amp; Credit Notes ({purchaseReturns.length})
            </CardTitle>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={eligiblePos.length === 0}
            onClick={() => {
              if (eligiblePos[0]) setSelectedPoId(eligiblePos[0].id);
              setCreateOpen(true);
            }}
          >
            <RotateCcw className="h-4 w-4" />
            New Purchase Return
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {purchaseReturns.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {eligiblePos.length === 0
                ? 'Receive a Purchase Order (GRN) first to initiate supplier purchase returns.'
                : 'No purchase returns recorded yet.'}
            </p>
          ) : (
            purchaseReturns.map((pr) => (
              <div
                key={pr.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-border p-4 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-secondary">
                      {pr.returnNumber}
                    </span>
                    <Badge variant="outline">PO: {pr.poNumber}</Badge>
                    <Badge
                      variant={
                        pr.refundStatus === 'refunded' || pr.refundStatus === 'credit_note'
                          ? 'success'
                          : 'warning'
                      }
                      className="capitalize"
                    >
                      {pr.refundStatus.replace(/_/g, ' ')}
                    </Badge>
                    {pr.creditNoteNumber && (
                      <Badge variant="secondary" className="font-mono">
                        CN: {pr.creditNoteNumber}
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm font-semibold">{pr.supplierName}</p>
                  <p className="text-xs text-muted-foreground">
                    {pr.items.map((i) => `${i.productName} (x${i.quantity})`).join(', ')} &bull;
                    Reason: {pr.reason}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Total Return: {formatCurrency(pr.totalAmount)} &bull; Refunded:{' '}
                    {formatCurrency(pr.refundedAmount)} &bull; {formatDateTime(pr.createdAt)}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  {pr.refundStatus === 'pending' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => markRefundMut.mutate(pr)}
                    >
                      Mark Refund Settled
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setPrintDoc(pr)}
                  >
                    <Printer className="h-4 w-4" />
                    Print Note
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Create Purchase Return Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create Supplier Purchase Return</DialogTitle>
            <DialogDescription>
              Select received goods to return to supplier. Stock and supplier balance adjust
              transactionally.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Purchase Order (Received Items)</Label>
              <Select
                value={selectedPo?.id || ''}
                onValueChange={(v) => {
                  setSelectedPoId(v);
                  setReturnQtys({});
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select Purchase Order" />
                </SelectTrigger>
                <SelectContent>
                  {eligiblePos.map((po) => (
                    <SelectItem key={po.id} value={po.id}>
                      {po.poNumber} — {po.supplierName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {selectedPo && (
              <div className="space-y-2 rounded-xl border border-border p-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase">
                  Received PO Items
                </p>
                {selectedPo.items
                  .filter((it) => it.quantityReceived > 0)
                  .map((it) => (
                    <div
                      key={it.id}
                      className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-2 last:border-0"
                    >
                      <div className="text-xs">
                        <p className="font-semibold">{it.productName}</p>
                        <p className="text-muted-foreground">
                          Received: {it.quantityReceived} &bull; Unit Cost:{' '}
                          {formatCurrency(it.unitCost)} (+{it.taxRate}% GST)
                        </p>
                      </div>
                      <Input
                        type="number"
                        min={0}
                        max={it.quantityReceived}
                        value={returnQtys[it.id] ?? 0}
                        onChange={(e) =>
                          setReturnQtys((prev) => ({
                            ...prev,
                            [it.id]: Number(e.target.value),
                          }))
                        }
                        className="h-8 w-24 text-xs"
                        aria-label={`Return qty for ${it.productName}`}
                      />
                    </div>
                  ))}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="pr-cn">Supplier Credit Note #</Label>
                <Input
                  id="pr-cn"
                  value={creditNoteNumber}
                  onChange={(e) => setCreditNoteNumber(e.target.value)}
                  placeholder="CN-2026-001"
                  className="font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Settlement Status</Label>
                <Select
                  value={refundStatus}
                  onValueChange={(v) => setRefundStatus(v as PurchaseReturnRefundStatus)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pending Supplier Refund</SelectItem>
                    <SelectItem value="credit_note">Credit Note Issued</SelectItem>
                    <SelectItem value="partial_refund">Partial Refund</SelectItem>
                    <SelectItem value="refunded">Refunded</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pr-ref-amt">Refunded Amount (₹)</Label>
                <Input
                  id="pr-ref-amt"
                  type="number"
                  min={0}
                  value={refundedAmount}
                  onChange={(e) => setRefundedAmount(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pr-reason">Return Reason *</Label>
              <Textarea
                id="pr-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="DOA unit, physical transit damage, or wrong model shipped..."
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={createMut.isPending || reason.trim().length < 4}
                onClick={() => createMut.mutate()}
              >
                {createMut.isPending ? 'Processing...' : 'Submit Purchase Return'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Printable Purchase Return Note */}
      <Dialog open={Boolean(printDoc)} onOpenChange={(o) => !o && setPrintDoc(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Purchase Return Advice — {printDoc?.returnNumber}</DialogTitle>
          </DialogHeader>
          {printDoc && (
            <div className="space-y-4 text-xs">
              <div className="flex justify-between border-b border-border pb-3">
                <div>
                  <p className="font-bold text-sm">SMARTTECH</p>
                  <p className="text-muted-foreground">Supplier Debit / Return Note</p>
                </div>
                <div className="text-right">
                  <p className="font-mono font-bold">{printDoc.returnNumber}</p>
                  <p className="text-muted-foreground">Original PO: {printDoc.poNumber}</p>
                  {printDoc.creditNoteNumber && <p>Credit Note: {printDoc.creditNoteNumber}</p>}
                </div>
              </div>
              <p>
                <strong>Supplier:</strong> {printDoc.supplierName}
              </p>
              <p>
                <strong>Reason:</strong> {printDoc.reason}
              </p>
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-border">
                    <th className="py-2">Product</th>
                    <th className="py-2 text-right">Qty</th>
                    <th className="py-2 text-right">Unit Cost</th>
                    <th className="py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {printDoc.items.map((it, idx) => (
                    <tr key={idx} className="border-b border-border">
                      <td className="py-2">{it.productName}</td>
                      <td className="py-2 text-right">{it.quantity}</td>
                      <td className="py-2 text-right">{formatCurrency(it.unitCost)}</td>
                      <td className="py-2 text-right font-semibold">
                        {formatCurrency(it.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="flex justify-between pt-2 text-sm font-bold">
                <span>Total Return Value</span>
                <span>{formatCurrency(printDoc.totalAmount)}</span>
              </div>
              <div className="flex justify-end gap-2 print:hidden">
                <Button type="button" variant="outline" onClick={() => setPrintDoc(null)}>
                  Close
                </Button>
                <Button type="button" variant="secondary" onClick={() => window.print()}>
                  <Printer className="h-4 w-4" />
                  Print Return Note
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
