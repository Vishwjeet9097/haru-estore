import { Printer, X } from 'lucide-react';
import { Order, SiteSettings } from '../types';
import { formatINR, formatShortDate } from '../utils/storage';
import { BrandLogo } from './BrandLogo';

interface InvoiceModalProps {
  order: Order | null;
  settings: SiteSettings;
  onClose: () => void;
}

export function InvoiceModal({ order, settings, onClose }: InvoiceModalProps) {
  if (!order) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Tax invoice">
      <div className="fixed inset-0 bg-ink/40 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-[24px] bg-card border border-line shadow-2xl">
        <div className="px-6 py-4 border-b border-line flex items-center justify-between print:hidden">
          <span className="text-sm font-medium text-ink">Invoice {order.orderNumber}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-terracotta text-white text-xs font-medium hover:bg-terracotta-dark cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close invoice"
              className="p-1.5 rounded-full text-muted hover:bg-cream cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div id="printable-invoice" className="p-8 space-y-8 bg-card text-ink">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-line pb-6">
            <div className="space-y-2">
              <BrandLogo settings={settings} mode="horizontal" heightClass="h-11" />
              <div className="text-xs text-muted">
                <div>{settings.businessLegalName}</div>
                <div>{settings.studioCity} · GSTIN: {settings.gstNumber}</div>
                <div>{settings.supportEmail}</div>
              </div>
            </div>
            <div className="sm:text-right space-y-1 text-xs text-muted tabular-nums">
              <div className="font-display text-2xl font-semibold text-terracotta">Tax Invoice</div>
              <div>Invoice #: <span className="text-ink font-medium">{order.orderNumber}</span></div>
              <div>Date: <span className="text-ink font-medium">{formatShortDate(order.createdAt)}</span></div>
              <div>Status: <span className="text-olive font-semibold uppercase">{order.status}</span></div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
            <div className="space-y-1">
              <div className="text-muted">Billed to</div>
              <div className="text-sm font-semibold text-ink">{order.customerName}</div>
              <div className="text-muted">{order.customerEmail}</div>
              {order.companyName && <div className="text-ink">{order.companyName}</div>}
              {order.gstin && <div className="text-ink font-medium">GSTIN: {order.gstin}</div>}
              {order.billingState && <div className="text-muted">State: {order.billingState}</div>}
            </div>
            <div className="sm:text-right space-y-1">
              <div className="text-muted">Payment reference</div>
              <div className="text-ink font-medium">{order.razorpayPaymentId}</div>
              <div className="text-muted uppercase">{order.paymentMethod}</div>
            </div>
          </div>

          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-line text-xs text-muted text-left">
                <th className="py-2.5 font-medium">Edition</th>
                <th className="py-2.5 font-medium text-right">Qty</th>
                <th className="py-2.5 font-medium text-right">Rate</th>
                <th className="py-2.5 font-medium text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {order.items.map((item) => (
                <tr key={item.productId}>
                  <td className="py-3">
                    <div className="font-medium text-ink">{item.title}</div>
                    <div className="text-xs text-muted">{item.format}</div>
                  </td>
                  <td className="py-3 text-right tabular-nums">{item.quantity}</td>
                  <td className="py-3 text-right tabular-nums">{formatINR(item.price)}</td>
                  <td className="py-3 text-right tabular-nums font-medium">{formatINR(item.price * item.quantity)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="ml-auto max-w-xs space-y-2 text-sm border-t border-line pt-4">
            <div className="flex justify-between text-muted">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatINR(order.subtotal)}</span>
            </div>
            {order.discount > 0 && (
              <div className="flex justify-between text-olive">
                <span>Coupon ({order.couponCode})</span>
                <span className="tabular-nums">−{formatINR(order.discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-muted">
              <span>GST</span>
              <span className="tabular-nums">{formatINR(order.gstAmount)}</span>
            </div>
            <div className="flex justify-between font-semibold text-base text-ink pt-2 border-t border-line">
              <span>Total paid</span>
              <span className="tabular-nums">{formatINR(order.total)}</span>
            </div>
          </div>

          <p className="text-xs text-muted pt-4 border-t border-line text-center">
            {settings.tagline} · Thank you for supporting original digital stationery.
          </p>
        </div>
      </div>
    </div>
  );
}
