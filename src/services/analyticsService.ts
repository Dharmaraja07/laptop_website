import type { InventoryItemRecord, InventoryMovementRecord, PurchaseOrderRecord, SupplierRecord } from '@/types/inventory';
import type { SaleRecord } from '@/types/pos';
import type { ServiceTechnician, ServiceTicketDetail } from '@/types/service';

export interface ExpenseRecord {
  id: string;
  category: string;
  description: string;
  amount: number;
  expenseDate: string;
  recordedByName: string;
}

export interface AnalyticsFilter {
  fromDate?: string;
  toDate?: string;
}

export interface DashboardMetrics {
  totalSalesCount: number;
  totalSalesRevenue: number;
  todaySalesRevenue: number;
  monthlyRevenue: number;
  serviceRevenue: number;
  pendingServiceRequests: number;
  activeRepairs: number;
  completedRepairs: number;
  pendingCustomerApprovals: number;
  totalCustomers: number;
  totalProducts: number;
  lowStockProducts: number;
  outstandingPayments: number;
  totalExpenses: number;
  totalCollections: number;
  estimatedProfit: number;
}

export type ReportType =
  | 'daily_sales'
  | 'weekly_sales'
  | 'monthly_sales'
  | 'annual_sales'
  | 'service_revenue'
  | 'product_revenue'
  | 'repair_profitability'
  | 'technician_performance'
  | 'customer_history'
  | 'inventory_valuation'
  | 'stock_movements'
  | 'purchase_history'
  | 'outstanding_payments'
  | 'expenses'
  | 'gst_reports';

export interface GeneratedReport {
  title: string;
  headers: string[];
  rows: Array<Array<string | number>>;
  summaryNote: string;
}

function inDateRange(isoDate: string, filter?: AnalyticsFilter): boolean {
  const day = isoDate.slice(0, 10);
  if (filter?.fromDate && day < filter.fromDate) return false;
  if (filter?.toDate && day > filter.toDate) return false;
  return true;
}

