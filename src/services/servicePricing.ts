import type { EstimateItemType, ServiceEstimateItem, ServiceTicketDetail } from '@/types/service';

export interface EstimateLineDraft {
  itemType: EstimateItemType;
  description: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
}

export interface CalculatedEstimateTotals {
  partsTotal: number;
  laborTotal: number;
  otherCharges: number;
  taxAmount: number;
  discountAmount: number;
  finalAmount: number;
  items: ServiceEstimateItem[];
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function calculateEstimateTotals(
  draftItems: EstimateLineDraft[],
  discountAmount = 0
): CalculatedEstimateTotals {
  let partsTotal = 0;
  let laborTotal = 0;
  let otherCharges = 0;
  let taxAmount = 0;

  const items: ServiceEstimateItem[] = draftItems.map((item, idx) => {
    const qty = Math.max(1, Math.floor(item.quantity || 1));
    const unitPrice = Math.max(0, Number(item.unitPrice || 0));
    const taxRate = Math.max(0, Number(item.taxRate ?? 18));

    const lineSubtotal = round2(qty * unitPrice);
    const lineTax = round2(lineSubtotal * (taxRate / 100));
    const lineTotal = round2(lineSubtotal + lineTax);

    if (item.itemType === 'part') partsTotal = round2(partsTotal + lineSubtotal);
    else if (item.itemType === 'labor') laborTotal = round2(laborTotal + lineSubtotal);
    else otherCharges = round2(otherCharges + lineSubtotal);

    taxAmount = round2(taxAmount + lineTax);

    return {
      id: `est-item-${idx + 1}`,
      itemType: item.itemType,
      description: item.description.trim(),
      quantity: qty,
      unitPrice,
      taxRate,
      lineTotal,
    };
  });

  const safeDiscount = Math.max(0, round2(discountAmount || 0));
  const gross = round2(partsTotal + laborTotal + otherCharges + taxAmount);
  const finalAmount = Math.max(0, round2(gross - safeDiscount));

  return {
    partsTotal,
    laborTotal,
    otherCharges,
    taxAmount,
    discountAmount: safeDiscount,
    finalAmount,
    items,
  };
}

export function canTransitionServiceStatus(
  ticket: ServiceTicketDetail,
  toStatusCode: string
): { allowed: boolean; reason?: string } {
  if (
    toStatusCode === 'repair_in_progress' &&
    ticket.estimate &&
    ticket.estimate.approvalStatus !== 'approved'
  ) {
    return {
      allowed: false,
      reason: 'Customer approval of the repair estimate is required before starting repair work.',
    };
  }
  return { allowed: true };
}
