import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  PackagePlus,
  Plus,
  Printer,
  Receipt,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { Link, useParams } from 'react-router-dom';
import { AiProviderBadge } from '@/components/shared/AiProviderBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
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
import { InvoicePrintModal } from '@/features/pos/InvoicePrintModal';
import { useToast } from '@/hooks/useToast';
import { ServiceAttachmentsSection } from '@/features/repairs/ServiceAttachmentsSection';
import { posRepository } from '@/repositories/posRepository';
import { serviceCenterRepository } from '@/repositories/serviceCenterRepository';
import {
  serviceDiagnosisSchema,
  serviceEstimateFormSchema,
  servicePartUsageSchema,
  serviceWarrantySchema,
  warrantyClaimSchema,
  type ServiceDiagnosisInput,
  type ServiceEstimateFormInput,
  type ServicePartUsageInput,
  type ServiceWarrantyInput,
  type WarrantyClaimInput,
} from '@/schemas/service';
import { calculateEstimateTotals } from '@/services/servicePricing';
import { suggestDiagnosisWithAi, type TechnicianCopilotResult } from '@/services/aiService';
import type { SaleRecord } from '@/types/pos';
import type { TicketPriority, WarrantyClaim } from '@/types/service';
import { formatCurrency, formatDateTime } from '@/utils/format';

