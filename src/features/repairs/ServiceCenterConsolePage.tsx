import { useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  ClipboardPlus,
  Plus,
  Search,
  Settings2,
  Trash2,
  Users,
  Wrench,
} from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import { serviceCenterRepository } from '@/repositories/serviceCenterRepository';
import { serviceBookingSchema, type ServiceBookingInput } from '@/schemas/public';
import { customServiceStatusSchema, type CustomServiceStatusInput } from '@/schemas/service';
import { formatDate } from '@/utils/format';

export function ServiceCenterConsolePage() {
  const { user, can } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [techFilter, setTechFilter] = useState('all');
  const [intakeOpen, setIntakeOpen] = useState(false);
  const [statusModalOpen, setStatusModalOpen] = useState(false);

  const { data: tickets = [] } = useQuery({
    queryKey: ['service-center-tickets'],
    queryFn: () => serviceCenterRepository.listTickets(),
  });

  const { data: statuses = [] } = useQuery({
    queryKey: ['service-statuses'],
    queryFn: () => serviceCenterRepository.getStatuses(),
  });

  const { data: technicians = [] } = useQuery({
    queryKey: ['service-technicians'],
    queryFn: () => serviceCenterRepository.getTechnicians(),
  });

  const intakeForm = useForm<ServiceBookingInput>({
    resolver: zodResolver(serviceBookingSchema),
    defaultValues: {
      customerName: '',
      customerPhone: '',
      customerEmail: '',
      deviceCategory: 'laptop',
      deviceBrand: '',
      deviceModel: '',
      serialNumber: '',
      accessoriesReceived: '',
      physicalCondition: '',
      reportedIssue: '',
      customerNotes: '',
      expectedDeliveryDate: '',
    },
  });

  const statusForm = useForm<CustomServiceStatusInput>({
    resolver: zodResolver(customServiceStatusSchema),
    defaultValues: {
      code: '',
      labelEn: '',
      labelTa: '',
      colorToken: 'blue',
      sortOrder: 14,
      isTerminal: false,
    },
  });

  const createTicketMutation = useMutation({
    mutationFn: (values: ServiceBookingInput) => serviceCenterRepository.createTicket(values, user),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ['service-center-tickets'] });
      void queryClient.invalidateQueries({ queryKey: ['service-technicians'] });
      toast({
        title: `Ticket ${res.ticketNumber} created (Token: ${res.trackingToken})`,
        variant: 'success',
      });
      intakeForm.reset();
      setIntakeOpen(false);
    },
  });

  const createStatusMutation = useMutation({
    mutationFn: (values: CustomServiceStatusInput) =>
      serviceCenterRepository.createCustomStatus(values),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['service-statuses'] });
      toast({ title: `Status "${created.label.en}" added`, variant: 'success' });
      statusForm.reset();
      setStatusModalOpen(false);
    },
    onError: (err) => {
      toast({
        title: err instanceof Error ? err.message : 'Unable to add custom status',
        variant: 'error',
      });
    },
  });

  const deleteStatusMutation = useMutation({
    mutationFn: (statusId: string) => serviceCenterRepository.deleteCustomStatus(statusId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['service-statuses'] });
      toast({ title: 'Custom status removed', variant: 'default' });
    },
    onError: (err) => {
      toast({ title: err instanceof Error ? err.message : 'Unable to delete', variant: 'error' });
    },
  });
  const filteredTickets = useMemo(() => {
    return tickets.filter((ticket) => {
      if (statusFilter !== 'all' && ticket.statusCode !== statusFilter) return false;
      if (techFilter !== 'all') {
        if (techFilter === 'unassigned' && ticket.assignedTechnicianId) return false;
        if (techFilter !== 'unassigned' && ticket.assignedTechnicianId !== techFilter) return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = [
          ticket.ticketNumber,
          ticket.customerName,
          ticket.customerPhone,
          ticket.device.brand,
          ticket.device.model,
          ticket.device.serialNumber || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tickets, statusFilter, techFilter, search]);

  const counts = {
    total: tickets.length,
    waitingApproval: tickets.filter((t) => t.statusCode === 'waiting_approval').length,
    inRepair: tickets.filter((t) =>
      ['approved', 'waiting_parts', 'repair_in_progress', 'quality_testing'].includes(t.statusCode)
    ).length,
    ready: tickets.filter((t) => t.statusCode === 'ready_for_delivery').length,
  };

  const getStatusLabel = (code: string) =>
    statuses.find((s) => s.code === code)?.label.en ?? code;

  return (
    <div className="container space-y-7 py-10 sm:py-12">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-border/70 pb-6 sm:flex-row sm:items-center">
        <div className="space-y-1.5">
          <Badge variant="secondary">Service Center Operations</Badge>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Service Tickets &amp; Technician Dispatch
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {can('service.assign') && (
            <Button type="button" variant="outline" size="sm" onClick={() => setStatusModalOpen(true)}>
              <Settings2 className="h-4 w-4" />
              Configure Statuses
            </Button>
          )}
          <Button type="button" variant="secondary" size="sm" onClick={() => setIntakeOpen(true)}>
            <ClipboardPlus className="h-4 w-4" />
            Walk-In Intake
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-muted-foreground">Total Service Tickets</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{counts.total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-muted-foreground">Waiting Customer Approval</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-warning">
              {counts.waitingApproval}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-muted-foreground">Active Repairs</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-secondary">
              {counts.inRepair}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-muted-foreground">Ready for Delivery</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-success">{counts.ready}</p>
          </CardContent>
        </Card>
      </div>

      {/* Technician Workload Strip */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="h-4 w-4 text-secondary" />
            Technician Workload
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          {technicians.map((tech) => (
            <div
              key={tech.id}
              className="flex items-center justify-between rounded-xl border border-border p-3.5"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{tech.fullName}</p>
                <p className="truncate text-xs text-muted-foreground">{tech.specialization}</p>
              </div>
              <Badge variant="outline" className="shrink-0 tabular-nums">
                {tech.activeTicketsCount ?? 0} active
              </Badge>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Filters */}
      <div className="grid gap-3 sm:grid-cols-12">
        <div className="relative sm:col-span-5">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ticket #, customer, phone, model, serial..."
            className="pl-9"
          />
        </div>
        <div className="sm:col-span-4">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger>
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Workflow Statuses</SelectItem>
              {statuses.map((st) => (
                <SelectItem key={st.code} value={st.code}>
                  {st.sortOrder}. {st.label.en}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="sm:col-span-3">
          <Select value={techFilter} onValueChange={setTechFilter}>
            <SelectTrigger>
              <SelectValue placeholder="All Technicians" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Technicians</SelectItem>
              <SelectItem value="unassigned">Unassigned</SelectItem>
              {technicians.map((tech) => (
                <SelectItem key={tech.id} value={tech.id}>
                  {tech.fullName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Tickets List */}
      <div className="space-y-3">
        {filteredTickets.map((ticket) => (
          <Card key={ticket.id} className="transition-all duration-200 hover:-translate-y-0.5 hover:border-secondary/40 hover:shadow-elevated">
            <CardContent className="flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center">
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-bold text-secondary">
                    {ticket.ticketNumber}
                  </span>
                  <Badge variant="secondary">{getStatusLabel(ticket.statusCode)}</Badge>
                  <Badge variant="outline" className="capitalize">
                    {ticket.priority}
                  </Badge>
                  {ticket.warranty && (
                    <Badge variant="success">{ticket.warranty.warrantyNumber}</Badge>
                  )}
                </div>

                <p className="text-base font-semibold text-foreground">
                  {ticket.device.brand} {ticket.device.model}{' '}
                  <span className="text-xs font-normal text-muted-foreground">
                    ({ticket.device.category}
                    {ticket.device.serialNumber ? ` • S/N: ${ticket.device.serialNumber}` : ''})
                  </span>
                </p>

                <p className="text-xs text-muted-foreground">
                  Customer: <span className="font-medium text-foreground">{ticket.customerName}</span> ({ticket.customerPhone}) &bull; Logged {formatDate(ticket.createdAt)}
                </p>
                <p className="line-clamp-1 text-xs text-muted-foreground">{ticket.reportedIssue}</p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <div className="text-left lg:text-right text-xs">
                  <p className="text-muted-foreground">Assigned Technician</p>
                  <p className="font-semibold text-foreground">
                    {ticket.assignedTechnicianName || 'Unassigned'}
                  </p>
                </div>
                <Button asChild size="sm" variant="default">
                  <Link to={`/services/tickets/${ticket.ticketNumber}`}>
                    <Wrench className="h-3.5 w-3.5" />
                    Open Job Sheet
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Walk-In Intake Modal */}
      <Dialog open={intakeOpen} onOpenChange={setIntakeOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Walk-In Service Device Intake</DialogTitle>
            <DialogDescription>
              Logs customer device, physical condition, accessories received, and generates a
              unique SRV ticket &amp; verification token.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={intakeForm.handleSubmit((v) => createTicketMutation.mutate(v))}
            className="space-y-4"
          >
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="in-name">Customer Name *</Label>
                <Input id="in-name" {...intakeForm.register('customerName')} />
                {intakeForm.formState.errors.customerName && (
                  <p className="text-xs text-destructive">
                    {intakeForm.formState.errors.customerName.message}
                  </p>
                )}
              </div>
              <div className="space-y-1">
                <Label htmlFor="in-phone">Phone *</Label>
                <Input id="in-phone" {...intakeForm.register('customerPhone')} />
                {intakeForm.formState.errors.customerPhone && (
                  <p className="text-xs text-destructive">
                    {intakeForm.formState.errors.customerPhone.message}
                  </p>
                )}
              </div>
              <div className="space-y-1">
                <Label htmlFor="in-email">Email</Label>
                <Input id="in-email" type="email" {...intakeForm.register('customerEmail')} />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <div className="space-y-1">
                <Label>Category *</Label>
                <Controller
                  control={intakeForm.control}
                  name="deviceCategory"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="laptop">Laptop</SelectItem>
                        <SelectItem value="desktop">Desktop</SelectItem>
                        <SelectItem value="printer">Printer</SelectItem>
                        <SelectItem value="monitor">Monitor</SelectItem>
                        <SelectItem value="networking">Networking</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="in-brand">Brand *</Label>
                <Input id="in-brand" {...intakeForm.register('deviceBrand')} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="in-model">Model *</Label>
                <Input id="in-model" {...intakeForm.register('deviceModel')} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="in-sn">Serial Number</Label>
                <Input id="in-sn" {...intakeForm.register('serialNumber')} />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="in-acc">Accessories Received</Label>
                <Input id="in-acc" {...intakeForm.register('accessoriesReceived')} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="in-cond">Physical Condition</Label>
                <Input id="in-cond" {...intakeForm.register('physicalCondition')} />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="in-issue">Reported Issue *</Label>
              <Textarea id="in-issue" {...intakeForm.register('reportedIssue')} />
              {intakeForm.formState.errors.reportedIssue && (
                <p className="text-xs text-destructive">
                  {intakeForm.formState.errors.reportedIssue.message}
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setIntakeOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="secondary" disabled={createTicketMutation.isPending}>
                Create Service Ticket
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Configure Custom Status Modal */}
      <Dialog open={statusModalOpen} onOpenChange={setStatusModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Configure Service Workflow Statuses</DialogTitle>
            <DialogDescription>
              Standard 13 statuses are active. Add custom stages for specialized service workflows.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={statusForm.handleSubmit((v) => createStatusMutation.mutate(v))}
            className="space-y-3"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="st-code">Status Code</Label>
                <Input
                  id="st-code"
                  {...statusForm.register('code')}
                  placeholder="e.g., burn_in_testing"
                  className="font-mono"
                />
                {statusForm.formState.errors.code && (
                  <p className="text-xs text-destructive">
                    {statusForm.formState.errors.code.message}
                  </p>
                )}
              </div>
              <div className="space-y-1">
                <Label htmlFor="st-order">Sort Order</Label>
                <Input id="st-order" type="number" {...statusForm.register('sortOrder')} />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="st-en">English Label</Label>
                <Input id="st-en" {...statusForm.register('labelEn')} placeholder="Burn-In Testing" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="st-ta">Tamil Label</Label>
                <Input id="st-ta" {...statusForm.register('labelTa')} placeholder="சோதனை நிலை" />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <Controller
                control={statusForm.control}
                name="isTerminal"
                render={({ field }) => (
                  <Checkbox
                    id="st-term"
                    checked={field.value}
                    onCheckedChange={(c) => field.onChange(Boolean(c))}
                  />
                )}
              />
              <Label htmlFor="st-term" className="font-normal">
                Terminal workflow stage (closes active repair)
              </Label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setStatusModalOpen(false)}>
                Close
              </Button>
              <Button type="submit" variant="secondary">
                <Plus className="h-4 w-4" />
                Add Custom Status
              </Button>
            </div>
          </form>

          {statuses.some((s) => !s.isSystem) && (
            <div className="space-y-2 border-t border-border pt-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Custom Workflow Statuses
              </p>
              <div className="space-y-1.5">
                {statuses
                  .filter((s) => !s.isSystem)
                  .map((st) => (
                    <div
                      key={st.id}
                      className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-mono font-semibold text-secondary">{st.code}</span>{' '}
                        &bull; {st.label.en}
                      </div>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-destructive"
                        aria-label={`Delete ${st.code}`}
                        onClick={() => deleteStatusMutation.mutate(st.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