function round2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function computeDashboardMetrics(params: {
  sales: SaleRecord[];
  tickets: ServiceTicketDetail[];
  inventory: InventoryItemRecord[];
  expenses: ExpenseRecord[];
  suppliers: SupplierRecord[];
  filter?: AnalyticsFilter;
}): DashboardMetrics {
  const { sales, tickets, inventory, expenses, suppliers, filter } = params;
  const todayStr = new Date().toISOString().slice(0, 10);
  const currentMonthPrefix = todayStr.slice(0, 7);

  const filteredSales = sales.filter(
    (s) => s.status !== 'cancelled' && inDateRange(s.createdAt, filter)
  );
  const filteredTickets = tickets.filter((t) => inDateRange(t.createdAt, filter));
  const filteredExpenses = expenses.filter((e) => inDateRange(e.expenseDate, filter));

  const totalSalesRevenue = round2(
    filteredSales.reduce((sum, s) => {
      const refunded = s.returns.reduce((rSum, r) => rSum + r.refundAmount, 0);
      return sum + Math.max(0, s.totalAmount - refunded);
    }, 0)
  );

  const todaySalesRevenue = round2(
    sales
      .filter((s) => s.status !== 'cancelled' && s.createdAt.slice(0, 10) === todayStr)
      .reduce((sum, s) => sum + s.totalAmount, 0)
  );

  const serviceRevenue = round2(
    filteredTickets
      .filter(
        (t) =>
          t.estimate &&
          t.estimate.approvalStatus === 'approved' &&
          ['repair_in_progress', 'quality_testing', 'ready_for_delivery', 'delivered'].includes(
            t.statusCode
          )
      )
      .reduce((sum, t) => sum + (t.estimate?.finalAmount ?? 0), 0)
  );

  const monthlyProductSales = sales
    .filter((s) => s.status !== 'cancelled' && s.createdAt.slice(0, 7) === currentMonthPrefix)
    .reduce((sum, s) => sum + s.totalAmount, 0);

  const monthlyServiceRev = tickets
    .filter(
      (t) =>
        t.createdAt.slice(0, 7) === currentMonthPrefix &&
        t.estimate?.approvalStatus === 'approved'
    )
    .reduce((sum, t) => sum + (t.estimate?.finalAmount ?? 0), 0);

  const monthlyRevenue = round2(monthlyProductSales + monthlyServiceRev);

  const pendingServiceRequests = filteredTickets.filter((t) =>
    ['request_received', 'device_received', 'initial_inspection'].includes(t.statusCode)
  ).length;

  const activeRepairs = filteredTickets.filter((t) =>
    ['diagnosis', 'estimate_prepared', 'approved', 'waiting_parts', 'repair_in_progress', 'quality_testing'].includes(
      t.statusCode
    )
  ).length;

  const completedRepairs = filteredTickets.filter((t) =>
    ['ready_for_delivery', 'delivered'].includes(t.statusCode)
  ).length;

  const pendingCustomerApprovals = filteredTickets.filter(
    (t) => t.statusCode === 'waiting_approval'
  ).length;

  const uniqueCustomerKeys = new Set<string>();
  sales.forEach((s) => uniqueCustomerKeys.add(s.customerId || s.billingPhone || s.billingName));
  tickets.forEach((t) => uniqueCustomerKeys.add(t.customerId || t.customerPhone || t.customerName));

  const uniqueProductIds = new Set(inventory.map((i) => i.productId));
  const lowStockProducts = inventory.filter((i) => i.quantityOnHand <= i.reorderLevel).length;

  const customerUnpaid = sales.reduce(
    (sum, s) => sum + Math.max(0, s.totalAmount - s.paidAmount),
    0
  );
  const supplierPayables = suppliers.reduce((sum, s) => sum + s.outstandingBalance, 0);
  const outstandingPayments = round2(customerUnpaid + supplierPayables);

  const totalExpenses = round2(filteredExpenses.reduce((sum, e) => sum + e.amount, 0));
  const totalCollections = round2(
    filteredSales.reduce((sum, s) => sum + s.paidAmount, 0) +
      filteredTickets
        .filter((t) => t.statusCode === 'delivered' && t.estimate?.approvalStatus === 'approved')
        .reduce((sum, t) => sum + (t.estimate?.finalAmount ?? 0), 0)
  );

  // COGS derived from actual product cost_price in inventory * net sold qty
  const costMap = new Map(inventory.map((i) => [i.productId, i.costPrice]));
  const cogs = filteredSales.reduce(
    (sum, s) =>
      sum +
      s.items.reduce((itemSum, it) => {
        const netQty = Math.max(0, it.quantity - it.returnedQuantity);
        const unitCost = costMap.get(it.productId) ?? it.unitPrice * 0.8;
        return itemSum + netQty * unitCost;
      }, 0),
    0
  );

  const partsCostInRepairs = filteredTickets.reduce(
    (sum, t) =>
      sum +
      t.partsUsed.reduce((pSum, part) => {
        const unitCost = costMap.get(part.productId) ?? part.unitPrice * 0.75;
        return pSum + part.quantity * unitCost;
      }, 0),
    0
  );

  const estimatedProfit = round2(
    totalSalesRevenue + serviceRevenue - cogs - partsCostInRepairs - totalExpenses
  );

  return {
    totalSalesCount: filteredSales.length,
    totalSalesRevenue,
    todaySalesRevenue,
    monthlyRevenue,
    serviceRevenue,
    pendingServiceRequests,
    activeRepairs,
    completedRepairs,
    pendingCustomerApprovals,
    totalCustomers: uniqueCustomerKeys.size,
    totalProducts: uniqueProductIds.size,
    lowStockProducts,
    outstandingPayments,
    totalExpenses,
    totalCollections,
    estimatedProfit,
  };
}