export function ServiceTicketWorkspacePage() {
  const { ticketNumber } = useParams();
  const { user, can } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [nextStatus, setNextStatus] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [customerVisible, setCustomerVisible] = useState(true);
  const [ticketPriority, setTicketPriority] = useState<TicketPriority>('normal');
  const [deliveryDate, setDeliveryDate] = useState('');
  const [serviceInvoiceSale, setServiceInvoiceSale] = useState<SaleRecord | null>(null);
  const [copilotLoading, setCopilotLoading] = useState(false);
  const [copilotResult, setCopilotResult] = useState<TechnicianCopilotResult | null>(null);
  const [claimUpdates, setClaimUpdates] = useState<
    Record<string, { status: WarrantyClaim['status']; resolutionNotes: string }>
  >({});

  const { data: ticket, isLoading } = useQuery({
    queryKey: ['service-ticket', ticketNumber],
    queryFn: () =>
      ticketNumber ? serviceCenterRepository.getTicketByNumber(ticketNumber) : Promise.resolve(null),
    enabled: Boolean(ticketNumber),
  });

  const { data: statuses = [] } = useQuery({
    queryKey: ['service-statuses'],
    queryFn: () => serviceCenterRepository.getStatuses(),
  });

  const { data: technicians = [] } = useQuery({
    queryKey: ['service-technicians'],
    queryFn: () => serviceCenterRepository.getTechnicians(),
  });

  const { data: spareParts = [] } = useQuery({
    queryKey: ['spare-parts-catalog'],
    queryFn: () => serviceCenterRepository.getSparePartsCatalog(),
  });

  useEffect(() => {
    if (ticket) {
      setNextStatus(ticket.statusCode);
      setTicketPriority(ticket.priority);
      setDeliveryDate(ticket.expectedDeliveryDate || '');
    }
  }, [ticket]);

  const invalidateTicket = () => {
    void queryClient.invalidateQueries({ queryKey: ['service-ticket', ticketNumber] });
    void queryClient.invalidateQueries({ queryKey: ['service-center-tickets'] });
    void queryClient.invalidateQueries({ queryKey: ['service-technicians'] });
    void queryClient.invalidateQueries({ queryKey: ['spare-parts-catalog'] });
  };

  // Diagnosis Form
  const diagForm = useForm<ServiceDiagnosisInput>({
    resolver: zodResolver(serviceDiagnosisSchema),
    defaultValues: {
      findings: '',
      internalNotes: '',
      recommendedAction: '',
      repairImagesText: '',
    },
  });

  useEffect(() => {
    if (ticket?.diagnosis) {
      diagForm.reset({
        findings: ticket.diagnosis.findings,
        internalNotes: ticket.diagnosis.internalNotes || '',
        recommendedAction: ticket.diagnosis.recommendedAction || '',
        repairImagesText: ticket.diagnosis.repairImages.join(', '),
      });
    }
  }, [ticket, diagForm]);

  // Estimate Form
  const estForm = useForm<ServiceEstimateFormInput>({
    resolver: zodResolver(serviceEstimateFormSchema),
    defaultValues: {
      items: [
        { itemType: 'part', description: 'Replacement component', quantity: 1, unitPrice: 0, taxRate: 18 },
        { itemType: 'labor', description: 'Diagnostic & repair labor', quantity: 1, unitPrice: 800, taxRate: 18 },
      ],
      discountAmount: 0,
      notes: '',
    },
  });

  const { fields, append, remove } = useFieldArray({ control: estForm.control, name: 'items' });
  const watchedItems = estForm.watch('items');
  const watchedDiscount = estForm.watch('discountAmount');
  const liveTotals = calculateEstimateTotals(watchedItems || [], Number(watchedDiscount || 0));

  // Parts Form
  const partForm = useForm<ServicePartUsageInput>({
    resolver: zodResolver(servicePartUsageSchema),
    defaultValues: { productId: '', quantity: 1 },
  });

  // Warranty Form
  const warrantyForm = useForm<ServiceWarrantyInput>({
    resolver: zodResolver(serviceWarrantySchema),
    defaultValues: {
      warrantyDays: 90,
      terms:
        'Covers replaced components and repair labor against workmanship defects from delivery date.',
    },
  });

  const claimForm = useForm<WarrantyClaimInput>({
    resolver: zodResolver(warrantyClaimSchema),
    defaultValues: { reportedIssue: '', resolutionNotes: '' },
  });

  // Mutations
  const assignTechMutation = useMutation({
    mutationFn: (techId: string) =>
      serviceCenterRepository.assignTechnician(ticket!.id, techId, user!),
    onSuccess: (updated) => {
      invalidateTicket();
      toast({ title: `Assigned to ${updated.assignedTechnicianName}`, variant: 'success' });
    },
  });

  const statusMutation = useMutation({
    mutationFn: () =>
      serviceCenterRepository.transitionStatus(
        ticket!.id,
        nextStatus,
        statusNote,
        customerVisible,
        user!
      ),
    onSuccess: () => {
      invalidateTicket();
      setStatusNote('');
      toast({ title: 'Service workflow status updated', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: err instanceof Error ? err.message : 'Transition blocked', variant: 'error' });
    },
  });

  const diagnosisMutation = useMutation({
    mutationFn: (values: ServiceDiagnosisInput) =>
      serviceCenterRepository.saveDiagnosis(ticket!.id, values, user!),
    onSuccess: () => {
      invalidateTicket();
      toast({ title: 'Diagnosis saved', variant: 'success' });
    },
  });

  const estimateMutation = useMutation({
    mutationFn: (values: ServiceEstimateFormInput) =>
      serviceCenterRepository.prepareEstimate(ticket!.id, values, user!),
    onSuccess: (updated) => {
      invalidateTicket();
      toast({
        title: `Estimate ${updated.estimate?.estimateNumber} sent for customer approval`,
        variant: 'success',
      });
    },
  });

  const approveOnBehalfMutation = useMutation({
    mutationFn: (decision: 'approved' | 'rejected') =>
      serviceCenterRepository.respondToEstimate(ticket!.id, decision, user!),
    onSuccess: (updated) => {
      invalidateTicket();
      toast({
        title: `Estimate marked as ${updated.estimate?.approvalStatus}`,
        variant: 'success',
      });
    },
  });

  const partMutation = useMutation({
    mutationFn: (values: ServicePartUsageInput) =>
      serviceCenterRepository.addPartUsage(ticket!.id, values.productId, values.quantity, user!),
    onSuccess: () => {
      invalidateTicket();
      partForm.reset({ productId: '', quantity: 1 });
      toast({ title: 'Spare part deducted from inventory & logged', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: err instanceof Error ? err.message : 'Part error', variant: 'error' });
    },
  });

  const warrantyMutation = useMutation({
    mutationFn: (values: ServiceWarrantyInput) =>
      serviceCenterRepository.issueWarranty(ticket!.id, values, user!),
    onSuccess: (updated) => {
      invalidateTicket();
      toast({
        title: `Warranty ${updated.warranty?.warrantyNumber} issued`,
        variant: 'success',
      });
    },
  });

  const claimMutation = useMutation({
    mutationFn: (values: WarrantyClaimInput) =>
      serviceCenterRepository.addWarrantyClaim(ticket!.id, values, user!),
    onSuccess: () => {
      invalidateTicket();
      claimForm.reset();
      toast({ title: 'Warranty claim recorded', variant: 'success' });
    },
  });

  const updateMetaMutation = useMutation({
    mutationFn: () =>
      serviceCenterRepository.updateTicketMetadata(
        ticket!.id,
        { priority: ticketPriority, expectedDeliveryDate: deliveryDate },
        user!
      ),
    onSuccess: () => {
      invalidateTicket();
      toast({ title: 'Ticket priority & delivery date updated', variant: 'success' });
    },
    onError: (err) => toast({ title: err instanceof Error ? err.message : 'Update failed', variant: 'error' }),
  });

  const updateClaimMutation = useMutation({
    mutationFn: ({
      claimId,
      status,
      resolutionNotes,
    }: {
      claimId: string;
      status: WarrantyClaim['status'];
      resolutionNotes: string;
    }) => serviceCenterRepository.updateWarrantyClaim(ticket!.id, claimId, { status, resolutionNotes }, user!),
    onSuccess: () => {
      invalidateTicket();
      toast({ title: 'Warranty claim updated', variant: 'success' });
    },
  });

  const generateServiceInvoiceMutation = useMutation({
    mutationFn: async () => {
      if (!ticket || !user) throw new Error('Ticket missing');
      const items = ticket.estimate?.items?.length
        ? ticket.estimate.items.map((it) => ({
            productId: '',
            sku: `SRV-${it.itemType.toUpperCase()}`,
            productName: it.description,
            unitPrice: it.unitPrice,
            taxRate: it.taxRate,
            quantity: it.quantity,
            discountAmount: 0,
            isSerialized: false,
            selectedSerials: [],
            maxStock: 99,
          }))
        : ticket.partsUsed.length > 0
          ? ticket.partsUsed.map((pt) => ({
              productId: '',
              sku: pt.sku || 'SRV-PART',
              productName: pt.productName,
              unitPrice: pt.unitPrice,
              taxRate: 18,
              quantity: pt.quantity,
              discountAmount: 0,
              isSerialized: false,
              selectedSerials: [],
              maxStock: 99,
            }))
          : [
              {
                productId: '',
                sku: 'SRV-LAB',
                productName: `Service & Diagnostics (${ticket.device.brand} ${ticket.device.model})`,
                unitPrice: 800,
                taxRate: 18,
                quantity: 1,
                discountAmount: 0,
                isSerialized: false,
                selectedSerials: [],
                maxStock: 99,
              },
            ];

      const grossSub = items.reduce((s, i) => s + i.unitPrice * i.quantity * (1 + i.taxRate / 100), 0);
      const disc = ticket.estimate?.discountAmount ?? 0;
      const total = Math.max(0, Math.round((grossSub - disc) * 100) / 100);

      return posRepository.completeSale(
        {
          customerId: ticket.customerId,
          serviceRequestId: ticket.id,
          channel: 'service_billing',
          billingName: ticket.customerName,
          billingPhone: ticket.customerPhone,
          items,
          payments: [{ method: 'cash', amount: total || 1 }],
          cartDiscount: disc,
          notes: `Service Ticket ${ticket.ticketNumber}`,
          idempotencyKey: `srv-bill-${ticket.id}-${ticket.estimate?.id || 'base'}`,
        },
        user
      );
    },
    onSuccess: (sale) => {
      void queryClient.invalidateQueries({ queryKey: ['pos-sales'] });
      setServiceInvoiceSale(sale);
      toast({ title: `Service GST Invoice ${sale.invoiceNumber} ready`, variant: 'success' });
    },
    onError: (err) => toast({ title: err instanceof Error ? err.message : 'Billing failed', variant: 'error' }),
  });

  if (isLoading) {
    return <div className="container py-10 text-sm text-muted-foreground">Loading job sheet...</div>;
  }

  if (!ticket) {
    return (
      <div className="container py-12 text-center space-y-3">
        <p className="text-lg font-semibold">Service ticket not found</p>
        <Button asChild variant="outline">
          <Link to={user?.role === 'technician' ? '/technician' : '/admin/services'}>
            Back to Service Queue
          </Link>
        </Button>
      </div>
    );
  }

  const currentStatusObj = statuses.find((s) => s.code === ticket.statusCode);

  return (
    <div className="container space-y-7 py-10 sm:py-12">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          to={user?.role === 'technician' ? '/technician' : '/admin/services'}
          className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-card px-3.5 py-1.5 text-xs font-medium text-muted-foreground shadow-subtle transition-colors hover:border-secondary/40 hover:text-secondary"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Service Queue
        </Link>
        <div className="flex flex-wrap gap-2">
          {can('pos.operate') && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={generateServiceInvoiceMutation.isPending}
              onClick={() => generateServiceInvoiceMutation.mutate()}
            >
              <Receipt className="h-4 w-4" />
              Bill &amp; Print GST Invoice
            </Button>
          )}
          <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print Job Sheet / Certificate
          </Button>
        </div>
      </div>

      {/* Ticket Header Card */}
      <Card>
        <CardContent className="grid gap-6 p-6 lg:grid-cols-12">
          <div className="space-y-2 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-base font-bold text-secondary">
                {ticket.ticketNumber}
              </span>
              <Badge variant="outline" className="font-mono text-xs">
                Token: {ticket.trackingToken}
              </Badge>
              <Badge variant="secondary">{currentStatusObj?.label.en || ticket.statusCode}</Badge>
            </div>
            <h1 className="text-xl font-bold sm:text-2xl">
              {ticket.device.brand} {ticket.device.model}
            </h1>
            <p className="text-sm text-muted-foreground">{ticket.reportedIssue}</p>
            <div className="grid gap-2 pt-2 text-xs text-muted-foreground sm:grid-cols-2">
              <p>
                <span className="font-semibold text-foreground">Customer:</span>{' '}
                {ticket.customerName} ({ticket.customerPhone})
              </p>
              <p>
                <span className="font-semibold text-foreground">Serial No:</span>{' '}
                {ticket.device.serialNumber || 'Not provided'}
              </p>
              <p>
                <span className="font-semibold text-foreground">Accessories:</span>{' '}
                {ticket.device.accessoriesReceived || 'None'}
              </p>
              <p>
                <span className="font-semibold text-foreground">Condition:</span>{' '}
                {ticket.device.physicalCondition || 'Standard'}
              </p>
            </div>
          </div>

          {/* Workflow Controls & Tech Assignment */}
          <div className="no-print space-y-4 rounded-xl border border-border bg-muted/30 p-4 lg:col-span-5">
            {can('service.assign') && (
              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5 text-xs">
                  <UserCheck className="h-3.5 w-3.5 text-secondary" />
                  Assign Technician
                </Label>
                <Select
                  value={ticket.assignedTechnicianId || 'unassigned'}
                  onValueChange={(v) => {
                    if (v !== 'unassigned') assignTechMutation.mutate(v);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select technician" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unassigned" disabled>
                      Select technician...
                    </SelectItem>
                    {technicians.map((tech) => (
                      <SelectItem key={tech.id} value={tech.id}>
                        {tech.fullName} ({tech.activeTicketsCount ?? 0} active)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-2 border-t border-border pt-3">
              <Label className="text-xs">Update Workflow Status</Label>
              <Select value={nextStatus} onValueChange={setNextStatus}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {statuses.map((st) => (
                    <SelectItem key={st.code} value={st.code}>
                      {st.sortOrder}. {st.label.en}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                placeholder="Transition note..."
              />
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs">
                  <Checkbox
                    checked={customerVisible}
                    onCheckedChange={(c) => setCustomerVisible(Boolean(c))}
                  />
                  Visible to customer
                </label>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={statusMutation.isPending}
                  onClick={() => statusMutation.mutate()}
                >
                  Update Status
                </Button>
              </div>
            </div>

            <div className="grid gap-2 border-t border-border pt-3 sm:grid-cols-12 sm:items-end">
              <div className="space-y-1 sm:col-span-4">
                <Label className="text-xs">Priority</Label>
                <Select
                  value={ticketPriority}
                  onValueChange={(v) => setTicketPriority(v as TicketPriority)}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="normal">Normal</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="urgent">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1 sm:col-span-5">
                <Label htmlFor="srv-due" className="text-xs">Due Date</Label>
                <Input
                  id="srv-due"
                  type="date"
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>
              <div className="sm:col-span-3">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 w-full text-xs"
                  onClick={() => updateMetaMutation.mutate()}
                >
                  Save
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Main Workspace Tabs + History */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <Tabs defaultValue="diagnosis">
            <TabsList className="grid w-full grid-cols-2 sm:grid-cols-5 h-auto gap-1">
              <TabsTrigger value="diagnosis">Diagnosis</TabsTrigger>
              <TabsTrigger value="parts">Parts ({ticket.partsUsed.length})</TabsTrigger>
              <TabsTrigger value="estimate">Estimate</TabsTrigger>
              <TabsTrigger value="warranty">Warranty</TabsTrigger>
              <TabsTrigger value="attachments">Photos &amp; Files</TabsTrigger>
            </TabsList>

            {/* Tab 1: Diagnosis */}
            <TabsContent value="diagnosis" className="space-y-4">
              <Card>
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Wrench className="h-4 w-4 text-secondary" />
                    Technical Diagnosis &amp; Repair Notes
                  </CardTitle>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={copilotLoading}
                    onClick={async () => {
                      setCopilotLoading(true);
                      try {
                        const res = await suggestDiagnosisWithAi({
                          device: {
                            category: ticket.device.category,
                            brand: ticket.device.brand,
                            model: ticket.device.model,
                          },
                          reportedIssue: ticket.reportedIssue,
                          spareParts: spareParts.map((p) => ({ name: p.name, sku: p.sku })),
                          locale: 'en',
                        });
                        setCopilotResult(res);
                        if (!diagForm.getValues('findings')?.trim()) {
                          diagForm.setValue('findings', res.findings);
                        }
                        if (!diagForm.getValues('recommendedAction')?.trim()) {
                          diagForm.setValue('recommendedAction', res.recommendedAction);
                        }
                      } finally {
                        setCopilotLoading(false);
                      }
                    }}
                    className="border-[#397BFF]/35 text-[#397BFF] hover:bg-[#397BFF]/10"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {copilotLoading ? 'Analyzing...' : 'Draft Diagnosis (Free AI)'}
                  </Button>
                </CardHeader>
                <CardContent className="space-y-4">
                  {copilotResult ? (
                    <div className="space-y-2 rounded-xl border border-[#397BFF]/25 bg-[#397BFF]/[0.05] p-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-foreground">
                          Technician Diagnostic Checklist
                        </span>
                        <AiProviderBadge
                          provider={copilotResult.provider}
                          cached={copilotResult.cached}
                        />
                      </div>
                      <ul className="list-disc space-y-0.5 pl-4 text-muted-foreground">
                        {copilotResult.checklist.map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ul>
                      {copilotResult.suggestedParts.length > 0 ? (
                        <p className="text-muted-foreground">
                          <span className="font-semibold text-foreground">Relevant Inventory: </span>
                          {copilotResult.suggestedParts.join(' • ')}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                  <form
                    onSubmit={diagForm.handleSubmit((v) => diagnosisMutation.mutate(v))}
                    className="space-y-4"
                  >
                    <div className="space-y-1.5">
                      <Label htmlFor="diag-findings">Diagnostic Findings (Customer Visible) *</Label>
                      <Textarea id="diag-findings" {...diagForm.register('findings')} />
                      {diagForm.formState.errors.findings && (
                        <p className="text-xs text-destructive">
                          {diagForm.formState.errors.findings.message}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="diag-rec">Recommended Repair Action</Label>
                      <Input id="diag-rec" {...diagForm.register('recommendedAction')} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="diag-int">Internal Technician Notes</Label>
                      <Textarea id="diag-int" {...diagForm.register('internalNotes')} />
                    </div>
                    <Button type="submit" variant="secondary" disabled={diagnosisMutation.isPending}>
                      Save Diagnosis &amp; Mark Diagnosed
                    </Button>
                  </form>
                </CardContent>
              </Card>
              <ServiceAttachmentsSection serviceRequestId={ticket.id} />
            </TabsContent>

            {/* Tab 2: Spare Parts Usage */}
            <TabsContent value="parts">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <PackagePlus className="h-4 w-4 text-secondary" />
                    Spare Parts Consumption (Transaction-Safe Stock Deduction)
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-5">
                  <form
                    onSubmit={partForm.handleSubmit((v) => partMutation.mutate(v))}
                    className="grid gap-3 sm:grid-cols-12 sm:items-end"
                  >
                    <div className="space-y-1.5 sm:col-span-7">
                      <Label>Select Spare Part from Inventory</Label>
                      <Controller
                        control={partForm.control}
                        name="productId"
                        render={({ field }) => (
                          <Select value={field.value} onValueChange={field.onChange}>
                            <SelectTrigger>
                              <SelectValue placeholder="Choose inventory part..." />
                            </SelectTrigger>
                            <SelectContent>
                              {spareParts.map((part) => (
                                <SelectItem
                                  key={part.id}
                                  value={part.id}
                                  disabled={part.stockQuantity <= 0}
                                >
                                  {part.sku} — {part.name} (Stock: {part.stockQuantity} •{' '}
                                  {formatCurrency(part.unitPrice)})
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="part-qty">Qty</Label>
                      <Input id="part-qty" type="number" min={1} {...partForm.register('quantity')} />
                    </div>
                    <div className="sm:col-span-3">
                      <Button type="submit" variant="secondary" className="w-full">
                        Add Part
                      </Button>
                    </div>
                  </form>

                  {ticket.partsUsed.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No spare parts logged yet.</p>
                  ) : (
                    <div className="divide-y divide-border rounded-xl border border-border">
                      {ticket.partsUsed.map((usage) => (
                        <div
                          key={usage.id}
                          className="flex items-center justify-between p-3.5 text-sm"
                        >
                          <div>
                            <p className="font-medium">{usage.productName}</p>
                            <p className="font-mono text-xs text-muted-foreground">
                              {usage.sku} &bull; {usage.quantity} x {formatCurrency(usage.unitPrice)}
                            </p>
                          </div>
                          <span className="font-semibold tabular-nums">
                            {formatCurrency(usage.lineTotal)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Tab 3: Repair Estimation & Approval */}
            <TabsContent value="estimate">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <ClipboardCheck className="h-4 w-4 text-secondary" />
                    Repair Estimate &amp; Customer Approval
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  {ticket.estimate && (
                    <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-mono text-xs text-muted-foreground">
                            Current Estimate: {ticket.estimate.estimateNumber}
                          </p>
                          <p className="text-lg font-bold tabular-nums">
                            {formatCurrency(ticket.estimate.finalAmount)}
                          </p>
                        </div>
                        <Badge
                          variant={
                            ticket.estimate.approvalStatus === 'approved'
                              ? 'success'
                              : ticket.estimate.approvalStatus === 'rejected'
                                ? 'destructive'
                                : 'warning'
                          }
                        >
                          {ticket.estimate.approvalStatus.toUpperCase()}
                        </Badge>
                      </div>

                      {ticket.estimate.approvalStatus === 'pending' && can('service.assign') && (
                        <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => approveOnBehalfMutation.mutate('approved')}
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            Record Customer Approval
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => approveOnBehalfMutation.mutate('rejected')}
                          >
                            Record Rejection
                          </Button>
                        </div>
                      )}
                    </div>
                  )}

                  <form
                    onSubmit={estForm.handleSubmit((v) => estimateMutation.mutate(v))}
                    className="space-y-4"
                  >
                    <div className="space-y-3">
                      {fields.map((field, idx) => (
                        <div
                          key={field.id}
                          className="grid gap-2 rounded-xl border border-border p-3 sm:grid-cols-12 sm:items-end"
                        >
                          <div className="sm:col-span-2">
                            <Label className="text-xs">Type</Label>
                            <Controller
                              control={estForm.control}
                              name={`items.${idx}.itemType`}
                              render={({ field: f }) => (
                                <Select value={f.value} onValueChange={f.onChange}>
                                  <SelectTrigger className="h-9 text-xs">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="part">Part</SelectItem>
                                    <SelectItem value="labor">Labor</SelectItem>
                                    <SelectItem value="other">Other</SelectItem>
                                  </SelectContent>
                                </Select>
                              )}
                            />
                          </div>
                          <div className="sm:col-span-4">
                            <Label className="text-xs">Description</Label>
                            <Input
                              className="h-9 text-xs"
                              {...estForm.register(`items.${idx}.description`)}
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <Label className="text-xs">Qty</Label>
                            <Input
                              type="number"
                              min={1}
                              className="h-9 text-xs"
                              {...estForm.register(`items.${idx}.quantity`)}
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <Label className="text-xs">Unit ₹</Label>
                            <Input
                              type="number"
                              min={0}
                              className="h-9 text-xs"
                              {...estForm.register(`items.${idx}.unitPrice`)}
                            />
                          </div>
                          <div className="sm:col-span-1">
                            <Label className="text-xs">Tax%</Label>
                            <Input
                              type="number"
                              min={0}
                              className="h-9 text-xs"
                              {...estForm.register(`items.${idx}.taxRate`)}
                            />
                          </div>
                          <div className="sm:col-span-1 flex justify-end">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => remove(idx)}
                              disabled={fields.length <= 1}
                              aria-label="Remove item"
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        append({
                          itemType: 'part',
                          description: '',
                          quantity: 1,
                          unitPrice: 0,
                          taxRate: 18,
                        })
                      }
                    >
                      <Plus className="h-4 w-4" />
                      Add Estimate Line
                    </Button>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="est-disc">Discount (₹)</Label>
                        <Input
                          id="est-disc"
                          type="number"
                          min={0}
                          {...estForm.register('discountAmount')}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="est-notes">Estimate Notes</Label>
                        <Input id="est-notes" {...estForm.register('notes')} />
                      </div>
                    </div>

                    <div className="rounded-xl bg-muted/40 p-4 text-sm space-y-1">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Parts + Labor + Other</span>
                        <span className="tabular-nums">
                          {formatCurrency(
                            liveTotals.partsTotal + liveTotals.laborTotal + liveTotals.otherCharges
                          )}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Taxes (GST)</span>
                        <span className="tabular-nums">{formatCurrency(liveTotals.taxAmount)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Discount</span>
                        <span className="tabular-nums">
                          -{formatCurrency(liveTotals.discountAmount)}
                        </span>
                      </div>
                      <div className="flex justify-between border-t border-border pt-2 font-bold text-base">
                        <span>Final Estimated Total</span>
                        <span className="tabular-nums text-secondary">
                          {formatCurrency(liveTotals.finalAmount)}
                        </span>
                      </div>
                    </div>

                    <Button type="submit" variant="secondary">
                      Issue Estimate &amp; Request Customer Approval
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Tab 4: Service Warranty & Claims */}
            <TabsContent value="warranty">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <ShieldCheck className="h-4 w-4 text-secondary" />
                    Service Warranty &amp; Claim History
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  {ticket.warranty && (
                    <div className="rounded-xl border border-success/30 bg-success/5 p-5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-sm font-bold text-success">
                          {ticket.warranty.warrantyNumber}
                        </span>
                        <Badge variant="success">{ticket.warranty.warrantyDays} Days</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Valid: {ticket.warranty.startDate} to {ticket.warranty.expiryDate}
                      </p>
                      <p className="text-sm">{ticket.warranty.terms}</p>
                    </div>
                  )}

                  <form
                    onSubmit={warrantyForm.handleSubmit((v) => warrantyMutation.mutate(v))}
                    className="space-y-4"
                  >
                    <div className="grid gap-4 sm:grid-cols-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="wrn-days">Warranty Period (Days)</Label>
                        <Input
                          id="wrn-days"
                          type="number"
                          min={0}
                          {...warrantyForm.register('warrantyDays')}
                        />
                      </div>
                      <div className="space-y-1.5 sm:col-span-2">
                        <Label htmlFor="wrn-terms">Warranty Terms</Label>
                        <Input id="wrn-terms" {...warrantyForm.register('terms')} />
                      </div>
                    </div>
                    <Button type="submit" variant="secondary">
                      {ticket.warranty ? 'Update Warranty Certificate' : 'Issue Warranty Certificate'}
                    </Button>
                  </form>

                  {ticket.warranty && (
                    <div className="border-t border-border pt-5 space-y-4">
                      <h3 className="text-sm font-semibold">Warranty Claims ({ticket.warranty.claims.length})</h3>
                      <form
                        onSubmit={claimForm.handleSubmit((v) => claimMutation.mutate(v))}
                        className="grid gap-3 sm:grid-cols-12 sm:items-end"
                      >
                        <div className="space-y-1 sm:col-span-5">
                          <Label htmlFor="clm-issue">Claim Issue</Label>
                          <Input id="clm-issue" {...claimForm.register('reportedIssue')} />
                        </div>
                        <div className="space-y-1 sm:col-span-4">
                          <Label htmlFor="clm-res">Resolution Notes</Label>
                          <Input id="clm-res" {...claimForm.register('resolutionNotes')} />
                        </div>
                        <div className="sm:col-span-3">
                          <Button type="submit" variant="outline" className="w-full">
                            Log Claim
                          </Button>
                        </div>
                      </form>

                      {ticket.warranty.claims.map((cl) => {
                        const draft = claimUpdates[cl.id] ?? {
                          status: cl.status,
                          resolutionNotes: cl.resolutionNotes || '',
                        };
                        return (
                          <div key={cl.id} className="rounded-lg border border-border p-3 text-xs space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="font-mono font-semibold">{cl.claimNumber}</span>
                              <Badge variant="outline">{cl.status}</Badge>
                            </div>
                            <p>{cl.reportedIssue}</p>
                            <div className="grid gap-2 sm:grid-cols-12 sm:items-center pt-1">
                              <div className="sm:col-span-4">
                                <Select
                                  value={draft.status}
                                  onValueChange={(v) =>
                                    setClaimUpdates((prev) => ({
                                      ...prev,
                                      [cl.id]: { ...draft, status: v as WarrantyClaim['status'] },
                                    }))
                                  }
                                >
                                  <SelectTrigger className="h-8 text-xs">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="open">Open</SelectItem>
                                    <SelectItem value="in_review">In Review</SelectItem>
                                    <SelectItem value="approved">Approved</SelectItem>
                                    <SelectItem value="rejected">Rejected</SelectItem>
                                    <SelectItem value="resolved">Resolved</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                              <div className="sm:col-span-5">
                                <Input
                                  className="h-8 text-xs"
                                  value={draft.resolutionNotes}
                                  onChange={(e) =>
                                    setClaimUpdates((prev) => ({
                                      ...prev,
                                      [cl.id]: { ...draft, resolutionNotes: e.target.value },
                                    }))
                                  }
                                  placeholder="Resolution notes..."
                                />
                              </div>
                              <div className="sm:col-span-3">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  className="h-8 w-full text-xs"
                                  onClick={() =>
                                    updateClaimMutation.mutate({
                                      claimId: cl.id,
                                      status: draft.status,
                                      resolutionNotes: draft.resolutionNotes,
                                    })
                                  }
                                >
                                  Update Claim
                                </Button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="attachments">
              <ServiceAttachmentsSection serviceRequestId={ticket.id} />
            </TabsContent>
          </Tabs>
        </div>

        {/* Service History Sidebar */}
        <Card className="lg:col-span-4 self-start">
          <CardHeader>
            <CardTitle className="text-base">Audit &amp; Status History</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="space-y-4 border-l border-border pl-4">
              {[...ticket.history].reverse().map((h) => (
                <li key={h.id} className="space-y-0.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-foreground">{h.toStatusLabel.en}</span>
                    {!h.customerVisible && <Badge variant="outline">Internal</Badge>}
                  </div>
                  {h.note && <p className="text-muted-foreground">{h.note}</p>}
                  <p className="text-[11px] text-muted-foreground">
                    {h.changedByName} &bull; {formatDateTime(h.timestamp)}
                  </p>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      </div>

      <InvoicePrintModal
        sale={serviceInvoiceSale}
        onClose={() => setServiceInvoiceSale(null)}
      />
    </div>
  );
}
