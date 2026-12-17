import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface AdminAnalyticsChartsProps {
  monthlyRevenueSeries: Array<{
    month: string;
    productSales: number;
    serviceRev: number;
    orders: number;
  }>;
  serviceStatusSeries: Array<{ status: string; count: number }>;
  categoryPerformanceSeries: Array<{ category: string; stockUnits: number; stockValue: number }>;
  techPerformanceSeries: Array<{ name: string; assigned: number; completed: number }>;
}

const tooltipStyle = {
  backgroundColor: 'hsl(var(--popover))',
  border: '1px solid rgba(255, 255, 255, 0.1)',
  borderRadius: '12px',
  boxShadow: '0 16px 36px -8px rgba(0, 0, 0, 0.5)',
  fontSize: '12px',
  color: 'hsl(var(--popover-foreground))',
};

function formatCompactInr(val: number) {
  if (Math.abs(val) >= 100000) return `₹${(val / 100000).toFixed(1).replace(/\.0$/, '')}L`;
  if (Math.abs(val) >= 1000) return `₹${(val / 1000).toFixed(0)}k`;
  return `₹${val}`;
}

export function AdminAnalyticsCharts({
  monthlyRevenueSeries,
  serviceStatusSeries,
  categoryPerformanceSeries,
  techPerformanceSeries,
}: AdminAnalyticsChartsProps) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Monthly Revenue &amp; Sales vs Service (₹)</CardTitle>
        </CardHeader>
        <CardContent className="h-64 min-w-0 pt-2">
          <ResponsiveContainer width="100%" height={230}>
            <BarChart data={monthlyRevenueSeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.6} />
              <XAxis dataKey="month" fontSize={11} stroke="#A5B0C2" tickLine={false} axisLine={false} />
              <YAxis fontSize={11} stroke="#A5B0C2" tickLine={false} axisLine={false} tickFormatter={formatCompactInr} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'hsl(var(--muted) / 0.45)' }} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="productSales" name="Product Sales" fill="#397BFF" radius={[6, 6, 0, 0]} />
              <Bar dataKey="serviceRev" name="Service Revenue" fill="#00D4FF" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Service Pipeline Trends</CardTitle>
        </CardHeader>
        <CardContent className="h-64 min-w-0 pt-2">
          <ResponsiveContainer width="100%" height={230}>
            <BarChart data={serviceStatusSeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.6} />
              <XAxis dataKey="status" fontSize={10} stroke="#A5B0C2" tickLine={false} axisLine={false} />
              <YAxis allowDecimals={false} fontSize={11} stroke="#A5B0C2" tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'hsl(var(--muted) / 0.45)' }} />
              <Bar dataKey="count" name="Tickets" fill="#397BFF" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Product Category Inventory Valuation (₹)</CardTitle>
        </CardHeader>
        <CardContent className="h-64 min-w-0 pt-2">
          <ResponsiveContainer width="100%" height={230}>
            <BarChart data={categoryPerformanceSeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.6} />
              <XAxis dataKey="category" fontSize={10} stroke="#A5B0C2" interval={0} tickLine={false} axisLine={false} />
              <YAxis fontSize={11} stroke="#A5B0C2" tickLine={false} axisLine={false} tickFormatter={formatCompactInr} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'hsl(var(--muted) / 0.45)' }} />
              <Bar dataKey="stockValue" name="Cost Valuation (₹)" fill="#00D4FF" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Technician Performance</CardTitle>
        </CardHeader>
        <CardContent className="h-64 min-w-0 pt-2">
          <ResponsiveContainer width="100%" height={230}>
            <BarChart data={techPerformanceSeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.6} />
              <XAxis dataKey="name" fontSize={11} stroke="#A5B0C2" tickLine={false} axisLine={false} />
              <YAxis allowDecimals={false} fontSize={11} stroke="#A5B0C2" tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'hsl(var(--muted) / 0.45)' }} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="assigned" name="Assigned" fill="#397BFF" radius={[6, 6, 0, 0]} />
              <Bar dataKey="completed" name="Completed / Ready" fill="#10B981" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
