import React, { useEffect, useState } from 'react';
import { Printer, RotateCcw, X } from 'lucide-react';
import type { Order, ReturnRecord, ReturnStatus, User } from '../types/store';
import {
  ORDER_STATUS_FLOW,
  formatCurrency,
  formatPaymentMethodLabel,
  resolveOrderPaymentStatus,
} from '../utils/commerce';

interface AccountPageProps {
  currentUser: User | null;
  orders: Order[];
  returns?: ReturnRecord[];
  initialTrackId?: string;
  onLogin: (email: string, password: string) => Promise<boolean>;
  onRegister: (name: string, email: string, password: string) => Promise<boolean>;
  onDemoLogin: () => Promise<void>;
  onLogout: () => void;
  onTrackLookup: (orderId: string) => Promise<Order | null>;
  onPrintReceipt: (order: Order) => void;
  onRequestReturn?: (
    payload: Omit<ReturnRecord, 'id' | 'date' | 'restocked'> & { restock?: boolean }
  ) => Promise<boolean>;
}

export const AccountPage: React.FC<AccountPageProps> = ({
  currentUser,
  orders,
  returns = [],
  initialTrackId = '',
  onLogin,
  onRegister,
  onDemoLogin,
  onLogout,
  onTrackLookup,
  onPrintReceipt,
  onRequestReturn,
}) => {
  const [trackInput, setTrackInput] = useState(initialTrackId);
  const [trackedOrder, setTrackedOrder] = useState<Order | null>(null);
  const [trackError, setTrackError] = useState('');

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPass, setRegPass] = useState('');

  const [returnModalOrder, setReturnModalOrder] = useState<Order | null>(null);
  const [returnItemIdx, setReturnItemIdx] = useState(0);
  const [returnQty, setReturnQty] = useState('1');
  const [returnReason, setReturnReason] = useState('Size / Fit exchange');
  const [returnNotes, setReturnNotes] = useState('');

  useEffect(() => {
    if (initialTrackId) {
      setTrackInput(initialTrackId);
      const localMatch = orders.find(
        (o) => o.id.toUpperCase() === initialTrackId.trim().toUpperCase()
      );
      if (localMatch) {
        setTrackedOrder(localMatch);
        setTrackError('');
      }
    }
  }, [initialTrackId, orders]);

  const handleTrackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = trackInput.trim();
    if (!q) return;
    setTrackError('');
    const localMatch = orders.find((o) => o.id.toUpperCase() === q.toUpperCase());
    if (localMatch) {
      setTrackedOrder(localMatch);
      return;
    }
    const remote = await onTrackLookup(q);
    if (remote) {
      setTrackedOrder(remote);
    } else {
      setTrackedOrder(null);
      setTrackError(`No order found matching "${q}".`);
    }
  };

  const myOrders = currentUser
    ? orders.filter((o) => o.customerEmail.toLowerCase() === currentUser.email.toLowerCase())
    : [];

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-[#ECCFD7] pb-6">
        <p className="text-xs tracking-[0.16em] text-[#665156] uppercase">Client Services</p>
        <h1 className="mt-1 font-serif text-4xl font-normal text-[#1E1417]">
          {currentUser ? `Welcome, ${currentUser.name}` : 'Client Account & Order Tracking'}
        </h1>
      </div>

      {/* Live Order Tracker */}
      <section className="mt-8 border border-[#ECCFD7] bg-[#FFF7F9] p-6">
        <h2 className="border-b border-[#ECCFD7] pb-3 font-serif text-2xl font-normal">
          Track Your Order
        </h2>
        <form onSubmit={handleTrackSubmit} className="mt-4 flex max-w-lg flex-wrap gap-2">
          <label htmlFor="order-track-input" className="sr-only">
            Order reference ID
          </label>
          <input
            id="order-track-input"
            type="text"
            value={trackInput}
            onChange={(e) => setTrackInput(e.target.value)}
            placeholder="Enter Order ID (e.g. SPH-10482)"
            className="font-mono h-11 flex-1 border border-[#ECCFD7] bg-[#FCEEF2] px-3.5 text-sm focus:border-[#1E1417] focus:outline-none"
          />
          <button
            type="submit"
            className="h-11 bg-[#1E1417] px-6 text-xs font-medium tracking-[0.14em] text-white uppercase hover:bg-[#3A272D]"
          >
            Track
          </button>
        </form>

        {trackError && <p className="mt-3 text-sm text-[#8C233B]">{trackError}</p>}

        {trackedOrder && (
          <div className="mt-6 border-t border-[#ECCFD7] pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <div>
                <span className="font-mono font-semibold">{trackedOrder.id}</span>
                <span className="mx-2 text-[#8B7178]">·</span>
                <span className="font-medium text-[#1E1417]">{trackedOrder.status}</span>
                <span className="mx-2 text-[#8B7178]">·</span>
                <span className="text-xs text-[#665156]">
                  {formatPaymentMethodLabel(trackedOrder)} · {resolveOrderPaymentStatus(trackedOrder)}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs text-[#665156]">
                  Destination: {trackedOrder.shippingAddress}
                </span>
                <button
                  type="button"
                  onClick={() => onPrintReceipt(trackedOrder)}
                  className="inline-flex items-center gap-1.5 border border-[#1E1417] bg-[#FCEEF2] px-3 py-1.5 text-xs font-medium hover:bg-[#1E1417] hover:text-white"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print Receipt
                </button>
              </div>
            </div>

            {trackedOrder.status === 'Cancelled' ? (
              <p className="mt-4 text-sm text-[#8C233B]">This order has been cancelled.</p>
            ) : (
              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {ORDER_STATUS_FLOW.map((step, idx) => {
                  const currentIdx = ORDER_STATUS_FLOW.indexOf(trackedOrder.status as typeof step);
                  const done = idx <= currentIdx;
                  return (
                    <div
                      key={step}
                      className={`border-t-2 pt-3 text-xs ${
                        done
                          ? 'border-[#1E1417] font-medium text-[#1E1417]'
                          : 'border-[#ECCFD7] text-[#8B7178]'
                      }`}
                    >
                      0{idx + 1}. {step}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {!currentUser ? (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-2">
          {/* Sign In */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await onLogin(loginEmail, loginPass);
            }}
            className="border border-[#ECCFD7] bg-[#FFF7F9] p-6"
          >
            <h2 className="border-b border-[#ECCFD7] pb-3 font-serif text-2xl font-normal">
              Sign In
            </h2>
            <div className="mt-5 space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="claire@example.com"
                  className="mt-1.5 h-11 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="login-pass" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
                  Password
                </label>
                <input
                  id="login-pass"
                  type="password"
                  required
                  value={loginPass}
                  onChange={(e) => setLoginPass(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1.5 h-11 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                />
              </div>
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="submit"
                  className="h-11 bg-[#1E1417] px-7 text-xs font-medium tracking-[0.14em] text-white uppercase hover:bg-[#3A272D]"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={onDemoLogin}
                  className="h-11 border border-[#1E1417] px-5 text-xs font-medium tracking-[0.14em] text-[#1E1417] uppercase hover:bg-[#1E1417] hover:text-white"
                >
                  Demo Client Login
                </button>
              </div>
            </div>
          </form>

          {/* Sign Up */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await onRegister(regName, regEmail, regPass);
            }}
            className="border border-[#ECCFD7] bg-[#FFF7F9] p-6"
          >
            <h2 className="border-b border-[#ECCFD7] pb-3 font-serif text-2xl font-normal">
              Create Client Account
            </h2>
            <div className="mt-5 space-y-4">
              <div>
                <label htmlFor="reg-name" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
                  Full Name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="Elena Rostova"
                  className="mt-1.5 h-11 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="reg-email" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
                  Email Address
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="elena@example.com"
                  className="mt-1.5 h-11 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="reg-pass" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
                  Password
                </label>
                <input
                  id="reg-pass"
                  type="password"
                  required
                  value={regPass}
                  onChange={(e) => setRegPass(e.target.value)}
                  placeholder="Create a password"
                  className="mt-1.5 h-11 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                />
              </div>
              <div className="pt-2">
                <button
                  type="submit"
                  className="h-11 border border-[#1E1417] px-7 text-xs font-medium tracking-[0.14em] text-[#1E1417] uppercase hover:bg-[#1E1417] hover:text-white"
                >
                  Create Account
                </button>
              </div>
            </div>
          </form>
        </div>
      ) : (
        <section className="mt-10">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="font-serif text-2xl font-normal text-[#1E1417]">
              Order History ({myOrders.length})
            </h2>
            <button
              type="button"
              onClick={onLogout}
              className="border border-[#ECCFD7] bg-[#FFF7F9] px-4 py-2 text-xs font-medium tracking-[0.12em] uppercase hover:border-[#1E1417]"
            >
              Sign Out
            </button>
          </div>

          {myOrders.length === 0 ? (
            <div className="border border-[#ECCFD7] bg-[#FFF7F9] p-8 text-center text-sm text-[#665156]">
              You have not placed any orders yet.
            </div>
          ) : (
            <div className="space-y-4">
              {myOrders.map((order) => {
                const orderReturns = returns.filter(
                  (r) => r.orderId.toUpperCase() === order.id.toUpperCase()
                );
                return (
                  <div key={order.id} className="border border-[#ECCFD7] bg-[#FFF7F9] p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECCFD7] pb-3">
                      <div className="text-sm">
                        <span className="font-mono font-semibold">{order.id}</span>
                        <span className="mx-2 text-[#8B7178]">·</span>
                        <span className="text-[#665156]">Placed {order.date}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-medium tracking-[0.12em] text-[#254E3A] uppercase">
                          {order.status}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setTrackInput(order.id);
                            setTrackedOrder(order);
                          }}
                          className="border border-[#ECCFD7] px-3 py-1.5 text-xs hover:border-[#1E1417]"
                        >
                          View Tracking
                        </button>
                        {onRequestReturn && order.items.length > 0 && order.status !== 'Cancelled' && (
                          <button
                            type="button"
                            onClick={() => {
                              setReturnModalOrder(order);
                              setReturnItemIdx(0);
                              setReturnQty('1');
                              setReturnReason('Size / Fit exchange');
                              setReturnNotes('');
                            }}
                            className="inline-flex items-center gap-1.5 border border-[#ECCFD7] px-3 py-1.5 text-xs hover:border-[#1E1417]"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Request Return
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onPrintReceipt(order)}
                          className="inline-flex items-center gap-1.5 border border-[#ECCFD7] bg-[#FCEEF2] px-3 py-1.5 text-xs font-medium hover:border-[#1E1417]"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          Print Receipt
                        </button>
                      </div>
                    </div>
                    <div className="mt-3 space-y-1.5 text-sm text-[#665156]">
                      {order.items.map((item, idx) => (
                        <div key={idx} className="tabular-nums flex justify-between">
                          <span>
                            {item.title} ({item.color}, {item.size}) × {item.qty}
                          </span>
                          <span className="text-[#1E1417]">{formatCurrency(item.price * item.qty)}</span>
                        </div>
                      ))}
                    </div>
                    {orderReturns.length > 0 && (
                      <div className="mt-3 space-y-1 border-t border-[#ECCFD7] pt-2.5 text-xs text-[#665156]">
                        {orderReturns.map((ret) => (
                          <div key={ret.id} className="flex flex-wrap items-center justify-between gap-2">
                            <span>
                              Return <span className="font-mono text-[#1E1417]">{ret.id}</span>:{' '}
                              {ret.productTitle} (×{ret.qty})
                            </span>
                            <span className="font-medium text-[#1E1417]">
                              {ret.status} · {formatCurrency(ret.refundAmount)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="tabular-nums mt-3 flex flex-wrap justify-between gap-2 border-t border-[#ECCFD7] pt-3 text-sm font-semibold">
                      <span className="text-xs font-normal text-[#665156]">
                        {formatPaymentMethodLabel(order)} ({resolveOrderPaymentStatus(order)}) · Delivery:{' '}
                        {formatCurrency(order.shipping)}
                      </span>
                      <span>Total: {formatCurrency(order.total)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {returnModalOrder && onRequestReturn && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Request Return"
          onClick={() => setReturnModalOrder(null)}
        >
          <div
            className="w-full max-w-md border border-[#ECCFD7] bg-[#FCEEF2] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#ECCFD7] pb-3">
              <div>
                <h2 className="font-serif text-2xl font-normal">Request Return</h2>
                <p className="text-xs text-[#665156]">Order {returnModalOrder.id}</p>
              </div>
              <button
                type="button"
                onClick={() => setReturnModalOrder(null)}
                aria-label="Close return request modal"
                className="inline-flex h-9 w-9 items-center justify-center"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const item = returnModalOrder.items[returnItemIdx];
                if (!item) return;
                const qtyNum = Math.max(1, Math.min(item.qty, Number(returnQty) || 1));
                const ok = await onRequestReturn({
                  orderId: returnModalOrder.id,
                  customerName: returnModalOrder.customerName,
                  customerEmail: returnModalOrder.customerEmail,
                  productId: item.productId,
                  productTitle: item.title,
                  color: item.color,
                  size: item.size,
                  qty: qtyNum,
                  reason: returnReason.trim(),
                  status: 'Requested' as ReturnStatus,
                  refundAmount: Math.round(item.price * qtyNum * 100) / 100,
                  notes: returnNotes.trim() || undefined,
                });
                if (ok) setReturnModalOrder(null);
              }}
              className="mt-4 space-y-4"
            >
              <div>
                <label
                  htmlFor="cust-ret-item"
                  className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                >
                  Item to Return
                </label>
                <select
                  id="cust-ret-item"
                  value={returnItemIdx}
                  onChange={(e) => setReturnItemIdx(Number(e.target.value))}
                  className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                >
                  {returnModalOrder.items.map((it, i) => (
                    <option key={i} value={i}>
                      {it.title} ({it.color}, {it.size}) — {formatCurrency(it.price)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="cust-ret-qty"
                  className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                >
                  Quantity
                </label>
                <input
                  id="cust-ret-qty"
                  type="number"
                  min={1}
                  max={returnModalOrder.items[returnItemIdx]?.qty ?? 1}
                  value={returnQty}
                  onChange={(e) => setReturnQty(e.target.value)}
                  className="tabular-nums mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="cust-ret-reason"
                  className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                >
                  Reason for Return
                </label>
                <input
                  id="cust-ret-reason"
                  required
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="cust-ret-notes"
                  className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                >
                  Notes (Optional)
                </label>
                <textarea
                  id="cust-ret-notes"
                  rows={2}
                  value={returnNotes}
                  onChange={(e) => setReturnNotes(e.target.value)}
                  className="mt-1.5 w-full border border-[#ECCFD7] bg-[#FFF7F9] p-2.5 text-sm focus:border-[#1E1417] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-3 border-t border-[#ECCFD7] pt-4">
                <button
                  type="button"
                  onClick={() => setReturnModalOrder(null)}
                  className="h-10 border border-[#ECCFD7] bg-[#FFF7F9] px-5 text-xs font-medium tracking-[0.12em] uppercase"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-10 bg-[#1E1417] px-6 text-xs font-medium tracking-[0.14em] text-white uppercase hover:bg-[#3A272D]"
                >
                  Submit Return Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
