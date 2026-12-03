import React, { useEffect, useState } from 'react';
import { Banknote, Pencil, Printer, ShieldCheck, Truck } from 'lucide-react';
import { QATAR_LOCATIONS, UAE_LOCATIONS } from '../data/seedData';
import type {
  CartItem,
  CheckoutFormInput,
  DeliverySettings,
  DiscountCode,
  Order,
  Product,
  User,
} from '../types/store';
import {
  calculateCartTotals,
  formatCurrency,
  formatPaymentMethodLabel,
  getEffectivePrice,
  validateCheckoutForm,
} from '../utils/commerce';

interface CheckoutPageProps {
  cart: CartItem[];
  products: Product[];
  discounts: DiscountCode[];
  activeDiscountCode: string | null;
  deliverySettings: DeliverySettings;
  codNote?: string;
  isAdminSignedIn?: boolean;
  onSaveCodNote?: (nextNote: string) => Promise<boolean>;
  currentUser: User | null;
  onApplyPromo: (code: string) => void;
  onSubmitOrder: (form: CheckoutFormInput) => Promise<Order | null>;
  onPrintReceipt: (order: Order) => void;
  onNavigate: (hash: string) => void;
}

export const CheckoutPage: React.FC<CheckoutPageProps> = ({
  cart,
  products,
  discounts,
  activeDiscountCode,
  deliverySettings,
  codNote = '',
  isAdminSignedIn = false,
  onSaveCodNote,
  currentUser,
  onApplyPromo,
  onSubmitOrder,
  onPrintReceipt,
  onNavigate,
}) => {
  const [form, setForm] = useState<CheckoutFormInput>({
    name: currentUser?.name || '',
    email: currentUser?.email || '',
    phone: '',
    street: currentUser?.address || '',
    city: currentUser?.city || '',
    deliveryLocation: '',
    zip: currentUser?.zip || '',
    country: currentUser?.country || 'United States',
    paymentMethod: 'cod',
  });
  const [promoInput, setPromoInput] = useState(activeDiscountCode || '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [editingNote, setEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState(codNote);
  const [savingNote, setSavingNote] = useState(false);

  useEffect(() => {
    setNoteDraft(codNote);
  }, [codNote]);

  if (confirmedOrder) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
        <p className="text-xs font-medium tracking-[0.16em] text-[#254E3A] uppercase">
          Order Confirmed
        </p>
        <h1 className="mt-2 font-serif text-4xl font-normal text-[#1E1417]">
          Thank you, {confirmedOrder.customerName}
        </h1>
        <p className="mt-3 text-sm text-[#665156]">
          Your order <span className="font-mono font-medium text-[#1E1417]">{confirmedOrder.id}</span> has
          been received by the SOPHIA team. Confirmation sent to{' '}
          <span className="text-[#1E1417]">{confirmedOrder.customerEmail}</span>.
        </p>

        <div className="mt-8 border border-[#ECCFD7] bg-[#FFF7F9] p-6 text-left">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ECCFD7] pb-3 text-sm">
            <span className="font-mono font-medium">{confirmedOrder.id}</span>
            <span className="text-xs font-medium tracking-[0.12em] text-[#254E3A] uppercase">
              Status: {confirmedOrder.status}
            </span>
          </div>
          <div className="mt-3 space-y-1 text-xs text-[#665156]">
            <p>Shipping to: {confirmedOrder.shippingAddress}</p>
            <p>
              Payment Method:{' '}
              <span className="font-medium text-[#1E1417]">
                {formatPaymentMethodLabel(confirmedOrder)}
              </span>
            </p>
          </div>
          <div className="mt-4 space-y-2 border-t border-[#ECCFD7] pt-4 text-sm">
            {confirmedOrder.items.map((item, i) => (
              <div key={i} className="tabular-nums flex justify-between">
                <span>
                  {item.title} ({item.color}, {item.size}) × {item.qty}
                </span>
                <span>{formatCurrency(item.price * item.qty)}</span>
              </div>
            ))}
            {confirmedOrder.discount > 0 && (
              <div className="tabular-nums flex justify-between text-[#254E3A]">
                <span>Discount ({confirmedOrder.discountCode})</span>
                <span>-{formatCurrency(confirmedOrder.discount)}</span>
              </div>
            )}
            <div className="tabular-nums flex justify-between text-[#665156]">
              <span>Delivery Charge</span>
              <span className="text-[#1E1417]">{formatCurrency(confirmedOrder.shipping)}</span>
            </div>
            <div className="tabular-nums flex justify-between border-t border-[#ECCFD7] pt-3 font-semibold">
              <span>
                {confirmedOrder.paymentMethod === 'cod' ? 'Total Due on Delivery' : 'Total Paid'}
              </span>
              <span>{formatCurrency(confirmedOrder.total)}</span>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => onPrintReceipt(confirmedOrder)}
            className="inline-flex h-11 items-center gap-2 bg-[#1E1417] px-7 text-xs font-medium tracking-[0.15em] text-white uppercase hover:bg-[#3A272D]"
          >
            <Printer className="h-4 w-4" />
            Print Receipt
          </button>
          <button
            type="button"
            onClick={() => onNavigate(`#/account?track=${encodeURIComponent(confirmedOrder.id)}`)}
            className="h-11 border border-[#1E1417] px-7 text-xs font-medium tracking-[0.15em] text-[#1E1417] uppercase hover:bg-[#1E1417] hover:text-white"
          >
            Track Order
          </button>
          <button
            type="button"
            onClick={() => onNavigate('#/home')}
            className="h-11 border border-[#ECCFD7] bg-[#FFF7F9] px-7 text-xs font-medium tracking-[0.15em] text-[#1E1417] uppercase hover:border-[#1E1417]"
          >
            Continue Shopping
          </button>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center sm:px-6">
        <h1 className="font-serif text-3xl font-normal text-[#1E1417]">Your Bag is Empty</h1>
        <p className="mt-2 text-sm text-[#665156]">
          Select pieces from our collection before proceeding to checkout.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('#/shop?cat=All')}
          className="mt-6 h-11 bg-[#1E1417] px-7 text-xs font-medium tracking-[0.15em] text-white uppercase"
        >
          Return to Shop
        </button>
      </div>
    );
  }

  const totals = calculateCartTotals(
    cart,
    products,
    activeDiscountCode,
    discounts,
    deliverySettings,
    { country: form.country, location: form.deliveryLocation || form.city }
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validateCheckoutForm(form);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setSubmitting(true);
    const created = await onSubmitOrder(form);
    setSubmitting(false);
    if (created) {
      setConfirmedOrder(created);
    }
  };

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-[#ECCFD7] pb-6">
        <p className="flex items-center gap-1.5 text-xs tracking-[0.16em] text-[#665156] uppercase">
          <ShieldCheck className="h-3.5 w-3.5" />
          Cash on Delivery Checkout
        </p>
        <h1 className="mt-1 font-serif text-4xl font-normal text-[#1E1417]">
          Complete Your Order
        </h1>
      </div>

      <form onSubmit={handleSubmit} noValidate className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          {/* 1. Client Contact */}
          <section className="border border-[#ECCFD7] bg-[#FFF7F9] p-6">
            <h2 className="border-b border-[#ECCFD7] pb-3 font-serif text-2xl font-normal">
              1. Client Contact
            </h2>
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="chk-name" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
                  Full Name *
                </label>
                <input
                  id="chk-name"
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Claire Vance"
                  className="mt-1.5 h-11 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                />
                {errors.name && <p className="mt-1 text-xs text-[#8C233B]">{errors.name}</p>}
              </div>

              <div>
                <label htmlFor="chk-email" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
                  Email Address *
                </label>
                <input
                  id="chk-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="client@example.com"
                  className="mt-1.5 h-11 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                />
                {errors.email && <p className="mt-1 text-xs text-[#8C233B]">{errors.email}</p>}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="chk-phone" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
                  Phone Number *
                </label>
                <input
                  id="chk-phone"
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+1 (212) 555-0194"
                  className="mt-1.5 h-11 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                />
                {errors.phone && <p className="mt-1 text-xs text-[#8C233B]">{errors.phone}</p>}
              </div>
            </div>
          </section>

          {/* 2. Shipping Address */}
          <section className="border border-[#ECCFD7] bg-[#FFF7F9] p-6">
            <h2 className="border-b border-[#ECCFD7] pb-3 font-serif text-2xl font-normal">
              2. Shipping Address
            </h2>
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="chk-street" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
                  Street Address *
                </label>
                <input
                  id="chk-street"
                  type="text"
                  value={form.street}
                  onChange={(e) => setForm({ ...form, street: e.target.value })}
                  placeholder="418 Mercer St, Suite 4B"
                  className="mt-1.5 h-11 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                />
                {errors.street && <p className="mt-1 text-xs text-[#8C233B]">{errors.street}</p>}
              </div>

              <div>
                <label htmlFor="chk-city" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
                  City *
                </label>
                <input
                  id="chk-city"
                  type="text"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="New York"
                  className="mt-1.5 h-11 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                />
                {errors.city && <p className="mt-1 text-xs text-[#8C233B]">{errors.city}</p>}
              </div>

              <div>
                <label htmlFor="chk-zip" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
                  Postal / ZIP Code *
                </label>
                <input
                  id="chk-zip"
                  type="text"
                  value={form.zip}
                  onChange={(e) => setForm({ ...form, zip: e.target.value })}
                  placeholder="10013"
                  className="mt-1.5 h-11 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                />
                {errors.zip && <p className="mt-1 text-xs text-[#8C233B]">{errors.zip}</p>}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="chk-country" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
                  Country *
                </label>
                <select
                  id="chk-country"
                  value={form.country}
                  onChange={(e) => {
                    const nextCountry = e.target.value;
                    if (nextCountry === 'Qatar') {
                      const qatarKeys = Array.from(
                        new Set([
                          ...QATAR_LOCATIONS,
                          ...Object.keys(deliverySettings.qatarLocationCharges || {}),
                        ])
                      );
                      const firstQatar = qatarKeys[0] || 'Doha';
                      setForm({
                        ...form,
                        country: nextCountry,
                        deliveryLocation: firstQatar,
                        city: firstQatar,
                      });
                    } else if (nextCountry === 'United Arab Emirates') {
                      const uaeKeys = Array.from(
                        new Set([
                          ...UAE_LOCATIONS,
                          ...Object.keys(deliverySettings.uaeLocationCharges || {}),
                        ])
                      );
                      const firstUae = uaeKeys[0] || 'Dubai';
                      setForm({
                        ...form,
                        country: nextCountry,
                        deliveryLocation: firstUae,
                        city: firstUae,
                      });
                    } else {
                      setForm({ ...form, country: nextCountry, deliveryLocation: '' });
                    }
                  }}
                  className="mt-1.5 h-11 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                >
                  <option value="Qatar">Qatar</option>
                  <option value="United Arab Emirates">United Arab Emirates</option>
                  {Object.keys(deliverySettings.customLocationCharges || {})
                    .filter(
                      (loc) =>
                        ![
                          'Qatar',
                          'United Arab Emirates',
                          'United States',
                          'United Kingdom',
                          'France',
                          'Japan',
                          'Canada',
                        ].includes(loc)
                    )
                    .map((customLoc) => (
                      <option key={customLoc} value={customLoc}>
                        {customLoc} —{' '}
                        {formatCurrency(
                          deliverySettings.customLocationCharges?.[customLoc] ??
                            deliverySettings.deliveryCharge
                        )}
                      </option>
                    ))}
                  <option value="United States">United States</option>
                  <option value="United Kingdom">United Kingdom</option>
                  <option value="France">France</option>
                  <option value="Japan">Japan</option>
                  <option value="Canada">Canada</option>
                </select>
              </div>

              {form.country === 'Qatar' && (
                <div className="sm:col-span-2">
                  <label htmlFor="chk-qatar-location" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
                    Qatar Delivery Location *
                  </label>
                  <select
                    id="chk-qatar-location"
                    value={form.deliveryLocation || 'Doha'}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        deliveryLocation: e.target.value,
                        city: e.target.value,
                      })
                    }
                    className="mt-1.5 h-11 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                  >
                    {Array.from(
                      new Set([
                        ...QATAR_LOCATIONS,
                        ...Object.keys(deliverySettings.qatarLocationCharges || {}),
                      ])
                    ).map((loc) => (
                      <option key={loc} value={loc}>
                        {loc} — {formatCurrency(deliverySettings.qatarLocationCharges?.[loc] ?? 0)}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {form.country === 'United Arab Emirates' && (
                <div className="sm:col-span-2">
                  <label htmlFor="chk-uae-location" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
                    UAE Emirate / Location *
                  </label>
                  <select
                    id="chk-uae-location"
                    value={form.deliveryLocation || 'Dubai'}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        deliveryLocation: e.target.value,
                        city: e.target.value,
                      })
                    }
                    className="mt-1.5 h-11 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                  >
                    {Array.from(
                      new Set([
                        ...UAE_LOCATIONS,
                        ...Object.keys(deliverySettings.uaeLocationCharges || {}),
                      ])
                    ).map((emirate) => (
                      <option key={emirate} value={emirate}>
                        {emirate} —{' '}
                        {formatCurrency(
                          deliverySettings.uaeLocationCharges?.[emirate] ??
                            deliverySettings.uaeDeliveryCharge
                        )}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </section>

          {/* 3. Payment Method & Delivery Charge */}
          <section className="border border-[#ECCFD7] bg-[#FFF7F9] p-6">
            <h2 className="border-b border-[#ECCFD7] pb-3 font-serif text-2xl font-normal">
              3. Payment Method & Delivery Charge
            </h2>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <div className="inline-flex shrink-0 items-center gap-2 border border-[#1E1417] bg-[#1E1417] px-4 py-2.5 text-xs font-medium tracking-[0.1em] text-white uppercase">
                <Banknote className="h-3.5 w-3.5" />
                Cash on Delivery
              </div>

              {!editingNote ? (
                <div className="flex flex-1 flex-wrap items-center gap-2">
                  {codNote.trim() && (
                    <div
                      data-testid="cod-note-display"
                      className="border border-[#ECCFD7] bg-[#FCEEF2] px-3.5 py-2 text-xs leading-relaxed text-[#665156]"
                    >
                      <span className="font-semibold tracking-[0.06em] text-[#1E1417] uppercase">
                        Note:
                      </span>{' '}
                      <span>{codNote}</span>
                    </div>
                  )}
                  {isAdminSignedIn && onSaveCodNote && (
                    <button
                      type="button"
                      onClick={() => {
                        setNoteDraft(codNote);
                        setEditingNote(true);
                      }}
                      className="inline-flex h-9 items-center gap-1.5 border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-[11px] font-medium tracking-[0.1em] text-[#1E1417] uppercase hover:border-[#1E1417]"
                    >
                      <Pencil className="h-3 w-3" />
                      {codNote.trim() ? 'Edit Note' : 'Add Note'}
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex flex-1 flex-wrap items-center gap-2">
                  <label htmlFor="chk-cod-note-input" className="sr-only">
                    Cash on Delivery Note
                  </label>
                  <input
                    id="chk-cod-note-input"
                    type="text"
                    maxLength={280}
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    placeholder="Enter note beside Cash on Delivery button..."
                    className="h-9 min-w-[220px] flex-1 border border-[#1E1417] bg-[#FCEEF2] px-3 text-xs text-[#1E1417] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={savingNote}
                    onClick={async () => {
                      if (!onSaveCodNote) return;
                      setSavingNote(true);
                      const ok = await onSaveCodNote(noteDraft);
                      setSavingNote(false);
                      if (ok) setEditingNote(false);
                    }}
                    className="h-9 bg-[#1E1417] px-3.5 text-[11px] font-medium tracking-[0.1em] text-white uppercase hover:bg-[#3A272D] disabled:opacity-60"
                  >
                    {savingNote ? 'Saving...' : 'Save Note'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNoteDraft(codNote);
                      setEditingNote(false);
                    }}
                    className="h-9 border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-[11px] font-medium tracking-[0.1em] text-[#665156] uppercase hover:border-[#1E1417]"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>

            {/* Active Delivery Charge Notice */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border border-[#ECCFD7] bg-[#FCEEF2] px-4 py-3 text-xs">
              <div className="flex items-center gap-2 text-[#1E1417]">
                <Truck className="h-4 w-4 text-[#665156]" />
                <span>
                  <strong className="font-medium">Delivery Charge:</strong> Auto-computed for{' '}
                  {form.deliveryLocation || form.city || form.country} and included in total
                </span>
              </div>
              <span className="tabular-nums font-semibold text-[#1E1417]">
                {formatCurrency(totals.shipping)}
              </span>
            </div>

            <div className="mt-5 border border-[#ECCFD7] bg-[#FCEEF2] p-4 text-sm text-[#665156]">
              <p className="font-medium text-[#1E1417]">Pay in Cash Upon Delivery</p>
              <p className="mt-1 leading-relaxed">
                Settle your order total of{' '}
                <strong className="tabular-nums text-[#1E1417]">
                  {formatCurrency(totals.total)}
                </strong>{' '}
                (including{' '}
                <strong className="tabular-nums text-[#1E1417]">
                  {`${formatCurrency(totals.shipping)} delivery charge`}
                </strong>
                ) directly in cash to our courier upon arrival.
              </p>
            </div>
          </section>
        </div>

        {/* Sticky Order Summary */}
        <aside className="lg:col-span-5">
          <div className="border border-[#ECCFD7] bg-[#FFF7F9] p-6 lg:sticky lg:top-24">
            <h2 className="border-b border-[#ECCFD7] pb-3 font-serif text-2xl font-normal">
              Order Summary
            </h2>

            <div className="mt-4 space-y-3">
              {cart.map((item) => {
                const product = products.find((p) => p.id === item.productId);
                if (!product) return null;
                const price = getEffectivePrice(product);
                return (
                  <div
                    key={`${item.productId}-${item.color}-${item.size}`}
                    className="flex justify-between gap-3 text-sm"
                  >
                    <div>
                      <p className="font-medium text-[#1E1417]">
                        {product.title} × {item.qty}
                      </p>
                      <p className="text-xs text-[#665156]">
                        {item.color} · Size {item.size}
                      </p>
                    </div>
                    <span className="tabular-nums text-[#1E1417]">
                      {formatCurrency(price * item.qty)}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 flex gap-2 border-t border-[#ECCFD7] pt-4">
              <label htmlFor="chk-promo" className="sr-only">
                Promo code
              </label>
              <input
                id="chk-promo"
                type="text"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value)}
                placeholder="Promo code (SOPHIA15)"
                className="h-10 flex-1 border border-[#ECCFD7] bg-[#FCEEF2] px-3 text-xs uppercase focus:border-[#1E1417] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => onApplyPromo(promoInput)}
                className="h-10 border border-[#1E1417] px-4 text-xs font-medium tracking-[0.12em] uppercase hover:bg-[#1E1417] hover:text-white"
              >
                Apply
              </button>
            </div>

            <div className="tabular-nums mt-5 space-y-2 border-t border-[#ECCFD7] pt-4 text-sm">
              <div className="flex justify-between text-[#665156]">
                <span>Subtotal</span>
                <span className="text-[#1E1417]">{formatCurrency(totals.subtotal)}</span>
              </div>
              {totals.discountAmt > 0 && (
                <div className="flex justify-between text-[#254E3A]">
                  <span>Discount ({totals.appliedDiscountCode})</span>
                  <span>-{formatCurrency(totals.discountAmt)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#665156]">
                <span>Delivery Charge</span>
                <span className="text-[#1E1417]">{formatCurrency(totals.shipping)}</span>
              </div>
              <div className="flex justify-between border-t border-[#ECCFD7] pt-3 text-base font-semibold text-[#1E1417]">
                <span>Total on Delivery</span>
                <span>{formatCurrency(totals.total)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-6 h-12 w-full bg-[#1E1417] text-xs font-medium tracking-[0.16em] text-white uppercase transition-colors hover:bg-[#3A272D] disabled:opacity-60"
            >
              {submitting
                ? 'Placing Order...'
                : `Confirm Cash on Delivery · ${formatCurrency(totals.total)}`}
            </button>
          </div>
        </aside>
      </form>
    </div>
  );
};
