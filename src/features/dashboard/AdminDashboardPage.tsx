import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  ClipboardList,
  DollarSign,
  LogOut,
  ShoppingCart,
  TrendingUp,
  Users,
  Wrench,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/features/auth/AuthContext';
import { ROLE_LABELS } from '@/features/auth/rbac';
import { AdminAnalyticsCharts } from '@/features/dashboard/AdminAnalyticsCharts';
import { AdminCmsSettingsTab } from '@/features/dashboard/AdminCmsSettingsTab';
import { AdminReportsTab } from '@/features/dashboard/AdminReportsTab';
import { AdminSecurityTab } from '@/features/dashboard/AdminSecurityTab';
import { EnquiryInboxTab } from '@/features/dashboard/EnquiryInboxTab';
import { OrdersManagementTab } from '@/features/orders/OrdersManagementTab';
import { adminRepository } from '@/repositories/adminRepository';
import { inventoryRepository } from '@/repositories/inventoryRepository';
import { posRepository } from '@/repositories/posRepository';
import { serviceCenterRepository } from '@/repositories/serviceCenterRepository';
import {
  buildChartDatasets,
  computeDashboardMetrics,
  type AnalyticsFilter,
} from '@/services/analyticsService';
import { formatCurrency } from '@/utils/format';

export function AdminDashboardPage() {
  const { user, signOut } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const filter: AnalyticsFilter = useMemo(
    () => ({
      fromDate: fromDate || undefined,
      toDate: toDate || undefined,
    }),
    [fromDate, toDate]
  );

  const { data: sales = [] } = useQuery({
    queryKey: ['pos-sales'],
    queryFn: () => posRepository.listSales(),
  });

  const { data: tickets = [] } = useQuery({
    queryKey: ['service-center-tickets'],
    queryFn: () => serviceCenterRepository.listTickets(),
  });

  const { data: technicians = [] } = useQuery({
    queryKey: ['service-technicians'],
    queryFn: () => serviceCenterRepository.getTechnicians(),
  });

  const { data: inventory = [] } = useQuery({
    queryKey: ['inventory-items'],
    queryFn: () => inventoryRepository.listInventory(),
  });

  const { data: movements = [] } = useQuery({
    queryKey: ['inventory-movements'],
    queryFn: () => inventoryRepository.listMovements(),
  });

  const { data: suppliers = [] } = useQuery({
    queryKey: ['suppliers'],
    queryFn: () => inventoryRepository.listSuppliers(),
  });

  const { data: purchaseOrders = [] } = useQuery({
    queryKey: ['purchase-orders'],
    queryFn: () => inventoryRepository.listPurchaseOrders(),
  });

  const { data: expenses = [] } = useQuery({
    queryKey: ['admin-expenses'],
    queryFn: () => adminRepository.listExpenses(),
  });

  const metrics = useMemo(
    () =>
      computeDashboardMetrics({
        sales,
        tickets,
        inventory,
        expenses,
        suppliers,
        filter,
      }),
    [sales, tickets, inventory, expenses, suppliers, filter]
  );

  const charts = useMemo(
    () => buildChartDatasets({ sales, tickets, inventory, technicians }),
    [sales, tickets, inventory, technicians]
  );

  const kpiCards = [
    {
      label: t('admin.kpi.totalSales'),
      value: formatCurrency(metrics.totalSalesRevenue),
      sub: `${metrics.totalSalesCount} invoices`,
      icon: DollarSign,
    },
    {
      label: t('admin.kpi.todaySales'),
      value: formatCurrency(metrics.todaySalesRevenue),
      sub: 'Live POS today',
      icon: ShoppingCart,
    },
    {
      label: t('admin.kpi.monthlyRevenue'),
      value: formatCurrency(metrics.monthlyRevenue),
      sub: 'Sales + Service',
      icon: TrendingUp,
    },
    {
      label: t('admin.kpi.estimatedProfit'),
      value: formatCurrency(metrics.estimatedProfit),
      sub: 'Net after COGS & Exp',
      icon: DollarSign,
      highlight: metrics.estimatedProfit >= 0 ? 'text-success' : 'text-destructive',
    },
    {
      label: t('admin.kpi.pendingServices'),
      value: String(metrics.pendingServiceRequests),
      sub: 'Intake / Inspection',
      icon: ClipboardList,
    },
    {
      label: t('admin.kpi.activeRepairs'),
      value: String(metrics.activeRepairs),
      sub: 'In lab bench',
      icon: Wrench,
    },
    {
      label: t('admin.kpi.completedRepairs'),
      value: String(metrics.completedRepairs),
      sub: 'Ready / Delivered',
      icon: CheckCircle2,
    },
    {
      label: t('admin.kpi.pendingApprovals'),
      value: String(metrics.pendingCustomerApprovals),
      sub: 'Awaiting customer',
      icon: AlertTriangle,
      highlight: metrics.pendingCustomerApprovals > 0 ? 'text-warning' : undefined,
    },
    {
      label: t('admin.kpi.totalCustomers'),
      value: String(metrics.totalCustomers),
      sub: 'Active accounts',
      icon: Users,
    },
    {
      label: t('admin.kpi.totalProducts'),
      value: String(metrics.totalProducts),
      sub: 'Active SKUs',
      icon: Boxes,
    },
    {
      label: t('admin.kpi.lowStock'),
      value: String(metrics.lowStockProducts),
      sub: 'At or below reorder',
      icon: AlertTriangle,
      highlight: metrics.lowStockProducts > 0 ? 'text-warning' : undefined,
    },
    {
      label: t('admin.kpi.outstandingPayments'),
      value: formatCurrency(metrics.outstandingPayments),
      sub: 'Receivables + Payables',
      icon: DollarSign,
    },
  ];

  return (
    <div className="container space-y-7 py-10 sm:py-12">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-border/70 pb-6 lg:flex-row lg:items-center">
        <div className="space-y-1.5">
          <Badge variant="secondary">{user ? ROLE_LABELS[user.role] : 'Admin'}</Badge>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{t('admin.title')}</h1>
          <p className="text-sm text-muted-foreground">{t('admin.subtitle')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="secondary" size="sm">
            <Link to="/admin/services">
              <Wrench className="h-4 w-4" />
              Service Center
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/sales">
              <ShoppingCart className="h-4 w-4" />
              POS Terminal
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/inventory">
              <Boxes className="h-4 w-4" />
              Inventory &amp; POs
            </Link>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={async () => {
              await signOut();
              navigate('/login');
            }}
          >
            <LogOut className="h-4 w-4" />
            {t('auth.signOut')}
          </Button>
        </div>
      </div>

      {/* Date Filter Bar */}
      <Card>
        <CardContent className="flex flex-wrap items-end gap-4 p-4">
          <div className="space-y-1">
            <Label htmlFor="adm-from" className="text-xs">
              From Date
            </Label>
            <Input
              id="adm-from"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="h-9 w-40 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="adm-to" className="text-xs">
              To Date
            </Label>
            <Input
              id="adm-to"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="h-9 w-40 text-xs"
            />
          </div>
          {(fromDate || toDate) && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setFromDate('');
                setToDate('');
              }}
            >
              Reset Dates
            </Button>
          )}
          <span className="ml-auto text-xs text-muted-foreground">
            Calculated live from database records
          </span>
        </CardContent>
      </Card>

      <Tabs defaultValue="analytics">
        <TabsList className="grid w-full grid-cols-2 sm:grid-cols-6 h-auto gap-1">
          <TabsTrigger value="analytics">{t('admin.tabs.analytics')}</TabsTrigger>
          <TabsTrigger value="reports">{t('admin.tabs.reports')}</TabsTrigger>
          <TabsTrigger value="orders">Online Orders</TabsTrigger>
          <TabsTrigger value="enquiries">Enquiries &amp; Inbox</TabsTrigger>
          <TabsTrigger value="cms">{t('admin.tabs.cms')}</TabsTrigger>
          <TabsTrigger value="security">{t('admin.tabs.security')}</TabsTrigger>
        </TabsList>

        <TabsContent value="analytics" className="mt-6 space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {kpiCards.map((card) => {
              const Icon = card.icon;
              return (
                <Card
                  key={card.label}
                  className="transition-all duration-200 hover:-translate-y-0.5 hover:border-secondary/35 hover:shadow-elevated"
                >
                  <CardContent className="flex items-start justify-between p-5">
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">{card.label}</p>
                      <p
                        className={`mt-1.5 font-display text-xl font-bold tabular-nums ${card.highlight ?? 'text-foreground'}`}
                      >
                        {card.value}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">{card.sub}</p>
                    </div>
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary/10 text-secondary ring-1 ring-secondary/15">
                      <Icon className="h-4 w-4" />
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <AdminAnalyticsCharts
            monthlyRevenueSeries={charts.monthlyRevenueSeries}
            serviceStatusSeries={charts.serviceStatusSeries}
            categoryPerformanceSeries={charts.categoryPerformanceSeries}
            techPerformanceSeries={charts.techPerformanceSeries}
          />
        </TabsContent>

        <TabsContent value="reports" className="mt-6">
          <AdminReportsTab
            metrics={metrics}
            sales={sales}
            tickets={tickets}
            inventory={inventory}
            movements={movements}
            purchaseOrders={purchaseOrders}
            suppliers={suppliers}
            expenses={expenses}
            technicians={technicians}
            filter={filter}
          />
        </TabsContent>

        <TabsContent value="orders" className="mt-6">
          <OrdersManagementTab />
        </TabsContent>

        <TabsContent value="enquiries" className="mt-6">
          <EnquiryInboxTab />
        </TabsContent>

        <TabsContent value="cms" className="mt-6">
          <AdminCmsSettingsTab />
        </TabsContent>

        <TabsContent value="security" className="mt-6">
          <AdminSecurityTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
