import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Copy, ImagePlus, Laptop, Mic, MicOff, SearchCheck, ShieldAlert, Sparkles } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { AiProviderBadge } from '@/components/shared/AiProviderBadge';
import { PageHeader } from '@/components/shared/TechMotion';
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
import { useVoiceInput } from '@/hooks/useVoiceInput';
import { offlineDb } from '@/lib/offlineDb';
import { syncQueueService } from '@/lib/syncQueue';
import { publicRepository } from '@/repositories/publicRepository';
import { serviceBookingSchema, type ServiceBookingInput } from '@/schemas/public';
import {
  compressImageForFreeAi,
  triageRepairWithAi,
  type RepairTriageResult,
} from '@/services/aiService';
import { formatCurrency } from '@/utils/format';

export function BookServicePage() {
  const { t, i18n } = useTranslation();
  const { pick } = useLocaleText();
  const locale = i18n.language === 'ta' ? 'ta' : 'en';
  const { user } = useAuth();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const { data: services } = useServices();
  const [triageLoading, setTriageLoading] = useState(false);
  const [triageResult, setTriageResult] = useState<RepairTriageResult | null>(null);
  const [triagePhoto, setTriagePhoto] = useState<{ base64: string; mimeType: string; name: string } | null>(null);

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
    setValue,
    getValues,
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

  const voice = useVoiceInput(locale, (transcript) => {
    const existing = getValues('reportedIssue')?.trim();
    const next = existing ? `${existing} ${transcript}` : transcript;
    setValue('reportedIssue', next, { shouldValidate: true });
  });

  const handlePhotoUpload = async (file: File | undefined) => {
    if (!file) {
      setTriagePhoto(null);
      return;
    }
    const compressed = await compressImageForFreeAi(file);
    if (compressed) {
      setTriagePhoto({ ...compressed, name: file.name });
    }
  };

  const runSymptomTriage = async () => {
    const values = getValues();
    if (!values.reportedIssue?.trim() && !triagePhoto) {
      toast({ title: t('ai.enterSymptomFirst'), variant: 'warning' });
      return;
    }
    setTriageLoading(true);
    try {
      const result = await triageRepairWithAi({
        symptom: values.reportedIssue || '',
        device: {
          category: values.deviceCategory,
          brand: values.deviceBrand,
          model: values.deviceModel,
        },
        services: services ?? [],
        locale,
        image: triagePhoto ? { base64: triagePhoto.base64, mimeType: triagePhoto.mimeType } : null,
      });
      setTriageResult(result);
      if (result.suggestedServiceSlug && !values.serviceCategorySlug) {
        setValue('serviceCategorySlug', result.suggestedServiceSlug);
      }
      if (result.deviceCategory && !values.deviceBrand) {
        setValue('deviceCategory', result.deviceCategory);
      }
    } finally {
      setTriageLoading(false);
    }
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

  const watchedValues = watch();
  const step1Done = Boolean(watchedValues.customerName?.trim() && watchedValues.customerPhone?.trim());
  const step2Done = Boolean(watchedValues.deviceBrand?.trim() && watchedValues.deviceModel?.trim());
  const step3Done = Boolean(watchedValues.reportedIssue?.trim());

  return (
    <div className="container max-w-4xl py-10 sm:py-14">
      <PageHeader
        badge={<Badge variant="secondary">13-Stage Repair Pipeline</Badge>}
        title={t('booking.title')}
        subtitle={t('booking.subtitle')}
      />

      {/* Live Step Indicator */}
      <div className="mb-7 grid grid-cols-3 gap-3 rounded-2xl border border-border/80 bg-card/70 p-3.5 backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#101624]/85">
        {[
          { num: '01', label: t('booking.customerSection'), done: step1Done },
          { num: '02', label: t('booking.deviceSection'), done: step2Done },
          { num: '03', label: t('booking.issueSection'), done: step3Done },
        ].map((st) => (
          <div
            key={st.num}
            className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs transition-all ${
              st.done
                ? 'border-success/40 bg-success/10 text-foreground'
                : 'border-border/60 bg-surface-secondary/60 text-muted-foreground dark:border-white/[0.06]'
            }`}
          >
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg font-mono text-[11px] font-bold ${
                st.done
                  ? 'bg-success text-success-foreground'
                  : 'bg-[#397BFF]/15 text-[#397BFF]'
              }`}
            >
              {st.done ? '✓' : st.num}
            </span>
            <span className="truncate font-medium">{st.label}</span>
          </div>
        ))}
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
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label htmlFor="bk-issue">{t('booking.fields.reportedIssue')} *</Label>
                <div className="flex flex-wrap items-center gap-2">
                  {voice.isSupported ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={voice.toggleListening}
                    >
                      {voice.isListening ? (
                        <MicOff className="h-3.5 w-3.5 text-destructive" />
                      ) : (
                        <Mic className="h-3.5 w-3.5" />
                      )}
                      {t('ai.voiceInput')}
                    </Button>
                  ) : null}
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border/80 bg-background px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-[#397BFF]/50 hover:text-foreground">
                    <ImagePlus className="h-3.5 w-3.5" />
                    <span>{triagePhoto ? triagePhoto.name : t('ai.attachPhoto')}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => void handlePhotoUpload(e.target.files?.[0])}
                    />
                  </label>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void runSymptomTriage()}
                    disabled={triageLoading}
                    className="border-[#397BFF]/35 text-[#397BFF] hover:bg-[#397BFF]/10"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {triageLoading ? t('ai.analyzing') : t('ai.preDiagnose')}
                  </Button>
                </div>
              </div>
              <Textarea
                id="bk-issue"
                {...register('reportedIssue')}
                placeholder="Describe symptoms, error codes, liquid spill history, or abnormal noise..."
              />
              {errors.reportedIssue && (
                <p className="text-xs text-destructive">{errors.reportedIssue.message}</p>
              )}

              {triageResult ? (
                <div className="mt-3 space-y-2.5 rounded-xl border border-[#397BFF]/25 bg-[#397BFF]/[0.05] p-3.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <AiProviderBadge provider={triageResult.provider} cached={triageResult.cached} />
                      <Badge
                        variant={
                          triageResult.urgency === 'urgent' || triageResult.urgency === 'high'
                            ? 'destructive'
                            : 'secondary'
                        }
                        className="uppercase"
                      >
                        {triageResult.urgency}
                      </Badge>
                    </div>
                    {triageResult.suggestedService ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 text-xs text-secondary"
                        onClick={() =>
                          setValue('serviceCategorySlug', triageResult.suggestedService!.slug)
                        }
                      >
                        {t('ai.applyService')}: {pick(triageResult.suggestedService.name)}
                      </Button>
                    ) : null}
                  </div>
                  <p className="font-medium text-foreground">{triageResult.summary}</p>
                  {triageResult.suggestedService ? (
                    <p className="text-muted-foreground">
                      {t('common.estimatedPrice')}:{' '}
                      <span className="font-mono font-semibold text-foreground">
                        {formatCurrency(triageResult.suggestedService.priceMin)}
                        {triageResult.suggestedService.priceMax
                          ? ` – ${formatCurrency(triageResult.suggestedService.priceMax)}`
                          : '+'}
                      </span>
                    </p>
                  ) : null}
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div>
                      <p className="font-semibold text-foreground">{t('ai.probableCauses')}</p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-muted-foreground">
                        {triageResult.probableCauses.map((c) => (
                          <li key={c}>{c}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="font-semibold text-foreground">{t('ai.customerTips')}</p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-muted-foreground">
                        {triageResult.customerTips.map((tip) => (
                          <li key={tip}>{tip}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              ) : null}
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