export function buildChartDatasets(params: {
  sales: SaleRecord[];
  tickets: ServiceTicketDetail[];
  inventory: InventoryItemRecord[];
  technicians: ServiceTechnician[];
}) {
  const { sales, tickets, inventory, technicians } = params;

  // 1. Monthly Revenue & Sales vs Service
  const monthBuckets = new Map<string, { month: string; productSales: number; serviceRev: number; orders: number }>();
  const ensureMonth = (ym: string) => {
    if (!monthBuckets.has(ym)) {
      monthBuckets.set(ym, { month: ym, productSales: 0, serviceRev: 0, orders: 0 });
    }
    return monthBuckets.get(ym)!;
  };

  sales.forEach((s) => {
    const bucket = ensureMonth(s.createdAt.slice(0, 7));
    bucket.productSales = round2(bucket.productSales + s.totalAmount);
    bucket.orders += 1;
  });

  tickets.forEach((t) => {
    const bucket = ensureMonth(t.createdAt.slice(0, 7));
    if (t.estimate?.approvalStatus === 'approved') {
      bucket.serviceRev = round2(bucket.serviceRev + t.estimate.finalAmount);
    }
  });

  const monthlyRevenueSeries = Array.from(monthBuckets.values()).sort((a, b) =>
    a.month.localeCompare(b.month)
  );

  // 2. Service Status Trends
  const statusMap = new Map<string, number>();
  tickets.forEach((t) => {
    statusMap.set(t.statusCode, (statusMap.get(t.statusCode) ?? 0) + 1);
  });
  const serviceStatusSeries = Array.from(statusMap.entries()).map(([status, count]) => ({
    status: status.replace(/_/g, ' '),
    count,
  }));

  // 3. Product Category Performance (Stock Value & Units)
  const catMap = new Map<string, { category: string; stockUnits: number; stockValue: number }>();
  inventory.forEach((item) => {
    const entry = catMap.get(item.categorySlug) ?? {
      category: item.categorySlug,
      stockUnits: 0,
      stockValue: 0,
    };
    entry.stockUnits += item.quantityOnHand;
    entry.stockValue = round2(entry.stockValue + item.quantityOnHand * item.costPrice);
    catMap.set(item.categorySlug, entry);
  });
  const categoryPerformanceSeries = Array.from(catMap.values())
    .sort((a, b) => b.stockValue - a.stockValue)
    .slice(0, 8);

  // 4. Technician Performance
  const techPerformanceSeries = technicians.map((tech) => {
    const assigned = tickets.filter((t) => t.assignedTechnicianId === tech.id);
    const completed = assigned.filter((t) =>
      ['ready_for_delivery', 'delivered'].includes(t.statusCode)
    ).length;
    return {
      name: tech.fullName.split(' ')[0],
      assigned: assigned.length,
      completed,
    };
  });

  return {
    monthlyRevenueSeries,
    serviceStatusSeries,
    categoryPerformanceSeries,
    techPerformanceSeries,
  };
}

