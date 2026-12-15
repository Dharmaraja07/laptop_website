import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, SearchCheck, ShieldCheck, Wrench, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/hooks/useToast';
import { serviceCenterRepository } from '@/repositories/serviceCenterRepository';
import { formatCurrency, formatDate } from '@/utils/format';

export function CustomerRepairsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { data: tickets = [] } = useQuery({
    queryKey: ['customer-service-tickets', user?.id],
    queryFn: () =>
      serviceCenterRepository.listTickets({
        customerId: user?.customerId || `cust-${user?.id}`,
      }),
    enabled: Boolean(user),
  });

  const { data: statuses = [] } = useQuery({
    queryKey: ['service-statuses'],
    queryFn: () => serviceCenterRepository.getStatuses(),
  });

  const respondMutation = useMutation({
    mutationFn: ({ ticketId, decision }: { ticketId: string; decision: 'approved' | 'rejected' }) =>
      serviceCenterRepository.respondToEstimate(ticketId, decision, user!),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['customer-service-tickets', user?.id] });
      void queryClient.invalidateQueries({ queryKey: ['customer-repairs', user?.id] });
      toast({
        title: `Estimate ${updated.estimate?.estimateNumber} ${updated.estimate?.approvalStatus}`,
        variant: updated.estimate?.approvalStatus === 'approved' ? 'success' : 'warning',
      });
    },
    onError: (err) => {
      toast({
        title: err instanceof Error ? err.message : 'Could not submit estimate decision',
        variant: 'error',
      });
    },
  });

  const getStatusLabel = (code: string) =>
    statuses.find((s) => s.code === code)?.label.en ?? code;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold sm:text-xl">
            Service History, Estimates &amp; Warranties
          </h2>
          <p className="text-sm text-muted-foreground">
            Review technician estimates, approve repair work, and access warranty certificates.
          </p>
        </div>
        <Button asChild size="sm" variant="secondary">
          <Link to="/book-service">
            <Wrench className="h-4 w-4" />
            New Service Request
          </Link>
        </Button>
      </div>

      {tickets.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            No service tickets recorded under your account yet.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {tickets.map((ticket) => {
            const hasPendingEstimate = ticket.estimate?.approvalStatus === 'pending';
            const isExpanded = expandedId === ticket.id || hasPendingEstimate;

            return (
              <Card
                key={ticket.id}
                className={hasPendingEstimate ? 'border-warning/50 shadow-elevated' : undefined}
              >
                <CardContent className="space-y-4 p-5">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-secondary">
                          {ticket.ticketNumber}
                        </span>
                        <Badge variant="secondary">{getStatusLabel(ticket.statusCode)}</Badge>
                        {hasPendingEstimate && (
                          <Badge variant="warning">Action Required: Approve Estimate</Badge>
                        )}
                        {ticket.warranty && (
                          <Badge variant="success" className="gap-1">
                            <ShieldCheck className="h-3 w-3" />
                            {ticket.warranty.warrantyNumber} (Exp: {ticket.warranty.expiryDate})
                          </Badge>
                        )}
                      </div>
                      <h3 className="font-display font-semibold text-foreground">
                        {ticket.device.brand} {ticket.device.model}
                      </h3>
                      <p className="text-xs text-muted-foreground">{ticket.reportedIssue}</p>
                      <p className="text-xs text-muted-foreground">
                        Logged {formatDate(ticket.createdAt)}
                        {ticket.estimate
                          ? ` • Estimate: ${formatCurrency(ticket.estimate.finalAmount)} (${ticket.estimate.approvalStatus})`
                          : ''}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2">
                      {ticket.estimate && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setExpandedId(isExpanded ? null : ticket.id)}
                        >
                          {isExpanded ? 'Hide Details' : 'View Estimate'}
                        </Button>
                      )}
                      <Button asChild size="sm" variant="outline">
                        <Link
                          to={`/track-repair?ticket=${ticket.ticketNumber}&token=${ticket.trackingToken}`}
                        >
                          <SearchCheck className="h-4 w-4" />
                          Live Timeline
                        </Link>
                      </Button>
                    </div>
                  </div>

                  {/* Itemized Estimate Approval Box */}
                  {isExpanded && ticket.estimate && (
                    <div className="space-y-3 rounded-xl border border-border/80 bg-muted/25 p-4">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Itemized Repair Estimate ({ticket.estimate.estimateNumber})
                        </p>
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

                      <div className="divide-y divide-border/70 text-xs">
                        {ticket.estimate.items.map((item) => (
                          <div key={item.id} className="flex justify-between py-2">
                            <span>
                              <span className="uppercase text-muted-foreground">
                                [{item.itemType}]
                              </span>{' '}
                              {item.description} (x{item.quantity})
                            </span>
                            <span className="font-semibold tabular-nums">
                              {formatCurrency(item.lineTotal)}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="flex items-center justify-between border-t border-border/70 pt-2.5 text-sm font-bold">
                        <span>Total Estimated Amount (incl. GST)</span>
                        <span className="tabular-nums text-secondary">
                          {formatCurrency(ticket.estimate.finalAmount)}
                        </span>
                      </div>

                      {hasPendingEstimate && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            disabled={respondMutation.isPending}
                            onClick={() =>
                              respondMutation.mutate({ ticketId: ticket.id, decision: 'approved' })
                            }
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            Approve Estimate
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={respondMutation.isPending}
                            onClick={() =>
                              respondMutation.mutate({ ticketId: ticket.id, decision: 'rejected' })
                            }
                          >
                            <XCircle className="h-4 w-4" />
                            Decline Estimate
                          </Button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Warranty Summary */}
                  {ticket.warranty && (
                    <div className="space-y-1 rounded-xl border border-success/30 bg-success/5 p-3.5 text-xs">
                      <p className="font-semibold text-success">
                        Service Warranty Certificate: {ticket.warranty.warrantyNumber} (
                        {ticket.warranty.warrantyDays} Days)
                      </p>
                      <p className="text-muted-foreground">
                        Valid {ticket.warranty.startDate} to {ticket.warranty.expiryDate} &bull;{' '}
                        {ticket.warranty.terms}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
