import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { HardwareVisual } from '@/components/shared/HardwareVisual';
import { adminRepository } from '@/repositories/adminRepository';
import { orderRepository } from '@/repositories/orderRepository';
import { staffRepository } from '@/repositories/staffRepository';
import { storageRepository } from '@/repositories/storageRepository';
import { computeDashboardMetrics, generateBusinessReport, type ReportType } from '@/services/analyticsService';
import {
  calculateItemRefundAmount,
  calculatePosCartTotals,
  validateSplitPayments,
} from '@/services/posCalculations';
import { calculateEstimateTotals, canTransitionServiceStatus } from '@/services/servicePricing';
import type { UserProfile } from '@/types/auth';
import type { InventoryItemRecord, PurchaseOrderRecord, SupplierRecord } from '@/types/inventory';
import type { SaleRecord } from '@/types/pos';
import type { ServiceTicketDetail } from '@/types/service';
import { buildCsvContent } from '@/utils/csvExport';

const STAFF_ACTOR: UserProfile = {
  id: 'staff-1',
  role: 'sales_staff',
  roleName: 'Sales Staff',
  fullName: 'Sales Staff Member',
  email: 'sales@smarttech.in',
  phone: '+91 98400 00001',
  preferredLocale: 'en',
  isActive: true,
};

const CUSTOMER_ACTOR: UserProfile = {
  id: 'cust-user-1',
  role: 'customer',
  roleName: 'Customer',
  fullName: 'Priya Raman',
  email: 'priya@example.com',
  phone: '+91 98400 00002',
  preferredLocale: 'en',
  isActive: true,
  customerId: 'cust-1',
  customerCode: 'CUST-2026-000001',
};

