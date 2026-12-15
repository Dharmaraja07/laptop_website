import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Copy, Laptop, SearchCheck, ShieldAlert } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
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
import { useLocaleText, useServices } from '@/hooks/usePublicData';
import { useToast } from '@/hooks/useToast';
import { offlineDb } from '@/lib/offlineDb';
import { syncQueueService } from '@/lib/syncQueue';
import { publicRepository } from '@/repositories/publicRepository';
import { serviceBookingSchema, type ServiceBookingInput } from '@/schemas/public';

export function BookServicePage() {
  const { t } = useTranslation();
  const { pick } = useLocaleText();
  const { user } = useAuth();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const { data: services } = useServices();

  const initialDevice = searchParams.get('device');
  const validDevice =
    initialDevice === 'laptop' ||
    initialDevice === 'desktop' ||
    initialDevice === 'printer' ||
    initialDevice === 'monitor' ||
    initialDevice === 'networking'
      ? initialDevice
      : 'laptop';

  const [createdTicket, setCreatedTicket] = useState<{
    ticketNumber: string;
    trackingToken: string;
    savedOffline: boolean;
  } | null>(null);

  const draftOwnerId = user?.id || 'guest';

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ServiceBookingInput>({
    resolver: zodResolver(serviceBookingSchema),
    defaultValues: {
      customerName: user?.fullName || '',
      customerPhone: user?.phone || '',
      customerEmail: user?.email || '',
      deviceCategory: validDevice,
      deviceBrand: searchParams.get('brand') || '',
      deviceModel: searchParams.get('model') || '',
      serialNumber: searchParams.get('serial') || '',
      accessoriesReceived: '',
      physicalCondition: '',
      reportedIssue: '',
      customerNotes: '',
      expectedDeliveryDate: '',
      serviceCategorySlug: searchParams.get('service') || '',
    },
  });

  useEffect(() => {
    void offlineDb.loadDraft<Partial<ServiceBookingInput>>('service_intake', draftOwnerId).then(
      (draft) => {
        if (draft?.payload && (draft.payload.customerName || draft.payload.reportedIssue)) {
          reset((prev) => ({ ...prev, ...draft.payload }));
        }
      }
    );
  }, [draftOwnerId, reset]);

  useEffect(() => {
    const subscription = watch((values) => {
      if (values.customerName || values.deviceBrand || values.reportedIssue) {
        void offlineDb.saveDraft('service_intake', draftOwnerId, values);
      }
    });
    return () => subscription.unsubscribe();
  }, [watch, draftOwnerId]);

  const onSubmit = async (values: ServiceBookingInput) => {
    const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
    if (isOffline) {
      const queued = await syncQueueService.enqueueServiceIntake(values, draftOwnerId);
      await offlineDb.deleteDraft('service_intake', draftOwnerId);
      const localResult = {
        ticketNumber: `OFFLINE-${queued.id.slice(-6).toUpperCase()}`,
        trackingToken: queued.idempotencyKey.slice(0, 6).toUpperCase(),
        savedOffline: true,
      };
      setCreatedTicket(localResult);
      toast({
        title: `${t('booking.successTitle')} (${localResult.ticketNumber})`,
        variant: 'warning',
      });
      return;
    }
    const result = await publicRepository.createServiceBooking(values, user);
    await offlineDb.deleteDraft('service_intake', draftOwnerId);
    setCreatedTicket(result);
    toast({
      title: `${t('booking.successTitle')} (${result.ticketNumber})`,
      variant: 'success',
    });
  };

  const copyTicketDetails = async () => {
    if (!createdTicket) return;
    await navigator.clipboard.writeText(
      `Ticket: ${createdTicket.ticketNumber} | Token: ${createdTicket.trackingToken}`
    );
    toast({ title: t('common.copied'), variant: 'success' });
  };

  if (createdTicket) {
    return (
      <div className="container max-w-2xl py-14 sm:py-16">
        <Card className="border-success/35 shadow-elevated">
          <CardContent className="space-y-6 p-7 text-center sm:p-11">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-success/10 text-success ring-4 ring-success/10">
              <CheckCircle2 className="h-8 w-8" />
            </div>

            <div className="space-y-2">
              <h1 className="font-display text-2xl font-bold text-foreground sm:text-3xl">
                {t('booking.successTitle')}
              </h1>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t('booking.successDesc')}
              </p>
            </div>

            {createdTicket.savedOffline && (
              <div className="flex items-center justify-center gap-2 rounded-xl bg-warning/15 px-4 py-2.5 text-xs font-medium text-warning">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>Saved offline in local queue. Trackable immediately on this device.</span>
              </div>
            )}

            <div className="grid gap-4 rounded-2xl border border-border/80 bg-muted/30 p-5 sm:grid-cols-2">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {t('booking.ticketLabel')}
                </p>
                <p className="mt-1 font-mono text-xl font-bold text-foreground">
                  {createdTicket.ticketNumber}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {t('booking.tokenLabel')}
                </p>
                <p className="mt-1 font-mono text-xl font-bold text-secondary">
                  {createdTicket.trackingToken}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Button type="button" variant="outline" onClick={copyTicketDetails}>
                <Copy className="h-4 w-4" />
                Copy Ticket &amp; Token
              </Button>
              <Button asChild variant="secondary">
                <Link
                  to={`/track-repair?ticket=${createdTicket.ticketNumber}&token=${createdTicket.trackingToken}`}
                >
                  <SearchCheck className="h-4 w-4" />
                  {t('booking.trackNow')}
                </Link>
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setCreatedTicket(null);
                  reset();
                }}
              >
                Book Another Device
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container max-w-4xl py-10 sm:py-14">
      <div className="mb-8 space-y-2 border-b border-border/70 pb-6">
        <Badge variant="secondary">13-Stage Repair Pipeline</Badge>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-4xl">
          {t('booking.title')}
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
          {t('booking.subtitle')}
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Customer Info */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2.5 text-base">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-secondary/10 font-mono text-xs font-bold text-secondary">
                01
              </span>
              {t('booking.customerSection')}
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="bk-name">{t('booking.fields.customerName')} *</Label>
              <Input id="bk-name" {...register('customerName')} placeholder="e.g., Karthik S" />
              {errors.customerName && (
                <p className="text-xs text-destructive">{errors.customerName.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bk-phone">{t('booking.fields.customerPhone')} *</Label>
              <Input id="bk-phone" {...register('customerPhone')} placeholder="+91 98400 12345" />
              {errors.customerPhone && (
                <p className="text-xs text-destructive">{errors.customerPhone.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bk-email">{t('booking.fields.customerEmail')}</Label>
              <Input
                id="bk-email"
                type="email"
                {...register('customerEmail')}
                placeholder="name@example.com"
              />
              {errors.customerEmail && (
                <p className="text-xs text-destructive">{errors.customerEmail.message}</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Device Details */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2.5 text-base">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-secondary/10 font-mono text-xs font-bold text-secondary">
                02
              </span>
              <Laptop className="h-4 w-4 text-secondary" />
              {t('booking.deviceSection')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <Label className="block lg:min-h-[2rem]">{t('booking.fields.deviceCategory')} *</Label>
                <Controller
                  control={control}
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
                        <SelectItem value="other">Other IT Hardware</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="bk-brand" className="block lg:min-h-[2rem]">
                  {t('booking.fields.deviceBrand')} *
                </Label>
                <Input id="bk-brand" {...register('deviceBrand')} placeholder="Lenovo / Dell / HP" />
                {errors.deviceBrand && (
                  <p className="text-xs text-destructive">{errors.deviceBrand.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="bk-model" className="block lg:min-h-[2rem]">
                  {t('booking.fields.deviceModel')} *
                </Label>
                <Input id="bk-model" {...register('deviceModel')} placeholder="ThinkPad T14 Gen 4" />
                {errors.deviceModel && (
                  <p className="text-xs text-destructive">{errors.deviceModel.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="bk-serial" className="block lg:min-h-[2rem]">
                  {t('booking.fields.serialNumber')}
                </Label>
                <Input id="bk-serial" {...register('serialNumber')} placeholder="PF4X90AB" />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="bk-acc">{t('booking.fields.accessoriesReceived')}</Label>
                <Input
                  id="bk-acc"
                  {...register('accessoriesReceived')}
                  placeholder="65W USB-C Charger, Sleeve"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bk-cond">{t('booking.fields.physicalCondition')}</Label>
                <Input
                  id="bk-cond"
                  {...register('physicalCondition')}
                  placeholder="No dents, minor scuff on bottom cover"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Issue & Delivery */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2.5 text-base">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-secondary/10 font-mono text-xs font-bold text-secondary">
                03
              </span>
              {t('booking.issueSection')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Service Type (Optional)</Label>
                <Controller
                  control={control}
                  name="serviceCategorySlug"
                  render={({ field }) => (
                    <Select value={field.value || 'none'} onValueChange={(v) => field.onChange(v === 'none' ? '' : v)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a service category" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">General Diagnostic Inspection</SelectItem>
                        {services?.map((srv) => (
                          <SelectItem key={srv.id} value={srv.slug}>
                            {pick(srv.name)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="bk-date">{t('booking.fields.expectedDeliveryDate')}</Label>
                <Input id="bk-date" type="date" {...register('expectedDeliveryDate')} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="bk-issue">{t('booking.fields.reportedIssue')} *</Label>
              <Textarea
                id="bk-issue"
                {...register('reportedIssue')}
                placeholder="Describe symptoms, error codes, liquid spill history, or abnormal noise..."
              />
              {errors.reportedIssue && (
                <p className="text-xs text-destructive">{errors.reportedIssue.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="bk-notes">{t('booking.fields.customerNotes')}</Label>
              <Textarea
                id="bk-notes"
                {...register('customerNotes')}
                placeholder="e.g., Please back up Desktop folder before OS reinstall; call before replacing parts above ₹3,000."
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <Button type="submit" size="lg" variant="secondary" disabled={isSubmitting}>
                {isSubmitting ? t('common.submitting') : t('common.submit')}
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
