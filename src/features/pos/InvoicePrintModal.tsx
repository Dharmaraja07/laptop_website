import { useState } from 'react';
import { FileText, Printer, Receipt } from 'lucide-react';
import { LinearBarcodeSvg, QrCodeSvg } from '@/components/shared/DocumentBarcode';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useWebsiteSettings } from '@/hooks/usePublicData';
import type { SaleRecord } from '@/types/pos';
import { formatCurrency, formatDateTime } from '@/utils/format';

interface InvoicePrintModalProps {
  sale: SaleRecord | null;
  onClose: () => void;
}

export function InvoicePrintModal({ sale, onClose }: InvoicePrintModalProps) {
  const [layout, setLayout] = useState<'a4' | '80mm'>('a4');
  const { data: settings } = useWebsiteSettings();

  if (!sale) return null;

  const cgst = Math.round((sale.taxAmount / 2) * 100) / 100;
  const sgst = Math.round((sale.taxAmount - cgst) * 100) / 100;
  const qrPayload = `SMARTTECH|${sale.invoiceNumber}|${sale.saleNumber}|INR:${sale.totalAmount}`;

  return (
    <Dialog open={Boolean(sale)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-4xl">
        <DialogHeader className="no-print">
          <DialogTitle>Invoice &amp; Receipt Preview — {sale.invoiceNumber}</DialogTitle>
          <DialogDescription>
            Switch between A4 GST Tax Invoice and 80mm Thermal POS Receipt before printing.
          </DialogDescription>
        </DialogHeader>

        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant={layout === 'a4' ? 'secondary' : 'outline'}
              onClick={() => setLayout('a4')}
            >
              <FileText className="h-4 w-4" />
              A4 Tax Invoice
            </Button>
            <Button
              type="button"
              size="sm"
              variant={layout === '80mm' ? 'secondary' : 'outline'}
              onClick={() => setLayout('80mm')}
            >
              <Receipt className="h-4 w-4" />
              80mm Thermal Receipt
            </Button>
          </div>
          <Button type="button" size="sm" variant="default" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print {layout === 'a4' ? 'A4 Invoice' : '80mm Receipt'}
          </Button>
        </div>

        {/* Printable Document Surface */}
        {layout === 'a4' ? (
          <div className="rounded-xl border border-slate-300 bg-white p-6 text-slate-900 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-xl font-bold tracking-tight text-slate-900">
                  {settings?.businessName || 'SMARTTECH'}
                </h2>
                <p className="text-xs text-slate-600">{settings?.address.en}</p>
                <p className="text-xs text-slate-600">
                  Phone: {settings?.phone} &bull; GSTIN: {settings?.gstin || '33AABCS1429B1Z5'}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs font-bold uppercase tracking-wider text-blue-700">
                  Tax Invoice
                </p>
                <p className="font-mono text-base font-bold">{sale.invoiceNumber}</p>
                <p className="font-mono text-xs text-slate-600">Sale: {sale.saleNumber}</p>
                <p className="text-xs text-slate-600">{formatDateTime(sale.createdAt)}</p>
              </div>
            </div>

            <div className="my-4 grid gap-4 rounded-lg bg-slate-50 p-3 text-xs sm:grid-cols-2">
              <div>
                <p className="font-semibold uppercase text-slate-500">Billed To</p>
                <p className="mt-0.5 text-sm font-bold text-slate-900">{sale.billingName}</p>
                {sale.billingPhone && <p>Phone: {sale.billingPhone}</p>}
                {sale.billingAddress && <p>{sale.billingAddress}</p>}
                {sale.billingGstin && <p className="font-mono">GSTIN: {sale.billingGstin}</p>}
              </div>
              <div className="flex items-center justify-end gap-4">
                <LinearBarcodeSvg code={sale.invoiceNumber} />
                <QrCodeSvg value={qrPayload} size={72} />
              </div>
            </div>

            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-300 bg-slate-100 text-slate-700">
                  <th className="p-2">#</th>
                  <th className="p-2">Description / Serial</th>
                  <th className="p-2 text-right">Qty</th>
                  <th className="p-2 text-right">Rate</th>
                  <th className="p-2 text-right">Disc</th>
                  <th className="p-2 text-right">GST</th>
                  <th className="p-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {sale.items.map((item, idx) => (
                  <tr key={item.id}>
                    <td className="p-2">{idx + 1}</td>
                    <td className="p-2">
                      <div className="font-semibold">{item.description}</div>
                      <div className="font-mono text-[10px] text-slate-500">SKU: {item.sku}</div>
                      {item.serialNumbers.length > 0 && (
                        <div className="font-mono text-[10px] text-slate-600">
                          S/N: {item.serialNumbers.join(', ')}
                        </div>
                      )}
                    </td>
                    <td className="p-2 text-right tabular-nums">{item.quantity}</td>
                    <td className="p-2 text-right tabular-nums">
                      {formatCurrency(item.unitPrice)}
                    </td>
                    <td className="p-2 text-right tabular-nums">
                      {formatCurrency(item.discountAmount)}
                    </td>
                    <td className="p-2 text-right tabular-nums">
                      {formatCurrency(item.taxAmount)} ({item.taxRate}%)
                    </td>
                    <td className="p-2 text-right font-semibold tabular-nums">
                      {formatCurrency(item.lineTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-4 grid gap-4 border-t border-slate-200 pt-4 sm:grid-cols-2">
              <div className="space-y-1 text-xs">
                <p className="font-semibold text-slate-700">Payment Breakdown</p>
                {sale.payments.map((p) => (
                  <p key={p.id} className="font-mono text-slate-600">
                    {p.method.toUpperCase()}: {formatCurrency(p.amount)}
                    {p.referenceNumber ? ` (Ref: ${p.referenceNumber})` : ''}
                  </p>
                ))}
              </div>
              <div className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span>Taxable Subtotal</span>
                  <span className="tabular-nums">{formatCurrency(sale.subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span>CGST</span>
                  <span className="tabular-nums">{formatCurrency(cgst)}</span>
                </div>
                <div className="flex justify-between">
                  <span>SGST</span>
                  <span className="tabular-nums">{formatCurrency(sgst)}</span>
                </div>
                {sale.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Total Discount</span>
                    <span className="tabular-nums">-{formatCurrency(sale.discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-300 pt-1.5 text-base font-bold">
                  <span>Grand Total</span>
                  <span className="tabular-nums">{formatCurrency(sale.totalAmount)}</span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* 80mm Thermal Receipt Layout */
          <div className="mx-auto w-[80mm] rounded-lg border border-slate-300 bg-white p-4 font-mono text-[11px] leading-tight text-slate-900 shadow-sm">
            <div className="border-b border-dashed border-slate-400 pb-2 text-center">
              <p className="text-sm font-bold">{settings?.businessName || 'SMARTTECH'}</p>
              <p>{settings?.phone}</p>
              <p>GSTIN: {settings?.gstin || '33AABCS1429B1Z5'}</p>
              <p className="mt-1 font-bold">TAX RECEIPT</p>
            </div>

            <div className="border-b border-dashed border-slate-400 py-2">
              <p>INV: {sale.invoiceNumber}</p>
              <p>DATE: {formatDateTime(sale.createdAt)}</p>
              <p>CUST: {sale.billingName}</p>
              <p>STAFF: {sale.salesStaffName}</p>
            </div>

            <div className="border-b border-dashed border-slate-400 py-2 space-y-1.5">
              {sale.items.map((item) => (
                <div key={item.id}>
                  <p className="font-semibold">{item.description}</p>
                  <div className="flex justify-between">
                    <span>
                      {item.quantity} x {item.unitPrice}
                    </span>
                    <span>{formatCurrency(item.lineTotal)}</span>
                  </div>
                  {item.serialNumbers.length > 0 && (
                    <p className="text-[10px]">SN: {item.serialNumbers.join(',')}</p>
                  )}
                </div>
              ))}
            </div>

            <div className="border-b border-dashed border-slate-400 py-2 space-y-0.5">
              <div className="flex justify-between">
                <span>SUBTOTAL:</span>
                <span>{formatCurrency(sale.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>GST (CGST+SGST):</span>
                <span>{formatCurrency(sale.taxAmount)}</span>
              </div>
              <div className="flex justify-between text-xs font-bold">
                <span>TOTAL:</span>
                <span>{formatCurrency(sale.totalAmount)}</span>
              </div>
            </div>

            <div className="border-b border-dashed border-slate-400 py-2">
              <p className="font-semibold">PAYMENTS:</p>
              {sale.payments.map((p) => (
                <div key={p.id} className="flex justify-between">
                  <span>{p.method.toUpperCase()}</span>
                  <span>{formatCurrency(p.amount)}</span>
                </div>
              ))}
            </div>

            <div className="mt-3 flex flex-col items-center gap-2 text-center">
              <QrCodeSvg value={qrPayload} size={68} />
              <p className="text-[10px]">Thank you for choosing SMARTTECH!</p>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
