import React from 'react';
import { Printer, X } from 'lucide-react';
import type { Order } from '../types/store';
import {
  formatCurrency,
  formatPaymentMethodLabel,
  resolveOrderPaymentStatus,
} from '../utils/commerce';

interface ReceiptModalProps {
  order: Order | null;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ order, onClose }) => {
  if (!order) return null;

  const paymentStatus = resolveOrderPaymentStatus(order);
  const isUnpaid = paymentStatus === 'Unpaid';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Receipt for order ${order.id}`}
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto border border-[#ECCFD7] bg-[#FFF7F9] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Toolbar (hidden when printing) */}
        <div className="no-print flex items-center justify-between border-b border-[#ECCFD7] bg-[#FCEEF2] px-6 py-4">
          <span className="text-xs font-medium tracking-[0.14em] text-[#665156] uppercase">
            Official Order Receipt
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-9 items-center gap-1.5 bg-[#1E1417] px-4 text-xs font-medium tracking-[0.12em] text-white uppercase hover:bg-[#3A272D]"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt"
              className="inline-flex h-9 w-9 items-center justify-center border border-[#ECCFD7] bg-[#FFF7F9] text-[#1E1417] hover:border-[#1E1417]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Printable Receipt Body */}
        <div id="printable-receipt" className="bg-white p-8 text-[#1E1417] sm:p-10">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#ECCFD7] pb-6">
            <div>
              <p className="font-serif text-3xl tracking-[0.18em] text-[#1E1417]">SOPHIA</p>
              <p className="mt-1 text-[11px] tracking-[0.16em] text-[#665156] uppercase">
                Contemporary Apparel · Online Store
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs font-medium tracking-[0.14em] text-[#665156] uppercase">
                Order Receipt
              </p>
              <p className="font-mono mt-1 text-lg font-semibold text-[#1E1417]">{order.id}</p>
              <p className="tabular-nums text-xs text-[#665156]">Date: {order.date}</p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 border-b border-[#ECCFD7] pb-6 text-sm sm:grid-cols-2">
            <div>
              <p className="text-[11px] font-medium tracking-[0.14em] text-[#665156] uppercase">
                Billed & Shipped To
              </p>
              <p className="mt-2 font-medium text-[#1E1417]">{order.customerName}</p>
              <p className="text-xs text-[#665156]">{order.customerEmail}</p>
              <p className="text-xs text-[#665156]">{order.customerPhone}</p>
              <p className="mt-1 text-xs leading-relaxed text-[#665156]">
                {order.shippingAddress}
              </p>
            </div>
            <div className="sm:text-right">
              <p className="text-[11px] font-medium tracking-[0.14em] text-[#665156] uppercase">
                Payment & Fulfillment
              </p>
              <p className="mt-2 font-medium text-[#1E1417]">
                {formatPaymentMethodLabel(order)}
              </p>
              <p className="mt-1 text-xs text-[#665156]">
                Payment Status:{' '}
                <span className={`font-medium ${isUnpaid ? 'text-[#8C233B]' : 'text-[#254E3A]'}`}>
                  {isUnpaid
                    ? order.paymentMethod === 'cod'
                      ? 'Unpaid (Payable on Delivery)'
                      : 'Unpaid'
                    : 'Paid'}
                </span>
              </p>
              <p className="mt-1 text-xs text-[#665156]">
                Order Status: <span className="font-medium text-[#1E1417]">{order.status}</span>
              </p>
            </div>
          </div>

          {/* Itemized Table */}
          <div className="mt-6 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#ECCFD7] text-[11px] tracking-[0.12em] text-[#665156] uppercase">
                  <th className="py-2.5 pr-4">Item</th>
                  <th className="py-2.5 px-3 text-right">Qty</th>
                  <th className="py-2.5 px-3 text-right">Unit</th>
                  <th className="py-2.5 pl-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECCFD7]">
                {order.items.map((item, idx) => (
                  <tr key={idx}>
                    <td className="py-3 pr-4">
                      <p className="font-medium text-[#1E1417]">{item.title}</p>
                      <p className="text-xs text-[#665156]">
                        {item.color} · Size {item.size}
                      </p>
                    </td>
                    <td className="tabular-nums py-3 px-3 text-right text-[#665156]">
                      {item.qty}
                    </td>
                    <td className="tabular-nums py-3 px-3 text-right text-[#665156]">
                      {formatCurrency(item.price)}
                    </td>
                    <td className="tabular-nums py-3 pl-3 text-right font-medium text-[#1E1417]">
                      {formatCurrency(item.price * item.qty)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals */}
          <div className="tabular-nums mt-6 ml-auto max-w-xs space-y-2 border-t border-[#ECCFD7] pt-4 text-sm">
            <div className="flex justify-between text-[#665156]">
              <span>Subtotal</span>
              <span className="text-[#1E1417]">{formatCurrency(order.subtotal)}</span>
            </div>
            {order.discount > 0 && (
              <div className="flex justify-between text-[#254E3A]">
                <span>Discount {order.discountCode ? `(${order.discountCode})` : ''}</span>
                <span>-{formatCurrency(order.discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#665156]">
              <span>Delivery Charge</span>
              <span className="text-[#1E1417]">{formatCurrency(order.shipping)}</span>
            </div>
            <div className="flex justify-between border-t border-[#ECCFD7] pt-3 text-base font-semibold text-[#1E1417]">
              <span>
                {isUnpaid
                  ? order.paymentMethod === 'cod'
                    ? 'Total Due on Delivery'
                    : 'Total Due'
                  : 'Total Paid'}
              </span>
              <span>{formatCurrency(order.total)}</span>
            </div>
          </div>

          <div className="mt-8 border-t border-[#ECCFD7] pt-5 text-center text-xs text-[#665156]">
            <p>Thank you for shopping with SOPHIA. Unworn items may be returned within 30 days.</p>
            <p className="mt-1">concierge@sophia-apparel.com · sophia-apparel.com</p>
          </div>
        </div>
      </div>
    </div>
  );
};