describe('Core Business Logic, Pricing, Analytics, Validation & Authorization Guards', () => {
  it('calculates POS cart totals, CGST/SGST breakdown, refunds, and split payments', () => {
    const totals = calculatePosCartTotals(
      [
        {
          productId: 'p1',
          sku: 'SKU-1',
          productName: 'NVMe SSD',
          unitPrice: 10000,
          taxRate: 18,
          quantity: 2,
          discountAmount: 1000,
          isSerialized: true,
          selectedSerials: [],
          maxStock: 10,
        },
      ],
      500
    );

    expect(totals.subtotal).toBe(19000);
    expect(totals.totalAmount).toBe(21920);
    expect(totals.cgstAmount + totals.sgstAmount).toBeCloseTo(totals.taxAmount, 2);

    expect(validateSplitPayments([{ method: 'cash', amount: 20000 }], 21920).valid).toBe(false);
    expect(
      validateSplitPayments([{ method: 'upi', amount: 21920, referenceNumber: '12' }], 21920).valid
    ).toBe(false);

    const validSplit = validateSplitPayments(
      [
        { method: 'cash', amount: 11920 },
        { method: 'upi', amount: 10000, referenceNumber: 'UTR998811' },
      ],
      21920
    );
    expect(validSplit.valid).toBe(true);
    expect(validSplit.paidTotal).toBe(21920);

    const refundAmt = calculateItemRefundAmount(
      {
        id: 'item-1',
        productId: 'p1',
        sku: 'SKU-1',
        description: 'NVMe SSD',
        quantity: 2,
        unitPrice: 10000,
        discountAmount: 0,
        taxRate: 18,
        taxAmount: 3600,
        lineTotal: 23600,
        serialNumbers: [],
        returnedQuantity: 0,
      },
      1
    );
    expect(refundAmt).toBe(11800);
  });

  it('calculates repair estimates and enforces customer approval transition gate', () => {
    const totals = calculateEstimateTotals(
      [
        { itemType: 'part', description: 'NVMe SSD', quantity: 1, unitPrice: 5000, taxRate: 18 },
        { itemType: 'labor', description: 'OS Clone', quantity: 1, unitPrice: 1000, taxRate: 18 },
        { itemType: 'other', description: 'Pickup', quantity: 1, unitPrice: 500, taxRate: 0 },
      ],
      300
    );

    expect(totals.partsTotal).toBe(5000);
    expect(totals.laborTotal).toBe(1000);
    expect(totals.otherCharges).toBe(500);
    expect(totals.taxAmount).toBe(1080);
    expect(totals.discountAmount).toBe(300);
    expect(totals.finalAmount).toBe(7280);

    const baseTicket = {
      id: 't1',
      ticketNumber: 'SRV-2026-000010',
      trackingToken: 'ABC123',
      customerName: 'Priya',
      customerPhone: '+91 98400 00000',
      device: { id: 'd1', category: 'laptop', brand: 'Dell', model: 'XPS', deviceImages: [] },
      priority: 'normal',
      reportedIssue: 'No power',
      statusCode: 'waiting_approval',
      partsUsed: [],
      history: [],
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
      estimate: {
        id: 'e1',
        estimateNumber: 'EST-1',
        partsTotal: 5000,
        laborTotal: 1000,
        otherCharges: 0,
        taxAmount: 1080,
        discountAmount: 0,
        finalAmount: 7080,
        approvalStatus: 'pending',
        items: [],
        createdAt: '2026-12-01T00:00:00Z',
      },
    } as ServiceTicketDetail;

    expect(canTransitionServiceStatus(baseTicket, 'repair_in_progress').allowed).toBe(false);
    const approvedTicket: ServiceTicketDetail = {
      ...baseTicket,
      estimate: { ...baseTicket.estimate!, approvalStatus: 'approved' },
    };
    expect(canTransitionServiceStatus(approvedTicket, 'repair_in_progress').allowed).toBe(true);
  });

  it('computes dashboard KPIs, all 15 business reports, and safe RFC-4180 CSV exports', () => {
    const sales: SaleRecord[] = [
      {
        id: 's1',
        saleNumber: 'SL-2026-0001',
        invoiceNumber: 'INV-2026-0001',
        billingName: 'Acme Corp',
        channel: 'pos',
        status: 'completed',
        subtotal: 10000,
        discountAmount: 0,
        taxAmount: 1800,
        totalAmount: 11800,
        paidAmount: 11800,
        salesStaffName: 'Staff',
        items: [
          {
            id: 'si1',
            productId: 'p1',
            sku: 'SKU-1',
            description: 'SSD',
            quantity: 1,
            unitPrice: 10000,
            discountAmount: 0,
            taxRate: 18,
            taxAmount: 1800,
            lineTotal: 11800,
            serialNumbers: [],
            returnedQuantity: 0,
          },
        ],
        payments: [{ id: 'pay1', method: 'cash', amount: 11800, paidAt: '2026-11-15T10:00:00Z' }],
        returns: [],
        createdAt: '2026-11-15T10:00:00Z',
      },
    ];
    const inventory: InventoryItemRecord[] = [
      {
        id: 'inv1',
        productId: 'p1',
        sku: 'SKU-1',
        productName: 'SSD',
        categorySlug: 'ssds',
        brandName: 'Samsung',
        warehouseLocation: 'Main Store',
        quantityOnHand: 2,
        quantityReserved: 0,
        reorderLevel: 3,
        costPrice: 8000,
        sellingPrice: 10000,
        taxRate: 18,
        isSerialized: false,
        warrantyMonths: 36,
      },
    ];
    const suppliers: SupplierRecord[] = [
      {
        id: 'sup1',
        supplierCode: 'SUP-1',
        name: 'Tech Dist',
        phone: '+91 44 1234 5678',
        outstandingBalance: 5000,
        isActive: true,
      },
    ];
    const purchaseOrders: PurchaseOrderRecord[] = [];

    const metrics = computeDashboardMetrics({
      sales,
      tickets: [],
      inventory,
      expenses: [{ id: 'ex1', category: 'Rent', description: 'Shop', amount: 2000, expenseDate: '2026-11-10', recordedByName: 'Admin' }],
      suppliers,
    });
    expect(metrics.totalSalesCount).toBe(1);
    expect(metrics.totalSalesRevenue).toBe(11800);
    expect(metrics.lowStockProducts).toBe(1);
    expect(metrics.totalExpenses).toBe(2000);

    const decMetrics = computeDashboardMetrics({
      sales,
      tickets: [],
      inventory,
      expenses: [],
      suppliers,
      filter: { fromDate: '2026-12-01', toDate: '2026-12-31' },
    });
    expect(decMetrics.totalSalesCount).toBe(0);

    const allTypes: ReportType[] = [
      'daily_sales',
      'weekly_sales',
      'monthly_sales',
      'annual_sales',
      'service_revenue',
      'product_revenue',
      'repair_profitability',
      'technician_performance',
      'customer_history',
      'inventory_valuation',
      'stock_movements',
      'purchase_history',
      'outstanding_payments',
      'expenses',
      'gst_reports',
    ];
    for (const type of allTypes) {
      const rep = generateBusinessReport({
        type,
        sales,
        tickets: [],
        inventory,
        movements: [],
        purchaseOrders,
        suppliers,
        expenses: [],
        technicians: [],
      });
      expect(rep.headers.length).toBeGreaterThan(2);
      expect(rep.title.length).toBeGreaterThan(3);
    }

    const csv = buildCsvContent(['Name', 'Note'], [['=SUM(A1:A2)', 'Comma, "Quoted"']]);
    expect(csv).toContain("'=SUM(A1:A2)");
    expect(csv).toContain('"Comma, ""Quoted"""');
  });

  it('validates upload file types/sizes, visual rendering, and role authorization guards', async () => {
    const validImg = new File(['abc'], 'photo.png', { type: 'image/png' });
    expect(() => storageRepository.validateFile(validImg, 'product-image')).not.toThrow();

    const badImg = new File(['abc'], 'script.exe', { type: 'application/x-msdownload' });
    expect(() => storageRepository.validateFile(badImg, 'product-image')).toThrow(/Unsupported file type/i);

    const { container, rerender } = render(
      <HardwareVisual visualKey="https://example.com/laptop.png" label="ProBook" />
    );
    expect(container.querySelector('img')).toHaveAttribute('src', 'https://example.com/laptop.png');
    rerender(<HardwareVisual visualKey="laptop-pro" label="Icon Laptop" />);
    expect(container.querySelector('img')).not.toBeInTheDocument();

    await expect(
      staffRepository.inviteOrCreateStaff(
        { email: 'x@smarttech.in', fullName: 'X', roleSlug: 'technician' },
        STAFF_ACTOR
      )
    ).rejects.toThrow(/Forbidden/i);

    await expect(
      adminRepository.updateRolePermissions('admin', ['customer.portal'], STAFF_ACTOR)
    ).rejects.toThrow(/cannot be locked out/i);

    await expect(
      orderRepository.verifyOrderPayment('ord-1', 100, 'upi_manual', 'REF', CUSTOMER_ACTOR)
    ).rejects.toThrow(/Forbidden/i);

    await expect(
      orderRepository.placeOrder({
        items: [],
        fulfillmentType: 'pickup',
        paymentMethod: 'cod',
        customerName: 'Priya',
        customerPhone: '9840000000',
      })
    ).rejects.toThrow(/cart is empty/i);
  });
});
