import { useQuery } from '@tanstack/react-query';
import { ArrowRight, FileText, Laptop, LifeBuoy, Wrench } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/features/auth/AuthContext';
import { customerRepository } from '@/repositories/customerRepository';
import { formatCurrency, formatDate } from '@/utils/format';

export function CustomerOverviewPage() {
  const { user } = useAuth();

  const { data: devices = [] } = useQuery({
    queryKey: ['customer-devices', user?.id],
    queryFn: () => customerRepository.getDevices(user!),
    enabled: Boolean(user),
  });

  const { data: repairs = [] } = useQuery({
    queryKey: ['customer-repairs', user?.id],
    queryFn: () => customerRepository.getServiceHistory(user!),
    enabled: Boolean(user),
  });

  const { data: invoices = [] } = useQuery({
    queryKey: ['customer-invoices', user?.id],
    queryFn: () => customerRepository.getInvoices(user!),
    enabled: Boolean(user),
  });

  const { data: support = [] } = useQuery({
    queryKey: ['customer-support', user?.id],
    queryFn: () => customerRepository.getSupportRequests(user!),
    enabled: Boolean(user),
  });

  const stats = [
    { label: 'Registered Devices', value: devices.length, icon: Laptop, to: '/customer/devices' },
    { label: 'Service Requests', value: repairs.length, icon: Wrench, to: '/customer/repairs' },
    { label: 'Invoices & Orders', value: invoices.length, icon: FileText, to: '/customer/orders' },
    { label: 'Support Tickets', value: support.length, icon: LifeBuoy, to: '/customer/orders' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Link key={stat.label} to={stat.to} className="group">
              <Card className="transition-all duration-200 hover:-translate-y-0.5 hover:border-secondary/40 hover:shadow-elevated">
                <CardContent className="flex items-center justify-between p-5">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">{stat.label}</p>
                    <p className="mt-1 font-display text-2xl font-bold tabular-nums">{stat.value}</p>
                  </div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary/10 text-secondary ring-1 ring-secondary/15 transition-transform group-hover:scale-105">
                    <Icon className="h-5 w-5" />
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base">Recent Service Activity</CardTitle>
            <Link to="/customer/repairs" className="text-xs font-medium text-secondary hover:underline">
              View All
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {repairs.length === 0 ? (
              <p className="text-sm text-muted-foreground">No service requests yet.</p>
            ) : (
              repairs.slice(0, 3).map((srv) => (
                <div
                  key={srv.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-muted/20 p-3.5"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-medium text-secondary">{srv.ticketNumber}</p>
                    <p className="truncate text-sm font-semibold">{srv.deviceSummary}</p>
                  </div>
                  <Badge variant="secondary" className="shrink-0">
                    {srv.statusLabel}
                  </Badge>
                </div>
              ))
            )}
            <Button asChild variant="outline" size="sm" className="w-full justify-between">
              <Link to="/book-service">
                <span>Book New Service Request</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base">Recent Invoices</CardTitle>
            <Link to="/customer/orders" className="text-xs font-medium text-secondary hover:underline">
              View All
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {invoices.length === 0 ? (
              <p className="text-sm text-muted-foreground">No invoices on file yet.</p>
            ) : (
              invoices.slice(0, 3).map((inv) => (
                <div
                  key={inv.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-muted/20 p-3.5"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-xs text-muted-foreground">
                      {inv.invoiceNumber} &bull; {formatDate(inv.issuedAt)}
                    </p>
                    <p className="truncate text-sm font-medium">{inv.itemsSummary}</p>
                  </div>
                  <span className="shrink-0 font-display text-sm font-bold tabular-nums">
                    {formatCurrency(inv.totalAmount)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
