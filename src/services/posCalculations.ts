import type { PaymentEntry, PosCartItem, SaleItemRecord } from '@/types/pos';

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export interface CalculatedCartTotals {
  subtotal: number;
  itemDiscounts: number;
  cartDiscount: number;
  taxAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  totalAmount: number;
  lineBreakdown: Array<{
    productId: string;
    lineSubtotal: number;
    lineTax: number;
    lineTotal: number;
  }>;
}

export function calculatePosCartTotals(
  items: PosCartItem[],
  cartDiscount = 0
): CalculatedCartTotals {
  let subtotal = 0;
  let itemDiscounts = 0;
  let grossTax = 0;

  const lineBreakdown = items.map((item) => {
    const qty = Math.max(1, Math.floor(item.quantity));
    const unitPrice = Math.max(0, Number(item.unitPrice));
    const grossLine = round2(qty * unitPrice);
    const lineDisc = Math.min(grossLine, Math.max(0, Number(item.discountAmount || 0)));
    const netLine = round2(grossLine - lineDisc);
    const lineTax = round2(netLine * (Math.max(0, Number(item.taxRate || 0)) / 100));
    const lineTotal = round2(netLine + lineTax);

    subtotal = round2(subtotal + netLine);
    itemDiscounts = round2(itemDiscounts + lineDisc);
    grossTax = round2(grossTax + lineTax);

    return {
      productId: item.productId,
      lineSubtotal: netLine,
      lineTax,
      lineTotal,
    };
  });

  const grossBeforeCartDisc = round2(subtotal + grossTax);
  const safeCartDiscount = Math.min(grossBeforeCartDisc, Math.max(0, round2(cartDiscount || 0)));
  const totalAmount = Math.max(0, round2(grossBeforeCartDisc - safeCartDiscount));

  // Proportionally adjust tax when a cart-level discount is applied
  const ratio = grossBeforeCartDisc > 0 ? totalAmount / grossBeforeCartDisc : 1;
  const taxAmount = round2(grossTax * ratio);
  const cgstAmount = round2(taxAmount / 2);
  const sgstAmount = round2(taxAmount - cgstAmount);

  return {
    subtotal,
    itemDiscounts,
    cartDiscount: safeCartDiscount,
    taxAmount,
    cgstAmount,
    sgstAmount,
    totalAmount,
    lineBreakdown,
  };
}

export function validateSplitPayments(
  payments: PaymentEntry[],
  totalAmount: number
): { valid: boolean; paidTotal: number; balanceDue: number; error?: string } {
  if (payments.length === 0) {
    return {
      valid: false,
      paidTotal: 0,
      balanceDue: totalAmount,
      error: 'Add at least one payment entry',
    };
  }

  for (const p of payments) {
    if (p.amount <= 0) {
      return {
        valid: false,
        paidTotal: 0,
        balanceDue: totalAmount,
        error: 'Each payment amount must be greater than zero',
      };
    }
    if (p.method === 'upi' && (!p.referenceNumber || p.referenceNumber.trim().length < 4)) {
      return {
        valid: false,
        paidTotal: 0,
        balanceDue: totalAmount,
        error: 'Enter UPI transaction/UTR reference (min 4 characters)',
      };
    }
  }

  const paidTotal = round2(payments.reduce((sum, p) => sum + Number(p.amount || 0), 0));
  const balanceDue = round2(totalAmount - paidTotal);

  if (paidTotal < totalAmount - 0.01) {
    return {
      valid: false,
      paidTotal,
      balanceDue,
      error: `Payment short by ₹${balanceDue.toFixed(2)}`,
    };
  }

  return { valid: true, paidTotal, balanceDue: Math.max(0, balanceDue) };
}

export function calculateItemRefundAmount(item: SaleItemRecord, returnQty: number): number {
  if (returnQty <= 0 || item.quantity <= 0) return 0;
  const clamped = Math.min(returnQty, item.quantity - item.returnedQuantity);
  const perUnitTotal = item.lineTotal / item.quantity;
  return round2(perUnitTotal * clamped);
}
