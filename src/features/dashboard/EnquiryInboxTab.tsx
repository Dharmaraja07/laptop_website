import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Mail,
  MessageSquare,
  ShoppingBag,
  UserCheck,
} from 'lucide-react';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/hooks/useToast';
import { customerRepository } from '@/repositories/customerRepository';
import { enquiryRepository } from '@/repositories/enquiryRepository';
import { orderRepository } from '@/repositories/orderRepository';
import { publicRepository } from '@/repositories/publicRepository';
import { staffRepository } from '@/repositories/staffRepository';
import type { CustomerSupportRequest } from '@/types/auth';
import type {
  ContactMessageRecord,
  ContactMessageStatus,
  EnquiryStatus,
  ProductEnquiryRecord,
} from '@/types/erp';
import { formatCurrency, formatDateTime } from '@/utils/format';

const ENQUIRY_STATUSES: EnquiryStatus[] = [
  'new',
  'assigned',
  'contacted',
  'quotation_prepared',
  'quotation_sent',
  'negotiation',
  'converted',
  'lost',
];

const CONTACT_STATUSES: ContactMessageStatus[] = [
  'new',
  'read',
  'replied',
  'resolved',
  'archived',
];

export function EnquiryInboxTab() {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedEnquiry, setSelectedEnquiry] = useState<ProductEnquiryRecord | null>(null);
  const [quoteAmount, setQuoteAmount] = useState('');
  const [quoteNotes, setQuoteNotes] = useState('');
  const [internalNotes, setInternalNotes] = useState('');

  const [selectedMsg, setSelectedMsg] = useState<ContactMessageRecord | null>(null);
  const [replyNote, setReplyNote] = useState('');
  const [enquiryQuantities, setEnquiryQuantities] = useState<Record<string, number>>({});
  const [supportDrafts, setSupportDrafts] = useState<
    Record<string, { status: CustomerSupportRequest['status']; reply: string }>
  >({});

  const { data: enquiries = [] } = useQuery({
    queryKey: ['erp-enquiries'],
    queryFn: () => enquiryRepository.listEnquiries(),
  });

  const { data: messages = [] } = useQuery({
    queryKey: ['erp-contact-messages'],
    queryFn: () => enquiryRepository.listContactMessages(),
  });

  const { data: supportRequests = [] } = useQuery({
    queryKey: ['erp-support-requests'],
    queryFn: () => customerRepository.listAllSupportRequests(),
  });

  const { data: staffUsers = [] } = useQuery({
    queryKey: ['admin-staff-users'],
    queryFn: () => staffRepository.listUsers(),
  });

  const { data: products = [] } = useQuery({
    queryKey: ['products'],
    queryFn: () => publicRepository.getProducts(),
  });

  const salesStaff = useMemo(
    () =>
      staffUsers.filter((u) =>
        ['super_admin', 'admin', 'manager', 'sales_staff'].includes(u.role)
      ),
    [staffUsers]
  );

  const updateEnqMut = useMutation({
    mutationFn: ({
      id,
      patch,
    }: {
      id: string;
      patch: Parameters<typeof enquiryRepository.updateEnquiry>[1];
    }) => enquiryRepository.updateEnquiry(id, patch, user!),
    onSuccess: (updated) => {
      void qc.invalidateQueries({ queryKey: ['erp-enquiries'] });
      if (selectedEnquiry?.id === updated.id) setSelectedEnquiry(updated);
      toast({ title: `Enquiry ${updated.referenceId} updated`, variant: 'success' });
    },
    onError: (e) => toast({ title: e instanceof Error ? e.message : 'Update failed', variant: 'error' }),
  });

  const convertToOrderMut = useMutation({
    mutationFn: async (enq: ProductEnquiryRecord) => {
      const matchedProduct =
        products.find((p) => p.id === enq.productId) ||
        products.find((p) => p.name.en.toLowerCase().includes(enq.productName.toLowerCase())) ||
        products[0];
      if (!matchedProduct) throw new Error('No catalogue product available to convert enquiry');
      const qty = Math.max(1, enquiryQuantities[enq.id] || 1);

      const order = await orderRepository.placeOrder(
        {
          items: [
            {
              productId: matchedProduct.id,
              sku: matchedProduct.sku,
              slug: matchedProduct.slug,
              productName: matchedProduct.name.en,
              unitPrice: enq.quotationAmount || matchedProduct.basePrice,
              taxRate: matchedProduct.taxRate,
              quantity: qty,
              maxStock: matchedProduct.stockQuantity,
            },
          ],
          fulfillmentType: 'pickup',
          paymentMethod: 'in_store',
          customerName: enq.customerName,
          customerPhone: enq.phone,
          customerEmail: enq.email,
          notes: `Converted from Enquiry ${enq.referenceId}`,
          idempotencyKey: `enq-conv-${enq.id}`,
        },
        user
      );

      await enquiryRepository.updateEnquiry(
        enq.id,
        {
          status: 'converted',
          convertedOrderId: order.id,
          activityNote: `Converted to Order ${order.orderNumber}`,
        },
        user!
      );
      return order;
    },
    onSuccess: (order) => {
      void qc.invalidateQueries({ queryKey: ['erp-enquiries'] });
      void qc.invalidateQueries({ queryKey: ['erp-orders'] });
      toast({
        title: `Converted enquiry to Order ${order.orderNumber}`,
        variant: 'success',
      });
      setSelectedEnquiry(null);
    },
    onError: (e) =>
      toast({ title: e instanceof Error ? e.message : 'Conversion failed', variant: 'error' }),
  });

  const updateMsgMut = useMutation({
    mutationFn: ({
      id,
      patch,
    }: {
      id: string;
      patch: Parameters<typeof enquiryRepository.updateContactMessage>[1];
    }) => enquiryRepository.updateContactMessage(id, patch),
    onSuccess: (updated) => {
      void qc.invalidateQueries({ queryKey: ['erp-contact-messages'] });
      if (selectedMsg?.id === updated.id) setSelectedMsg(updated);
      toast({ title: `Message ${updated.referenceId} updated`, variant: 'success' });
    },
  });

  const replySupportMut = useMutation({
    mutationFn: ({
      id,
      status,
      staffReply,
    }: {
      id: string;
      status: CustomerSupportRequest['status'];
      staffReply: string;
    }) => customerRepository.replySupportRequest(id, status, staffReply, user!),
    onSuccess: (updated) => {
      void qc.invalidateQueries({ queryKey: ['erp-support-requests'] });
      void qc.invalidateQueries({ queryKey: ['customer-support'] });
      toast({ title: `Support ticket ${updated.ticketCode} updated`, variant: 'success' });
    },
    onError: (e) => toast({ title: e instanceof Error ? e.message : 'Failed to reply', variant: 'error' }),
  });

  const filteredEnquiries = useMemo(() => {
    return enquiries.filter((e) => {
      if (statusFilter !== 'all' && e.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (!`${e.referenceId} ${e.customerName} ${e.phone} ${e.productName}`.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [enquiries, statusFilter, search]);

  const stats = useMemo(() => {
    const newCount = enquiries.filter((e) => e.status === 'new').length;
    const quotedCount = enquiries.filter((e) =>
      ['quotation_prepared', 'quotation_sent', 'negotiation'].includes(e.status)
    ).length;
    const convertedCount = enquiries.filter((e) => e.status === 'converted').length;
    const unreadMsgs = messages.filter((m) => m.status === 'new').length;
    return { newCount, quotedCount, convertedCount, unreadMsgs };
  }, [enquiries, messages]);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">New Product Enquiries</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{stats.newCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Quoted / Negotiating</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-secondary">
              {stats.quotedCount}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Converted Leads</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-success">
              {stats.convertedCount}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Unread Contact Messages</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-warning">
              {stats.unreadMsgs}
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="enquiries">
        <TabsList>
          <TabsTrigger value="enquiries">Product Enquiries ({enquiries.length})</TabsTrigger>
          <TabsTrigger value="messages">Contact Inbox ({messages.length})</TabsTrigger>
          <TabsTrigger value="support">Support Tickets ({supportRequests.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="enquiries" className="mt-4 space-y-4">
          <div className="flex flex-wrap gap-3">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ref #, customer, phone, product..."
              className="max-w-xs"
            />
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                {ENQUIRY_STATUSES.map((st) => (
                  <SelectItem key={st} value={st} className="capitalize">
                    {st.replace(/_/g, ' ')}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-3">
            {filteredEnquiries.map((enq) => (
              <Card key={enq.id}>
                <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-secondary">
                        {enq.referenceId}
                      </span>
                      <Badge variant="outline" className="capitalize">
                        {enq.status.replace(/_/g, ' ')}
                      </Badge>
                      {enq.assignedToName && (
                        <Badge variant="secondary">Assigned: {enq.assignedToName}</Badge>
                      )}
                      {enq.quotationAmount && (
                        <Badge variant="success">
                          Quote: {formatCurrency(enq.quotationAmount)}
                        </Badge>
                      )}
                    </div>
                    <p className="font-semibold text-foreground">
                      {enq.customerName} &bull; {enq.phone}
                    </p>
                    <p className="text-xs font-medium text-secondary">{enq.productName}</p>
                    <p className="text-xs text-muted-foreground">{enq.message}</p>
                    <p className="text-[11px] text-muted-foreground">
                      Received {formatDateTime(enq.createdAt)}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSelectedEnquiry(enq);
                        setQuoteAmount(enq.quotationAmount ? String(enq.quotationAmount) : '');
                        setQuoteNotes(enq.quotationNotes || '');
                        setInternalNotes(enq.internalNotes || '');
                      }}
                    >
                      <MessageSquare className="h-4 w-4" />
                      Manage Lead
                    </Button>
                    {enq.status !== 'converted' && (
                      <div className="flex items-center gap-1.5">
                        <Input
                          type="number"
                          min={1}
                          value={enquiryQuantities[enq.id] ?? 1}
                          onChange={(e) =>
                            setEnquiryQuantities((prev) => ({
                              ...prev,
                              [enq.id]: Math.max(1, Number(e.target.value) || 1),
                            }))
                          }
                          aria-label={`Quantity for ${enq.referenceId}`}
                          className="h-8 w-16 text-xs"
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          disabled={convertToOrderMut.isPending}
                          onClick={() => convertToOrderMut.mutate(enq)}
                        >
                          <ShoppingBag className="h-4 w-4" />
                          Convert to Order
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="messages" className="mt-4 space-y-3">
          {messages.map((msg) => (
            <Card key={msg.id}>
              <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-secondary">
                      {msg.referenceId}
                    </span>
                    <Badge
                      variant={
                        msg.status === 'resolved'
                          ? 'success'
                          : msg.status === 'new'
                            ? 'warning'
                            : 'outline'
                      }
                      className="capitalize"
                    >
                      {msg.status}
                    </Badge>
                    {msg.assignedToName && (
                      <Badge variant="secondary">Assigned: {msg.assignedToName}</Badge>
                    )}
                  </div>
                  <p className="font-semibold text-foreground">{msg.subject}</p>
                  <p className="text-xs text-muted-foreground">
                    {msg.name} &bull; {msg.phone} {msg.email ? `• ${msg.email}` : ''}
                  </p>
                  <p className="text-xs text-foreground/90">{msg.message}</p>
                  {msg.replyNote && (
                    <p className="rounded-lg bg-muted/40 p-2 text-xs text-muted-foreground">
                      Reply Note: {msg.replyNote}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap gap-2">
                  {msg.status === 'new' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => updateMsgMut.mutate({ id: msg.id, patch: { status: 'read' } })}
                    >
                      Mark Read
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setSelectedMsg(msg);
                      setReplyNote(msg.replyNote || '');
                    }}
                  >
                    <Mail className="h-4 w-4" />
                    Reply / Assign
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="support" className="mt-4 space-y-3">
          {supportRequests.length === 0 && (
            <Card>
              <CardContent className="p-6 text-center text-sm text-muted-foreground">
                No customer support tickets submitted yet.
              </CardContent>
            </Card>
          )}
          {supportRequests.map((req) => {
            const draft = supportDrafts[req.id] ?? {
              status: req.status,
              reply: req.staffReply || '',
            };
            return (
              <Card key={req.id}>
                <CardContent className="space-y-3 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-secondary">
                        {req.ticketCode}
                      </span>
                      <Badge variant="outline" className="capitalize">
                        {req.category}
                      </Badge>
                      <Badge
                        variant={
                          req.status === 'resolved' || req.status === 'closed'
                            ? 'success'
                            : 'secondary'
                        }
                        className="capitalize"
                      >
                        {req.status.replace(/_/g, ' ')}
                      </Badge>
                    </div>
                    <span className="text-[11px] text-muted-foreground">
                      {req.customerName || 'Customer'} &bull; {formatDateTime(req.createdAt)}
                    </span>
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">{req.subject}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{req.message}</p>
                  </div>
                  <div className="grid gap-2 border-t border-border pt-3 sm:grid-cols-12 sm:items-end">
                    <div className="space-y-1 sm:col-span-3">
                      <Label className="text-xs">Ticket Status</Label>
                      <Select
                        value={draft.status}
                        onValueChange={(v) =>
                          setSupportDrafts((prev) => ({
                            ...prev,
                            [req.id]: {
                              ...draft,
                              status: v as CustomerSupportRequest['status'],
                            },
                          }))
                        }
                      >
                        <SelectTrigger className="h-9 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="open">Open</SelectItem>
                          <SelectItem value="in_progress">In Progress</SelectItem>
                          <SelectItem value="resolved">Resolved</SelectItem>
                          <SelectItem value="closed">Closed</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1 sm:col-span-7">
                      <Label className="text-xs">Staff Response</Label>
                      <Input
                        value={draft.reply}
                        onChange={(e) =>
                          setSupportDrafts((prev) => ({
                            ...prev,
                            [req.id]: { ...draft, reply: e.target.value },
                          }))
                        }
                        placeholder="Write support resolution visible in customer portal..."
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        className="w-full"
                        disabled={!draft.reply.trim() || replySupportMut.isPending}
                        onClick={() =>
                          replySupportMut.mutate({
                            id: req.id,
                            status: draft.status,
                            staffReply: draft.reply.trim(),
                          })
                        }
                      >
                        Send Reply
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </TabsContent>
      </Tabs>

      {/* Enquiry Management Dialog */}
      <Dialog open={Boolean(selectedEnquiry)} onOpenChange={(o) => !o && setSelectedEnquiry(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Lead Workspace — {selectedEnquiry?.referenceId}
            </DialogTitle>
            <DialogDescription>
              Assign sales staff, prepare quotation, record internal notes, or update lead status.
            </DialogDescription>
          </DialogHeader>

          {selectedEnquiry && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Lead Status</Label>
                  <Select
                    value={selectedEnquiry.status}
                    onValueChange={(v) =>
                      updateEnqMut.mutate({
                        id: selectedEnquiry.id,
                        patch: { status: v as EnquiryStatus },
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ENQUIRY_STATUSES.map((st) => (
                        <SelectItem key={st} value={st} className="capitalize">
                          {st.replace(/_/g, ' ')}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Assign Sales Employee</Label>
                  <Select
                    value={selectedEnquiry.assignedToId || 'unassigned'}
                    onValueChange={(v) => {
                      if (v === 'unassigned') return;
                      const staff = salesStaff.find((s) => s.id === v);
                      updateEnqMut.mutate({
                        id: selectedEnquiry.id,
                        patch: {
                          assignedToId: v,
                          assignedToName: staff?.fullName,
                          status: selectedEnquiry.status === 'new' ? 'assigned' : selectedEnquiry.status,
                          activityNote: `Assigned to ${staff?.fullName || 'sales staff'}`,
                        },
                      });
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select employee" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unassigned">Unassigned</SelectItem>
                      {salesStaff.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.fullName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="enq-quote-amt">Quotation Amount (₹)</Label>
                  <Input
                    id="enq-quote-amt"
                    type="number"
                    value={quoteAmount}
                    onChange={(e) => setQuoteAmount(e.target.value)}
                    placeholder="e.g., 145000"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="enq-quote-notes">Quotation Summary</Label>
                  <Input
                    id="enq-quote-notes"
                    value={quoteNotes}
                    onChange={(e) => setQuoteNotes(e.target.value)}
                    placeholder="GST 18% included, 3-yr warranty..."
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="enq-int-notes">Internal Notes</Label>
                <Textarea
                  id="enq-int-notes"
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                  placeholder="Customer preferred follow-up time, discount margin..."
                />
              </div>

              <div className="flex flex-wrap justify-between gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    updateEnqMut.mutate({
                      id: selectedEnquiry.id,
                      patch: {
                        quotationAmount: quoteAmount ? Number(quoteAmount) : undefined,
                        quotationNotes: quoteNotes,
                        internalNotes,
                        status: quoteAmount ? 'quotation_prepared' : selectedEnquiry.status,
                        activityNote: quoteAmount
                          ? `Quotation prepared for ₹${quoteAmount}`
                          : 'Updated internal notes',
                      },
                    })
                  }
                >
                  <UserCheck className="h-4 w-4" />
                  Save Quote &amp; Notes
                </Button>

                {selectedEnquiry.status !== 'converted' && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => convertToOrderMut.mutate(selectedEnquiry)}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Convert to Order
                  </Button>
                )}
              </div>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">Communication &amp; Activity History</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  {selectedEnquiry.activities.map((act) => (
                    <div key={act.id} className="border-b border-border pb-2 last:border-0">
                      <p className="font-medium">
                        {act.actorName} <span className="text-muted-foreground">({act.activityType})</span>
                      </p>
                      <p className="text-muted-foreground">{act.note}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {formatDateTime(act.createdAt)}
                      </p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Contact Message Dialog */}
      <Dialog open={Boolean(selectedMsg)} onOpenChange={(o) => !o && setSelectedMsg(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Contact Message — {selectedMsg?.referenceId}</DialogTitle>
            <DialogDescription>{selectedMsg?.subject}</DialogDescription>
          </DialogHeader>
          {selectedMsg && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Status</Label>
                  <Select
                    value={selectedMsg.status}
                    onValueChange={(v) =>
                      updateMsgMut.mutate({
                        id: selectedMsg.id,
                        patch: { status: v as ContactMessageStatus },
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CONTACT_STATUSES.map((s) => (
                        <SelectItem key={s} value={s} className="capitalize">
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Assign Employee</Label>
                  <Select
                    value={selectedMsg.assignedToId || 'unassigned'}
                    onValueChange={(v) => {
                      if (v === 'unassigned') return;
                      const staff = salesStaff.find((s) => s.id === v);
                      updateMsgMut.mutate({
                        id: selectedMsg.id,
                        patch: { assignedToId: v, assignedToName: staff?.fullName },
                      });
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unassigned">Unassigned</SelectItem>
                      {salesStaff.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.fullName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="msg-reply">Reply Tracking Note</Label>
                <Textarea
                  id="msg-reply"
                  value={replyNote}
                  onChange={(e) => setReplyNote(e.target.value)}
                  placeholder="Logged phone/email response summary..."
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    updateMsgMut.mutate({
                      id: selectedMsg.id,
                      patch: { status: 'archived', replyNote },
                    })
                  }
                >
                  Archive
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    updateMsgMut.mutate({
                      id: selectedMsg.id,
                      patch: { status: 'resolved', replyNote },
                    });
                    setSelectedMsg(null);
                  }}
                >
                  Save &amp; Mark Resolved
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
