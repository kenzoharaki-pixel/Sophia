import React, { useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import type { CartItem, DeliverySettings, DiscountCode, Product } from '../types/store';
import { calculateCartTotals, formatCurrency, getEffectivePrice } from '../utils/commerce';
import { ProductImage } from './ProductImage';

interface CartDrawerProps {
  open: boolean;
  cart: CartItem[];
  products: Product[];
  activeDiscountCode: string | null;
  discounts: DiscountCode[];
  deliverySettings: DeliverySettings;
  onClose: () => void;
  onUpdateQty: (index: number, delta: number) => void;
  onRemoveItem: (index: number) => void;
  onApplyPromo: (code: string) => void;
  onCheckout: () => void;
  onExplore: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  cart,
  products,
  activeDiscountCode,
  discounts,
  deliverySettings,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onApplyPromo,
  onCheckout,
  onExplore,
}) => {
  const [promoInput, setPromoInput] = useState(activeDiscountCode || '');

  if (!open) return null;

  const totals = calculateCartTotals(
    cart,
    products,
    activeDiscountCode,
    discounts,
    deliverySettings
  );

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-[440px] flex-col border-l border-[#ECCFD7] bg-[#FCEEF2]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#ECCFD7] px-6 py-5">
          <div>
            <h2 className="font-serif text-2xl font-medium text-[#1E1417]">Shopping Bag</h2>
            <p className="tabular-nums text-[11px] tracking-[0.14em] text-[#665156] uppercase">
              {totals.itemCount} {totals.itemCount === 1 ? 'Item' : 'Items'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping bag"
            className="inline-flex h-10 w-10 items-center justify-center text-[#1E1417] hover:opacity-65"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-[#ECCFD7] bg-[#F8DCE4] px-6 py-3 text-xs text-[#1E1417]">
          <p className="tabular-nums">
            Standard delivery charge ({formatCurrency(totals.baseDeliveryCharge)}) is automatically
            included in your total. Regional rates apply at checkout.
          </p>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {cart.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-16 text-center">
              <p className="text-sm text-[#665156]">Your shopping bag is currently empty.</p>
              <button
                type="button"
                onClick={onExplore}
                className="mt-5 border border-[#1E1417] px-6 py-2.5 text-xs font-medium tracking-[0.14em] text-[#1E1417] uppercase hover:bg-[#1E1417] hover:text-white"
              >
                Explore New Arrivals
              </button>
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-[#ECCFD7]">
              {cart.map((item, idx) => {
                const product = products.find((p) => p.id === item.productId);
                if (!product) return null;
                const unitPrice = getEffectivePrice(product);
                return (
                  <div
                    key={`${item.productId}-${item.color}-${item.size}`}
                    className="grid grid-cols-[76px_1fr] gap-4 py-4 first:pt-0"
                  >
                    <div className="aspect-[3/4] overflow-hidden border border-[#ECCFD7] bg-[#F8DCE4]">
                      <ProductImage product={product} selectedColor={item.color} />
                    </div>
                    <div className="flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-sm font-medium text-[#1E1417]">
                            {product.title}
                          </span>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(idx)}
                            aria-label={`Remove ${product.title}`}
                            className="text-xs text-[#665156] hover:text-[#1E1417]"
                          >
                            Remove
                          </button>
                        </div>
                        <p className="mt-0.5 text-xs text-[#665156]">
                          {item.color} · Size {item.size}
                        </p>
                      </div>
                      <div className="mt-3 flex items-center justify-between">
                        <div className="inline-flex h-8 items-center border border-[#ECCFD7] bg-[#FFF7F9]">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(idx, -1)}
                            aria-label={`Decrease quantity for ${product.title}`}
                            className="flex h-full w-8 items-center justify-center hover:bg-[#F8DCE4]"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="tabular-nums min-w-7 text-center text-xs font-medium">
                            {item.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(idx, 1)}
                            aria-label={`Increase quantity for ${product.title}`}
                            className="flex h-full w-8 items-center justify-center hover:bg-[#F8DCE4]"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                        <span className="tabular-nums text-sm font-medium text-[#1E1417]">
                          {formatCurrency(unitPrice * item.qty)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {cart.length > 0 && (
          <div className="border-t border-[#ECCFD7] bg-[#FFF7F9] px-6 py-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onApplyPromo(promoInput);
              }}
              className="mb-4 flex gap-2"
            >
              <label htmlFor="cart-promo-code" className="sr-only">
                Promo code
              </label>
              <input
                id="cart-promo-code"
                type="text"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value)}
                placeholder="Promo code (e.g. SOPHIA15)"
                className="h-10 flex-1 border border-[#ECCFD7] bg-[#FCEEF2] px-3 text-xs uppercase focus:border-[#1E1417] focus:outline-none"
              />
              <button
                type="submit"
                className="h-10 border border-[#1E1417] px-4 text-xs font-medium tracking-[0.12em] uppercase hover:bg-[#1E1417] hover:text-white"
              >
                Apply
              </button>
            </form>

            <div className="tabular-nums space-y-1.5 text-sm">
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
                <span>Estimated Total</span>
                <span>{formatCurrency(totals.total)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onCheckout}
              className="mt-4 h-12 w-full bg-[#1E1417] text-xs font-medium tracking-[0.16em] text-white uppercase transition-colors hover:bg-[#3A272D]"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