export function generateBusinessReport(params: {
  type: ReportType;
  sales: SaleRecord[];
  tickets: ServiceTicketDetail[];
  inventory: InventoryItemRecord[];
  movements: InventoryMovementRecord[];
  purchaseOrders: PurchaseOrderRecord[];
  suppliers: SupplierRecord[];
  expenses: ExpenseRecord[];
  technicians: ServiceTechnician[];
  filter?: AnalyticsFilter;
}): GeneratedReport {
  const {
    type,
    sales,
    tickets,
    inventory,
    movements,
    purchaseOrders,
    suppliers,
    expenses,
    technicians,
    filter,
  } = params;

  const fSales = sales.filter((s) => inDateRange(s.createdAt, filter));
  const fTickets = tickets.filter((t) => inDateRange(t.createdAt, filter));
  const fExpenses = expenses.filter((e) => inDateRange(e.expenseDate, filter));

  switch (type) {
    case 'daily_sales':
    case 'weekly_sales':
    case 'monthly_sales':
    case 'annual_sales': {
      const groupFn =
        type === 'daily_sales'
          ? (d: string) => d.slice(0, 10)
          : type === 'monthly_sales'
            ? (d: string) => d.slice(0, 7)
            : type === 'annual_sales'
              ? (d: string) => d.slice(0, 4)
              : (d: string) => `${d.slice(0, 7)} W${Math.ceil(Number(d.slice(8, 10)) / 7)}`;

      const buckets = new Map<string, { invoices: number; subtotal: number; tax: number; total: number }>();
      fSales.forEach((s) => {
        const key = groupFn(s.createdAt);
        const cur = buckets.get(key) ?? { invoices: 0, subtotal: 0, tax: 0, total: 0 };
        cur.invoices += 1;
        cur.subtotal = round2(cur.subtotal + s.subtotal);
        cur.tax = round2(cur.tax + s.taxAmount);
        cur.total = round2(cur.total + s.totalAmount);
        buckets.set(key, cur);
      });

      const rows = Array.from(buckets.entries()).map(([period, v]) => [
        period,
        v.invoices,
        v.subtotal,
        v.tax,
        v.total,
      ]);

      return {
        title: `${type.replace(/_/g, ' ').toUpperCase()} Report`,
        headers: ['Period', 'Invoices', 'Taxable Subtotal (₹)', 'GST (₹)', 'Gross Sales (₹)'],
        rows,
        summaryNote: `${fSales.length} sale invoice(s) included.`,
      };
    }

    case 'service_revenue':
      return {
        title: 'Service Revenue Report',
        headers: ['Ticket #', 'Device', 'Status', 'Parts + Labor (₹)', 'Total Estimate (₹)', 'Approval'],
        rows: fTickets.map((t) => [
          t.ticketNumber,
          `${t.device.brand} ${t.device.model}`,
          t.statusCode,
          t.estimate ? round2(t.estimate.partsTotal + t.estimate.laborTotal) : 0,
          t.estimate?.finalAmount ?? 0,
          t.estimate?.approvalStatus ?? 'none',
        ]),
        summaryNote: `${fTickets.length} service ticket(s) evaluated.`,
      };

    case 'product_revenue': {
      const prodMap = new Map<string, { sku: string; name: string; qty: number; rev: number }>();
      fSales.forEach((s) =>
        s.items.forEach((it) => {
          const cur = prodMap.get(it.productId) ?? {
            sku: it.sku,
            name: it.description,
            qty: 0,
            rev: 0,
          };
          cur.qty += Math.max(0, it.quantity - it.returnedQuantity);
          cur.rev = round2(cur.rev + it.lineTotal);
          prodMap.set(it.productId, cur);
        })
      );
      return {
        title: 'Product Revenue Report',
        headers: ['SKU', 'Product', 'Net Units Sold', 'Revenue Incl. GST (₹)'],
        rows: Array.from(prodMap.values()).map((p) => [p.sku, p.name, p.qty, p.rev]),
        summaryNote: `${prodMap.size} product SKU(s) sold.`,
      };
    }

    case 'repair_profitability': {
      const costMap = new Map(inventory.map((i) => [i.productId, i.costPrice]));
      return {
        title: 'Repair Profitability Report',
        headers: ['Ticket #', 'Customer', 'Estimated Revenue (₹)', 'Parts Cost (₹)', 'Gross Margin (₹)'],
        rows: fTickets.map((t) => {
          const rev = t.estimate?.approvalStatus === 'approved' ? t.estimate.finalAmount : 0;
          const partsCost = round2(
            t.partsUsed.reduce(
              (s, p) => s + p.quantity * (costMap.get(p.productId) ?? p.unitPrice * 0.75),
              0
            )
          );
          return [t.ticketNumber, t.customerName, rev, partsCost, round2(rev - partsCost)];
        }),
        summaryNote: 'Distinguishes billed repair estimate vs internal parts cost.',
      };
    }

    case 'technician_performance':
      return {
        title: 'Technician Performance Report',
        headers: ['Technician', 'Specialization', 'Assigned Tickets', 'Ready / Delivered', 'Approved Est. Value (₹)'],
        rows: technicians.map((tech) => {
          const mine = fTickets.filter((t) => t.assignedTechnicianId === tech.id);
          const done = mine.filter((t) =>
            ['ready_for_delivery', 'delivered'].includes(t.statusCode)
          ).length;
          const rev = round2(
            mine
              .filter((t) => t.estimate?.approvalStatus === 'approved')
              .reduce((s, t) => s + (t.estimate?.finalAmount ?? 0), 0)
          );
          return [tech.fullName, tech.specialization, mine.length, done, rev];
        }),
        summaryNote: `${technicians.length} active technician(s).`,
      };

    case 'customer_history': {
      const custMap = new Map<string, { name: string; phone: string; sales: number; repairs: number; spend: number }>();
      fSales.forEach((s) => {
        const key = s.billingPhone || s.billingName;
        const cur = custMap.get(key) ?? {
          name: s.billingName,
          phone: s.billingPhone || '—',
          sales: 0,
          repairs: 0,
          spend: 0,
        };
        cur.sales += 1;
        cur.spend = round2(cur.spend + s.totalAmount);
        custMap.set(key, cur);
      });
      fTickets.forEach((t) => {
        const key = t.customerPhone || t.customerName;
        const cur = custMap.get(key) ?? {
          name: t.customerName,
          phone: t.customerPhone,
          sales: 0,
          repairs: 0,
          spend: 0,
        };
        cur.repairs += 1;
        custMap.set(key, cur);
      });
      return {
        title: 'Customer History Report',
        headers: ['Customer', 'Phone', 'Invoices', 'Service Tickets', 'Total Purchases (₹)'],
        rows: Array.from(custMap.values()).map((c) => [
          c.name,
          c.phone,
          c.sales,
          c.repairs,
          c.spend,
        ]),
        summaryNote: `${custMap.size} unique customer account(s).`,
      };
    }

    case 'inventory_valuation':
      return {
        title: 'Inventory Valuation Report',
        headers: ['SKU', 'Product', 'Warehouse', 'On Hand', 'Unit Cost (₹)', 'Cost Valuation (₹)', 'Retail Value (₹)'],
        rows: inventory.map((i) => [
          i.sku,
          i.productName,
          i.warehouseLocation,
          i.quantityOnHand,
          i.costPrice,
          round2(i.quantityOnHand * i.costPrice),
          round2(i.quantityOnHand * i.sellingPrice),
        ]),
        summaryNote: `${inventory.length} inventory line(s) valued at cost & retail.`,
      };

    case 'stock_movements':
      return {
        title: 'Stock Movements Audit Report',
        headers: ['Timestamp', 'SKU', 'Product', 'Movement Type', 'Qty Delta', 'Reference', 'Performed By'],
        rows: movements.map((m) => [
          m.createdAt,
          m.sku,
          m.productName,
          m.movementType,
          m.quantityDelta,
          m.referenceNumber || m.referenceType || '—',
          m.performedByName,
        ]),
        summaryNote: `${movements.length} ledger movement(s).`,
      };

    case 'purchase_history':
      return {
        title: 'Purchase Orders History Report',
        headers: ['PO #', 'Supplier', 'Order Date', 'Status', 'Total (₹)', 'Paid (₹)'],
        rows: purchaseOrders.map((po) => [
          po.poNumber,
          po.supplierName,
          po.orderDate,
          po.status,
          po.totalAmount,
          po.paidAmount,
        ]),
        summaryNote: `${purchaseOrders.length} purchase order(s).`,
      };

    case 'outstanding_payments':
      return {
        title: 'Outstanding Payments Report',
        headers: ['Entity Type', 'Name', 'Reference', 'Total / Terms', 'Balance Due (₹)'],
        rows: [
          ...suppliers
            .filter((s) => s.outstandingBalance > 0)
            .map((s) => ['Supplier Payable', s.name, s.supplierCode, s.paymentTerms || 'Net', s.outstandingBalance]),
          ...fSales
            .filter((s) => s.totalAmount > s.paidAmount)
            .map((s) => ['Customer Receivable', s.billingName, s.invoiceNumber, s.status, round2(s.totalAmount - s.paidAmount)]),
        ],
        summaryNote: 'Combines supplier payables and unpaid customer invoices.',
      };

    case 'expenses':
      return {
        title: 'Operating Expenses Report',
        headers: ['Date', 'Category', 'Description', 'Amount (₹)', 'Recorded By'],
        rows: fExpenses.map((e) => [
          e.expenseDate,
          e.category,
          e.description,
          e.amount,
          e.recordedByName,
        ]),
        summaryNote: `${fExpenses.length} expense voucher(s).`,
      };

    case 'gst_reports':
      return {
        title: 'GST Tax Summary Report (CGST + SGST)',
        headers: ['Invoice #', 'Date', 'Billed To', 'Customer GSTIN', 'Taxable Value (₹)', 'CGST (₹)', 'SGST (₹)', 'Total GST (₹)', 'Invoice Total (₹)'],
        rows: fSales.map((s) => {
          const cgst = round2(s.taxAmount / 2);
          const sgst = round2(s.taxAmount - cgst);
          return [
            s.invoiceNumber,
            s.createdAt.slice(0, 10),
            s.billingName,
            s.billingGstin || 'Unregistered / B2C',
            s.subtotal,
            cgst,
            sgst,
            s.taxAmount,
            s.totalAmount,
          ];
        }),
        summaryNote: 'Ready for GSTR-1 / GSTR-3B reconciliation.',
      };
  }
}
