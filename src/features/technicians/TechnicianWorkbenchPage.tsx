import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2, Clock, LogOut, Wrench } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useAuth } from '@/features/auth/AuthContext';
import { serviceCenterRepository } from '@/repositories/serviceCenterRepository';
import { formatDate } from '@/utils/format';

export function TechnicianWorkbenchPage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const { data: tickets = [] } = useQuery({
    queryKey: ['technician-assigned-tickets', user?.id],
    queryFn: () => serviceCenterRepository.listTickets({ technicianId: user!.id }),
    enabled: Boolean(user),
  });

  const { data: statuses = [] } = useQuery({
    queryKey: ['service-statuses'],
    queryFn: () => serviceCenterRepository.getStatuses(),
  });

  const activeTickets = tickets.filter(
    (t) => !['delivered', 'cancelled'].includes(t.statusCode)
  );
  const completedTickets = tickets.filter((t) =>
    ['ready_for_delivery', 'delivered'].includes(t.statusCode)
  );

  const getStatusLabel = (code: string) =>
    statuses.find((s) => s.code === code)?.label.en ?? code;

  return (
    <div className="container max-w-5xl space-y-7 py-10 sm:py-12">
      <div className="flex flex-col justify-between gap-4 border-b border-border/70 pb-6 sm:flex-row sm:items-center">
        <div className="space-y-1.5">
          <Badge variant="secondary">Technician Workbench</Badge>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            {user?.fullName}&apos;s Assigned Jobs
          </h1>
          <p className="text-sm text-muted-foreground">
            Mobile-ready repair queue scoped strictly to your assigned service tickets.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={async () => {
            await signOut();
            navigate('/login');
          }}
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </Button>
      </div>

      {/* Workload Summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Assigned Active Jobs</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums">{activeTickets.length}</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary/10 text-secondary ring-1 ring-secondary/15">
              <Wrench className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Completed / Ready</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-success">
                {completedTickets.length}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-success/10 text-success ring-1 ring-success/15">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Total Logged Jobs</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums">{tickets.length}</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted/70 text-muted-foreground">
              <Clock className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Assigned Tickets */}
      {tickets.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            No service tickets currently assigned to you.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {tickets.map((ticket) => (
            <Card key={ticket.id} className="transition-all duration-200 hover:-translate-y-0.5 hover:border-secondary/40 hover:shadow-elevated">
              <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-secondary">
                      {ticket.ticketNumber}
                    </span>
                    <Badge variant="secondary">{getStatusLabel(ticket.statusCode)}</Badge>
                    <Badge variant="outline" className="capitalize">
                      {ticket.priority}
                    </Badge>
                  </div>
                  <h2 className="font-semibold text-foreground">
                    {ticket.device.brand} {ticket.device.model}
                  </h2>
                  <p className="text-xs text-muted-foreground">{ticket.reportedIssue}</p>
                  <p className="text-xs text-muted-foreground">
                    Customer: {ticket.customerName} &bull; Due:{' '}
                    {ticket.expectedDeliveryDate ? formatDate(ticket.expectedDeliveryDate) : 'TBD'}
                  </p>
                </div>

                <Button asChild variant="secondary" size="sm" className="shrink-0">
                  <Link to={`/services/tickets/${ticket.ticketNumber}`}>
                    Work on Ticket
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
