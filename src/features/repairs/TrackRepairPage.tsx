import { useCallback, useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { motion } from 'framer-motion';
import { CheckCircle2, Clock, Lock, SearchCheck, Wrench } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { HudBrackets, PageHeader } from '@/components/shared/TechMotion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SERVICE_WORKFLOW_STEPS } from '@/data/cmsSeed';
import { useLocaleText } from '@/hooks/usePublicData';
import { publicRepository } from '@/repositories/publicRepository';
import { repairTrackingSchema, type RepairTrackingInput } from '@/schemas/public';
import type { TrackedServiceTicket } from '@/types/domain';
import { formatCurrency, formatDate, formatDateTime } from '@/utils/format';

export function TrackRepairPage() {
  const { t } = useTranslation();
  const { pick } = useLocaleText();
  const [searchParams] = useSearchParams();

  const initialTicket = searchParams.get('ticket') || '';
  const initialToken = searchParams.get('token') || '';

  const [ticketResult, setTicketResult] = useState<TrackedServiceTicket | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RepairTrackingInput>({
    resolver: zodResolver(repairTrackingSchema),
    defaultValues: {
      ticketNumber: initialTicket,
      verification: initialToken,
    },
  });

  const runLookup = useCallback(async (values: RepairTrackingInput) => {
    const found = await publicRepository.trackServiceTicket(
      values.ticketNumber,
      values.verification
    );
    setTicketResult(found);
    setHasSearched(true);
  }, []);

  useEffect(() => {
    if (initialTicket && initialToken) {
      void runLookup({ ticketNumber: initialTicket, verification: initialToken });
    }
  }, [initialTicket, initialToken, runLookup]);

  return (
    <div className="container max-w-4xl py-10 sm:py-14">
      <PageHeader
        badge={
          <Badge variant="outline" className="gap-1.5">
            <Lock className="h-3.5 w-3.5 text-[#00D4FF]" />
            Token-Verified Lookup
          </Badge>
        }
        title={t('tracking.title')}
        subtitle={t('tracking.subtitle')}
      />

      {/* Search Card */}
      <Card className="group relative mb-8 overflow-hidden shadow-elevated">
        <HudBrackets color="blue" />
        <CardContent className="relative z-10 p-6">
          <form onSubmit={handleSubmit(runLookup)} className="grid gap-4 sm:grid-cols-12 sm:items-end">
            <div className="space-y-1.5 sm:col-span-5">
              <Label htmlFor="trk-ticket">{t('tracking.ticketLabel')}</Label>
              <Input
                id="trk-ticket"
                {...register('ticketNumber')}
                placeholder={t('tracking.ticketPlaceholder')}
                className="font-mono uppercase"
              />
              {errors.ticketNumber && (
                <p className="text-xs text-destructive">{errors.ticketNumber.message}</p>
              )}
            </div>

            <div className="space-y-1.5 sm:col-span-4">
              <Label htmlFor="trk-verif">{t('tracking.verificationLabel')}</Label>
              <Input
                id="trk-verif"
                {...register('verification')}
                placeholder={t('tracking.verificationPlaceholder')}
                className="font-mono uppercase"
              />
              {errors.verification && (
                <p className="text-xs text-destructive">{errors.verification.message}</p>
              )}
            </div>

            <div className="sm:col-span-3">
              <Button type="submit" variant="secondary" className="w-full" disabled={isSubmitting}>
                <SearchCheck className="h-4 w-4" />
                {t('tracking.searchButton')}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Result */}
      {hasSearched && !ticketResult && (
        <Card className="border-destructive/30">
          <CardContent className="p-8 text-center">
            <p className="text-sm font-medium text-destructive">{t('tracking.notFound')}</p>
          </CardContent>
        </Card>
      )}

      {ticketResult && (
        <div className="space-y-6">
          {/* Status Overview */}
          <Card className="shadow-elevated">
            <CardHeader className="flex flex-col gap-3 border-b border-border/60 bg-muted/20 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-mono text-xs font-semibold text-secondary">
                  {ticketResult.ticketNumber}
                </p>
                <CardTitle className="mt-1 text-xl">
                  {ticketResult.device.brand} {ticketResult.device.model}
                </CardTitle>
              </div>
              <Badge
                variant={ticketResult.status.code === 'cancelled' ? 'destructive' : 'secondary'}
                className="w-fit px-3.5 py-1 text-xs"
              >
                {ticketResult.status.code === 'cancelled'
                  ? pick(ticketResult.status.label)
                  : `Stage ${ticketResult.status.step}/12 • ${pick(ticketResult.status.label)}`}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-6 pt-6">
              {/* Workflow Stepper */}
              <div className="space-y-3 overflow-x-auto pb-2">
                {ticketResult.status.code !== 'cancelled' && (
                  <div className="h-1.5 w-full min-w-[780px] overflow-hidden rounded-full bg-surface-secondary">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(100, Math.round((ticketResult.status.step / 12) * 100))}%` }}
                      transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                      className="h-full rounded-full bg-gradient-to-r from-[#397BFF] to-[#00D4FF]"
                    />
                  </div>
                )}
                <div className="flex min-w-[780px] items-start justify-between gap-1.5">
                  {SERVICE_WORKFLOW_STEPS.slice(0, 12).map((step) => {
                    const completed = step.step < ticketResult.status.step;
                    const current = step.step === ticketResult.status.step;
                    return (
                      <div
                        key={step.code}
                        title={pick(step.label)}
                        className="flex flex-1 flex-col items-center text-center"
                      >
                        <div
                          className={`flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-bold transition-all ${
                            completed
                              ? 'bg-success text-success-foreground shadow-subtle'
                              : current
                                ? 'bg-[#397BFF] text-white ring-4 ring-[#00D4FF]/25 shadow-glow'
                                : 'bg-surface-secondary text-muted-foreground'
                          }`}
                        >
                          {completed ? <CheckCircle2 className="h-4 w-4" /> : step.step}
                        </div>
                        <span
                          className={`mt-2 text-[10px] leading-tight ${
                            current
                              ? 'font-semibold text-[#00D4FF]'
                              : 'text-muted-foreground'
                          }`}
                        >
                          {pick(step.label)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Details Grid */}
              <div className="grid gap-4 rounded-2xl border border-border/80 bg-muted/25 p-4 sm:grid-cols-4">
                <div>
                  <p className="text-xs text-muted-foreground">Device Category</p>
                  <p className="mt-0.5 text-sm font-semibold capitalize">
                    {ticketResult.device.category}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Reported Issue</p>
                  <p className="mt-0.5 text-sm font-medium leading-snug">
                    {ticketResult.reportedIssue}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Est. Total</p>
                  <p className="mt-0.5 text-sm font-semibold tabular-nums">
                    {ticketResult.estimatedTotal
                      ? formatCurrency(ticketResult.estimatedTotal)
                      : 'Pending Diagnosis'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Expected Delivery</p>
                  <p className="mt-0.5 text-sm font-semibold">
                    {ticketResult.expectedDeliveryDate
                      ? formatDate(ticketResult.expectedDeliveryDate)
                      : 'To be confirmed'}
                  </p>
                </div>
              </div>

              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Lock className="h-3.5 w-3.5 text-secondary" />
                {t('tracking.privacyNotice')}
              </p>
            </CardContent>
          </Card>

          {/* Chronological Timeline */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Wrench className="h-4 w-4 text-secondary" />
                {t('tracking.timelineTitle')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="relative space-y-5 border-l-2 border-border/80 pl-6">
                {[...ticketResult.history].reverse().map((entry, idx) => (
                  <li key={`${entry.statusCode}-${idx}`} className="relative">
                    <span className="absolute -left-[31px] top-1 flex h-3.5 w-3.5 rounded-full border-2 border-card bg-secondary shadow-sm" />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display text-sm font-semibold text-foreground">
                        {pick(entry.label)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {formatDateTime(entry.timestamp)}
                      </span>
                    </div>
                    {entry.note && (
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        {entry.note}
                      </p>
                    )}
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
