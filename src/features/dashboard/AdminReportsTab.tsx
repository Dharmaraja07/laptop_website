import { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Download, PlusCircle, Trash2 } from 'lucide-react';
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
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/hooks/useToast';
import { adminRepository } from '@/repositories/adminRepository';
import {
  generateBusinessReport,
  type AnalyticsFilter,
  type DashboardMetrics,
  type ExpenseRecord,
  type ReportType,
} from '@/services/analyticsService';
import type {
  InventoryItemRecord,
  InventoryMovementRecord,
  PurchaseOrderRecord,
  SupplierRecord,
} from '@/types/inventory';
import type { SaleRecord } from '@/types/pos';
import type { ServiceTechnician, ServiceTicketDetail } from '@/types/service';
import { downloadCsvFile } from '@/utils/csvExport';
import { formatCurrency } from '@/utils/format';

const REPORT_OPTIONS: Array<{ value: ReportType; label: string }> = [
  { value: 'daily_sales', label: 'Daily Sales' },
  { value: 'weekly_sales', label: 'Weekly Sales' },
  { value: 'monthly_sales', label: 'Monthly Sales' },
  { value: 'annual_sales', label: 'Annual Sales' },
  { value: 'service_revenue', label: 'Service Revenue' },
  { value: 'product_revenue', label: 'Product Revenue' },
  { value: 'repair_profitability', label: 'Repair Profitability' },
  { value: 'technician_performance', label: 'Technician Performance' },
  { value: 'customer_history', label: 'Customer History' },
  { value: 'inventory_valuation', label: 'Inventory Valuation' },
  { value: 'stock_movements', label: 'Stock Movements' },
  { value: 'purchase_history', label: 'Purchase History' },
  { value: 'outstanding_payments', label: 'Outstanding Payments' },
  { value: 'expenses', label: 'Expenses' },
  { value: 'gst_reports', label: 'GST Reports (CGST + SGST)' },
];

interface AdminReportsTabProps {
  metrics: DashboardMetrics;
  sales: SaleRecord[];
  tickets: ServiceTicketDetail[];
  inventory: InventoryItemRecord[];
  movements: InventoryMovementRecord[];
  purchaseOrders: PurchaseOrderRecord[];
  suppliers: SupplierRecord[];
  expenses: ExpenseRecord[];
  technicians: ServiceTechnician[];
  filter: AnalyticsFilter;
}

export function AdminReportsTab({
  metrics,
  sales,
  tickets,
  inventory,
  movements,
  purchaseOrders,
  suppliers,
  expenses,
  technicians,
  filter,
}: AdminReportsTabProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [reportType, setReportType] = useState<ReportType>('gst_reports');
  const [expCategory, setExpCategory] = useState('Utilities');
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(new Date().toISOString().slice(0, 10));

  const report = useMemo(
    () =>
      generateBusinessReport({
        type: reportType,
        sales,
        tickets,
        inventory,
        movements,
        purchaseOrders,
        suppliers,
        expenses,
        technicians,
        filter,
      }),
    [
      reportType,
      sales,
      tickets,
      inventory,
      movements,
      purchaseOrders,
      suppliers,
      expenses,
      technicians,
      filter,
    ]
  );

  const addExpenseMut = useMutation({
    mutationFn: () => {
      const amountNum = Number(expAmount);
      if (!expDesc.trim() || !Number.isFinite(amountNum) || amountNum <= 0) {
        throw new Error('Enter valid expense description and amount > 0');
      }
      return adminRepository.addExpense(
        {
          category: expCategory,
          description: expDesc.trim(),
          amount: amountNum,
          expenseDate: expDate,
        },
        user!
      );
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin-expenses'] });
      void qc.invalidateQueries({ queryKey: ['admin-audit-logs'] });
      setExpDesc('');
      setExpAmount('');
      toast({ title: 'Operating expense recorded', variant: 'success' });
    },
    onError: (e) => toast({ title: e instanceof Error ? e.message : 'Error', variant: 'error' }),
  });

  const deleteExpenseMut = useMutation({
    mutationFn: (expenseId: string) => adminRepository.deleteExpense(expenseId, user!),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin-expenses'] });
      void qc.invalidateQueries({ queryKey: ['admin-audit-logs'] });
      toast({ title: 'Operating expense removed', variant: 'default' });
    },
    onError: (e) => toast({ title: e instanceof Error ? e.message : 'Error', variant: 'error' }),
  });

  return (
    <div className="space-y-6">
      {/* Financial Distinction Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Gross Billed Revenue (Sales + Service)</p>
            <p className="mt-1 text-xl font-bold tabular-nums">
              {formatCurrency(metrics.totalSalesRevenue + metrics.serviceRevenue)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Actual Cash/Bank/UPI Collections</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-secondary">
              {formatCurrency(metrics.totalCollections)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Operating Expenses</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-warning">
              {formatCurrency(metrics.totalExpenses)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Net Estimated Profit (after COGS &amp; Exp)</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-success">
              {formatCurrency(metrics.estimatedProfit)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Report Selector & CSV Export */}
      <Card>
        <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <CardTitle className="text-base">{report.title}</CardTitle>
            <p className="text-xs text-muted-foreground">{report.summaryNote}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-60">
              <Select value={reportType} onValueChange={(v) => setReportType(v as ReportType)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REPORT_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() =>
                downloadCsvFile(`smarttech-${reportType}.csv`, report.headers, report.rows)
              }
            >
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto border-t border-border">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="bg-muted/40 uppercase text-muted-foreground">
                <tr>
                  {report.headers.map((h) => (
                    <th key={h} className="px-4 py-3">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {report.rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={report.headers.length}
                      className="px-4 py-8 text-center text-muted-foreground"
                    >
                      No records match the selected date filter.
                    </td>
                  </tr>
                ) : (
                  report.rows.map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-muted/20">
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-4 py-2.5 tabular-nums">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Quick Record Operating Expense */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Record Operating Expense</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-12 sm:items-end">
          <div className="space-y-1 sm:col-span-3">
            <Label className="text-xs">Category</Label>
            <Input value={expCategory} onChange={(e) => setExpCategory(e.target.value)} />
          </div>
          <div className="space-y-1 sm:col-span-4">
            <Label className="text-xs">Description</Label>
            <Input
              value={expDesc}
              onChange={(e) => setExpDesc(e.target.value)}
              placeholder="Electricity bill, courier..."
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">Amount ₹</Label>
            <Input
              type="number"
              min={1}
              value={expAmount}
              onChange={(e) => setExpAmount(e.target.value)}
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">Date</Label>
            <Input type="date" value={expDate} onChange={(e) => setExpDate(e.target.value)} />
          </div>
          <div className="sm:col-span-1">
            <Button
              type="button"
              variant="secondary"
              className="w-full"
              onClick={() => addExpenseMut.mutate()}
              aria-label="Add Expense"
            >
              <PlusCircle className="h-4 w-4" />
            </Button>
          </div>
          {expenses.length > 0 && (
            <div className="space-y-2 border-t border-border pt-3 sm:col-span-12">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Recent Operating Expenses ({expenses.length})
              </p>
              <div className="space-y-1.5">
                {expenses.slice(0, 8).map((exp) => (
                  <div
                    key={exp.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold">[{exp.category}]</span> {exp.description}{' '}
                      <span className="text-muted-foreground">({exp.expenseDate})</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-bold tabular-nums">
                        {formatCurrency(exp.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteExpenseMut.mutate(exp.id)}
                        className="text-muted-foreground hover:text-destructive"
                        aria-label={`Delete expense ${exp.description}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
