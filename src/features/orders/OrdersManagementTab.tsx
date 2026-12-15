import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, PackageCheck, Printer, RotateCcw, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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
import { useAuth } from '@/features/auth/AuthContext';
import { InvoicePrintModal } from '@/features/pos/InvoicePrintModal';
import { useToast } from '@/hooks/useToast';
import { orderRepository } from '@/repositories/orderRepository';
import type { OrderPaymentMethod, OrderRecord, OrderStatus } from '@/types/erp';
import type { SaleRecord } from '@/types/pos';
import { formatCurrency, formatDateTime } from '@/utils/format';

const ORDER_STATUSES: OrderStatus[] = [
  'pending',
  'confirmed',
  'processing',
  'ready_for_pickup',
  'shipped',
  'delivered',
  'cancelled',
  'return_requested',
  'returned',
];

export function OrdersManagementTab() {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [verifyOrder, setVerifyOrder] = useState<OrderRecord | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<OrderPaymentMethod>('upi_manual');
  const [payRef, setPayRef] = useState('');
  const [invoiceSale, setInvoiceSale] = useState<SaleRecord | null>(null);

  const { data: orders = [] } = useQuery({
    queryKey: ['erp-orders'],
    queryFn: () => orderRepository.listOrders(user),
    enabled: Boolean(user),
  });

  const statusMut = useMutation({
    mutationFn: ({ orderId, nextStatus }: { orderId: string; nextStatus: OrderStatus }) =>
      orderRepository.updateOrderStatus(orderId, nextStatus, `Updated by ${user?.fullName}`, user!),
    onSuccess: (updated) => {
      void qc.invalidateQueries({ queryKey: ['erp-orders'] });
      void qc.invalidateQueries({ queryKey: ['inventory-items'] });
      toast({
        title: `Order ${updated.orderNumber} -> ${updated.status.replace(/_/g, ' ')}`,
        variant: 'success',
      });
    },
    onError: (e) => toast({ title: e instanceof Error ? e.message : 'Failed', variant: 'error' }),
  });

  const reviewCancelMut = useMutation({
    mutationFn: ({ orderId, decision }: { orderId: string; decision: 'approved' | 'rejected' }) =>
      orderRepository.reviewCancellation(
        orderId,
        decision,
        `Cancellation ${decision} by ${user?.fullName}`,
        user!
      ),
    onSuccess: (updated, vars) => {
      void qc.invalidateQueries({ queryKey: ['erp-orders'] });
      void qc.invalidateQueries({ queryKey: ['inventory-items'] });
      toast({
        title: `Order ${updated.orderNumber} cancellation ${vars.decision}`,
        variant: vars.decision === 'approved' ? 'warning' : 'default',
      });
    },
    onError: (e) => toast({ title: e instanceof Error ? e.message : 'Failed', variant: 'error' }),
  });

  const reviewReturnMut = useMutation({
    mutationFn: ({ orderId, decision }: { orderId: string; decision: 'approved' | 'rejected' }) =>
      orderRepository.reviewReturn(
        orderId,
        decision,
        `Return ${decision} by ${user?.fullName}`,
        user!
      ),
    onSuccess: (updated, vars) => {
      void qc.invalidateQueries({ queryKey: ['erp-orders'] });
      void qc.invalidateQueries({ queryKey: ['inventory-items'] });
      toast({
        title: `Order ${updated.orderNumber} return ${vars.decision}`,
        variant: 'success',
      });
    },
    onError: (e) => toast({ title: e instanceof Error ? e.message : 'Failed', variant: 'error' }),
  });

  const generateInvoiceMut = useMutation({
    mutationFn: (orderId: string) => orderRepository.convertOrderToSale(orderId, user!),
    onSuccess: (sale) => {
      void qc.invalidateQueries({ queryKey: ['erp-orders'] });
      void qc.invalidateQueries({ queryKey: ['pos-sales'] });
      setInvoiceSale(sale);
      toast({ title: `GST Invoice ${sale.invoiceNumber} ready`, variant: 'success' });
    },
    onError: (e) => toast({ title: e instanceof Error ? e.message : 'Failed', variant: 'error' }),
  });

  const verifyPayMut = useMutation({
    mutationFn: () =>
      orderRepository.verifyOrderPayment(
        verifyOrder!.id,
        Number(payAmount),
        payMethod,
        payRef || undefined,
        user!
      ),
    onSuccess: (updated) => {
      void qc.invalidateQueries({ queryKey: ['erp-orders'] });
      toast({
        title: `Payment verified for ${updated.orderNumber} (${updated.paymentStatus})`,
        variant: 'success',
      });
      setVerifyOrder(null);
    },
    onError: (e) => toast({ title: e instanceof Error ? e.message : 'Failed', variant: 'error' }),
  });

  return (
    <div className="space-y-4">
      {orders.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            No customer online orders recorded yet.
          </CardContent>
        </Card>
      ) : (
        orders.map((order) => {
          const balance = Math.max(0, order.totalAmount - order.paidAmount);
          return (
            <Card key={order.id}>
              <CardContent className="flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-secondary">
                      {order.orderNumber}
                    </span>
                    <Badge variant="outline" className="capitalize">
                      {order.fulfillmentType}
                    </Badge>
                    <Badge
                      variant={
                        order.paymentStatus === 'paid'
                          ? 'success'
                          : order.paymentStatus === 'partially_paid'
                            ? 'warning'
                            : 'secondary'
                      }
                      className="capitalize"
                    >
                      Payment: {order.paymentStatus.replace(/_/g, ' ')}
                    </Badge>
                    {order.upiReference && (
                      <Badge variant="outline" className="font-mono">
                        UPI Ref: {order.upiReference}
                      </Badge>
                    )}
                  </div>
                  <p className="font-semibold text-foreground">
                    {order.customerName} &bull; {order.customerPhone}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {order.items.map((i) => `${i.productName} (x${i.quantity})`).join(', ')}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Total: {formatCurrency(order.totalAmount)} &bull; Paid:{' '}
                    {formatCurrency(order.paidAmount)} &bull; Placed {formatDateTime(order.createdAt)}
                  </p>
                  {order.cancellationRequest && (
                    <Badge variant="warning">
                      Cancellation Requested: {order.cancellationRequest.reason}
                    </Badge>
                  )}
                  {order.returnRequest && (
                    <Badge variant="warning">
                      Return Requested ({order.returnRequest.condition}):{' '}
                      {order.returnRequest.reason}
                    </Badge>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Select
                    value={order.status}
                    onValueChange={(v) =>
                      statusMut.mutate({ orderId: order.id, nextStatus: v as OrderStatus })
                    }
                  >
                    <SelectTrigger className="h-9 w-44 text-xs capitalize">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ORDER_STATUSES.map((st) => (
                        <SelectItem key={st} value={st} className="capitalize">
                          {st.replace(/_/g, ' ')}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {balance > 0 && (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setVerifyOrder(order);
                        setPayAmount(String(balance));
                        setPayMethod(order.paymentMethod);
                        setPayRef(order.upiReference || '');
                      }}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Verify Payment
                    </Button>
                  )}

                  {order.cancellationRequest?.status === 'requested' && (
                    <div className="flex gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          reviewCancelMut.mutate({ orderId: order.id, decision: 'approved' })
                        }
                      >
                        <XCircle className="h-3.5 w-3.5 text-destructive" />
                        Approve Cancel
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          reviewCancelMut.mutate({ orderId: order.id, decision: 'rejected' })
                        }
                      >
                        Decline
                      </Button>
                    </div>
                  )}

                  {order.returnRequest?.status === 'requested' && (
                    <div className="flex gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          reviewReturnMut.mutate({ orderId: order.id, decision: 'approved' })
                        }
                      >
                        <RotateCcw className="h-3.5 w-3.5 text-secondary" />
                        Approve Return
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          reviewReturnMut.mutate({ orderId: order.id, decision: 'rejected' })
                        }
                      >
                        Decline
                      </Button>
                    </div>
                  )}

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={generateInvoiceMut.isPending}
                    onClick={() => generateInvoiceMut.mutate(order.id)}
                  >
                    <Printer className="h-3.5 w-3.5" />
                    GST Invoice
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })
      )}

      <Dialog open={Boolean(verifyOrder)} onOpenChange={(o) => !o && setVerifyOrder(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <PackageCheck className="h-4 w-4 text-secondary" />
              Verify Order Payment — {verifyOrder?.orderNumber}
            </DialogTitle>
            <DialogDescription>
              Confirm manual UPI, Cash, COD, or In-Store payment receipt.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Payment Method</Label>
              <Select
                value={payMethod}
                onValueChange={(v) => setPayMethod(v as OrderPaymentMethod)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="upi_manual">UPI (Manual Verified)</SelectItem>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="cod">Cash on Delivery</SelectItem>
                  <SelectItem value="in_store">In-Store Counter</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ov-amt">Amount Received (₹)</Label>
                <Input
                  id="ov-amt"
                  type="number"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ov-ref">UPI UTR / Receipt Reference</Label>
                <Input
                  id="ov-ref"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  className="font-mono"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setVerifyOrder(null)}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={verifyPayMut.isPending}
                onClick={() => verifyPayMut.mutate()}
              >
                Confirm Payment Received
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      <InvoicePrintModal sale={invoiceSale} onClose={() => setInvoiceSale(null)} />
    </div>
  );
}
