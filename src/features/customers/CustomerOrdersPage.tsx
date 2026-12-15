import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, LifeBuoy, Package, Plus, Printer, RotateCcw, XCircle } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import { InvoicePrintModal } from '@/features/pos/InvoicePrintModal';
import { useToast } from '@/hooks/useToast';
import { customerRepository } from '@/repositories/customerRepository';
import { orderRepository } from '@/repositories/orderRepository';
import { posRepository } from '@/repositories/posRepository';
import { supportRequestSchema, type SupportRequestInput } from '@/schemas/auth';
import type { SaleRecord } from '@/types/pos';
import { formatCurrency, formatDate } from '@/utils/format';

export function CustomerOrdersPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showSupportForm, setShowSupportForm] = useState(false);
  const [previewSale, setPreviewSale] = useState<SaleRecord | null>(null);

  const { data: orders = [] } = useQuery({
    queryKey: ['customer-online-orders', user?.id],
    queryFn: () => orderRepository.listOrders(user),
    enabled: Boolean(user),
  });

  const { data: sales = [] } = useQuery({
    queryKey: ['pos-sales'],
    queryFn: () => posRepository.listSales(),
    enabled: Boolean(user),
  });

  const { data: invoices = [] } = useQuery({
    queryKey: ['customer-invoices', user?.id],
    queryFn: () => customerRepository.getInvoices(user!),
    enabled: Boolean(user),
  });

  const { data: supportRequests = [] } = useQuery({
    queryKey: ['customer-support', user?.id],
    queryFn: () => customerRepository.getSupportRequests(user!),
    enabled: Boolean(user),
  });

  const cancelOrderMut = useMutation({
    mutationFn: ({ orderId, reason }: { orderId: string; reason: string }) =>
      orderRepository.requestCancellation(orderId, reason, user!),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['customer-online-orders', user?.id] });
      toast({ title: 'Cancellation request submitted', variant: 'success' });
    },
  });

  const returnOrderMut = useMutation({
    mutationFn: ({ orderId, reason }: { orderId: string; reason: string }) =>
      orderRepository.requestReturn(orderId, reason, 'restock', user!),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['customer-online-orders', user?.id] });
      toast({ title: 'Return request submitted', variant: 'success' });
    },
  });

  const form = useForm<SupportRequestInput>({
    resolver: zodResolver(supportRequestSchema),
    defaultValues: {
      subject: '',
      category: 'general',
      priority: 'normal',
      message: '',
    },
  });

  const createSupportMutation = useMutation({
    mutationFn: (values: SupportRequestInput) =>
      customerRepository.createSupportRequest(user!, values),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['customer-support', user?.id] });
      form.reset();
      setShowSupportForm(false);
      toast({ title: 'Support request submitted', variant: 'success' });
    },
  });

  return (
    <div className="space-y-8">
      {/* Online Orders */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Package className="h-4 w-4 text-secondary" />
            Online Orders ({orders.length})
          </CardTitle>
          <Button asChild size="sm" variant="secondary">
            <Link to="/products">Shop Hardware</Link>
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {orders.length === 0 ? (
            <p className="text-sm text-muted-foreground">No online orders placed yet.</p>
          ) : (
            orders.map((ord) => (
              <div key={ord.id} className="space-y-2.5 rounded-xl border border-border/80 bg-muted/15 p-4">
                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-secondary">
                      {ord.orderNumber}
                    </span>
                    <Badge variant="outline" className="capitalize">
                      {ord.status.replace(/_/g, ' ')}
                    </Badge>
                    <Badge
                      variant={ord.paymentStatus === 'paid' ? 'success' : 'warning'}
                      className="capitalize"
                    >
                      Payment: {ord.paymentStatus.replace(/_/g, ' ')}
                    </Badge>
                  </div>
                  <span className="font-display text-sm font-bold tabular-nums">
                    {formatCurrency(ord.totalAmount)}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {ord.items.map((i) => `${i.productName} (x${i.quantity})`).join(', ')}
                </p>
                <p className="text-xs text-muted-foreground">
                  Fulfillment: <span className="capitalize">{ord.fulfillmentType}</span> &bull;
                  Method: <span className="uppercase">{ord.paymentMethod.replace(/_/g, ' ')}</span>{' '}
                  &bull; Placed {formatDate(ord.createdAt)}
                </p>
                <div className="flex flex-wrap gap-2">
                  {['pending', 'confirmed'].includes(ord.status) && !ord.cancellationRequest && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        cancelOrderMut.mutate({
                          orderId: ord.id,
                          reason: 'Customer requested cancellation from portal',
                        })
                      }
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Request Cancellation
                    </Button>
                  )}
                  {ord.status === 'delivered' && !ord.returnRequest && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        returnOrderMut.mutate({
                          orderId: ord.id,
                          reason: 'Customer requested return from portal',
                        })
                      }
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Request Return
                    </Button>
                  )}
                  {ord.cancellationRequest && (
                    <Badge variant="warning">
                      Cancellation: {ord.cancellationRequest.status}
                    </Badge>
                  )}
                  {ord.returnRequest && (
                    <Badge variant="warning">Return: {ord.returnRequest.status}</Badge>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Invoices */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <FileText className="h-4 w-4 text-secondary" />
            Orders &amp; GST Invoices ({invoices.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {invoices.length === 0 ? (
            <p className="text-sm text-muted-foreground">No orders or invoices found.</p>
          ) : (
            invoices.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-col justify-between gap-2 rounded-xl border border-border/80 bg-muted/15 p-4 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-secondary">
                      {inv.invoiceNumber}
                    </span>
                    <Badge variant={inv.status === 'paid' ? 'success' : 'warning'}>
                      {inv.status}
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm font-medium">{inv.itemsSummary}</p>
                  <p className="text-xs text-muted-foreground">
                    Issued {formatDate(inv.issuedAt)} &bull; Sale {inv.saleNumber}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-left sm:text-right">
                    <p className="font-display text-base font-bold tabular-nums">
                      {formatCurrency(inv.totalAmount)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Paid: {formatCurrency(inv.paidAmount)}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const matched = sales.find(
                        (s) => s.invoiceNumber === inv.invoiceNumber || s.saleNumber === inv.saleNumber
                      );
                      setPreviewSale(
                        matched ?? {
                          id: inv.id,
                          saleNumber: inv.saleNumber,
                          invoiceNumber: inv.invoiceNumber,
                          customerId: inv.customerId,
                          billingName: user?.fullName || 'Customer',
                          billingPhone: user?.phone || undefined,
                          channel: 'online',
                          status: 'completed',
                          subtotal: Math.round((inv.totalAmount / 1.18) * 100) / 100,
                          discountAmount: 0,
                          taxAmount: Math.round((inv.totalAmount - inv.totalAmount / 1.18) * 100) / 100,
                          totalAmount: inv.totalAmount,
                          paidAmount: inv.paidAmount,
                          salesStaffName: 'SMARTTECH Billing',
                          items: [
                            {
                              id: `${inv.id}-1`,
                              productId: '',
                              sku: inv.saleNumber,
                              description: inv.itemsSummary,
                              quantity: 1,
                              unitPrice: Math.round((inv.totalAmount / 1.18) * 100) / 100,
                              discountAmount: 0,
                              taxRate: 18,
                              taxAmount: Math.round((inv.totalAmount - inv.totalAmount / 1.18) * 100) / 100,
                              lineTotal: inv.totalAmount,
                              serialNumbers: [],
                              returnedQuantity: 0,
                            },
                          ],
                          payments: [],
                          returns: [],
                          createdAt: inv.issuedAt,
                        }
                      );
                    }}
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Print GST
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Support Requests */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-lg">
            <LifeBuoy className="h-4 w-4 text-secondary" />
            Customer Support Requests ({supportRequests.length})
          </CardTitle>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setShowSupportForm((p) => !p)}
          >
            <Plus className="h-4 w-4" />
            New Request
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {showSupportForm && (
            <form
              onSubmit={form.handleSubmit((v) => createSupportMutation.mutate(v))}
              className="space-y-4 rounded-xl border border-border/80 bg-muted/25 p-4"
            >
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5 sm:col-span-1">
                  <Label>Category</Label>
                  <Controller
                    control={form.control}
                    name="category"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="general">General</SelectItem>
                          <SelectItem value="order">Order</SelectItem>
                          <SelectItem value="service">Service</SelectItem>
                          <SelectItem value="warranty">Warranty</SelectItem>
                          <SelectItem value="billing">Billing / GST</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="sup-sub">Subject</Label>
                  <Input
                    id="sup-sub"
                    {...form.register('subject')}
                    placeholder="e.g., Need warranty invoice copy"
                  />
                  {form.formState.errors.subject && (
                    <p className="text-xs text-destructive">
                      {form.formState.errors.subject.message}
                    </p>
                  )}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sup-msg">Message</Label>
                <Textarea id="sup-msg" {...form.register('message')} />
                {form.formState.errors.message && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.message.message}
                  </p>
                )}
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => setShowSupportForm(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="secondary">
                  Submit Support Request
                </Button>
              </div>
            </form>
          )}

          {supportRequests.length === 0 ? (
            <p className="text-sm text-muted-foreground">No support tickets submitted.</p>
          ) : (
            <div className="space-y-3">
              {supportRequests.map((req) => (
                <div key={req.id} className="space-y-2 rounded-xl border border-border/80 bg-muted/15 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-secondary">{req.ticketCode}</span>
                      <Badge variant="outline" className="capitalize">
                        {req.category}
                      </Badge>
                    </div>
                    <Badge variant={req.status === 'resolved' ? 'success' : 'secondary'}>
                      {req.status}
                    </Badge>
                  </div>
                  <p className="text-sm font-semibold">{req.subject}</p>
                  <p className="text-xs text-muted-foreground">{req.message}</p>
                  {req.staffReply && (
                    <div className="rounded-lg bg-muted/50 p-3 text-xs">
                      <span className="font-semibold text-foreground">Staff Reply: </span>
                      <span className="text-muted-foreground">{req.staffReply}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
      <InvoicePrintModal sale={previewSale} onClose={() => setPreviewSale(null)} />
    </div>
  );
}
