import React, { useEffect, useState } from 'react';
import { ChevronDown, Heart, Minus, Plus, X } from 'lucide-react';
import type { DeliverySettings, Product } from '../types/store';
import {
  formatCurrency,
  getEffectivePrice,
  getProductSizeOptions,
  resolveColorHex,
} from '../utils/commerce';
import { ProductCard } from './ProductCard';
import { ProductImage } from './ProductImage';

interface ProductDetailPageProps {
  product: Product | undefined;
  allProducts: Product[];
  wishlist: string[];
  deliverySettings: DeliverySettings;
  initialColor?: string;
  onNavigate: (hash: string) => void;
  onAddToCart: (productId: string, color: string, size: string, qty: number) => void;
  onToggleWishlist: (productId: string) => void;
}

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({
  product,
  allProducts,
  wishlist,
  deliverySettings,
  initialColor,
  onNavigate,
  onAddToCart,
  onToggleWishlist,
}) => {
  const resolvedInitialColor =
    initialColor && product?.colors.includes(initialColor)
      ? initialColor
      : product?.colors[0] || 'Obsidian';
  const [selectedColor, setSelectedColor] = useState(resolvedInitialColor);
  const [selectedSize, setSelectedSize] = useState(
    getProductSizeOptions(product?.sizes || [])[0] || 'F/S'
  );
  const [qty, setQty] = useState(1);
  const [angle, setAngle] = useState(0);
  const [openAccordion, setOpenAccordion] = useState<'composition' | 'shipping' | 'returns'>(
    'composition'
  );
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);

  useEffect(() => {
    if (product) {
      const nextColor =
        initialColor && product.colors.includes(initialColor)
          ? initialColor
          : product.colors[0] || 'Obsidian';
      setSelectedColor(nextColor);
      setSelectedSize(getProductSizeOptions(product.sizes)[0] || 'F/S');
      setQty(1);
      setAngle(0);
    }
  }, [product?.id, initialColor]);

  if (!product) {
    return (
      <div className="mx-auto max-w-[1360px] px-4 py-20 text-center sm:px-6">
        <h1 className="font-serif text-3xl text-[#1E1417]">Piece Not Found</h1>
        <p className="mt-2 text-sm text-[#665156]">
          This garment may have been moved from our archive.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('#/shop?cat=All')}
          className="mt-6 bg-[#1E1417] px-7 py-3 text-xs font-medium tracking-[0.14em] text-white uppercase"
        >
          Return to Collection
        </button>
      </div>
    );
  }

  const activePrice = getEffectivePrice(product);
  const onSale = product.salePrice !== null && product.salePrice < product.price;
  const isWished = wishlist.includes(product.id);
  const sizeOptions = getProductSizeOptions(product.sizes);
  const related = allProducts.filter((p) => p.id !== product.id).slice(0, 4);

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-6 text-xs tracking-[0.12em] text-[#665156] uppercase">
        <a
          href="#/home"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('#/home');
          }}
          className="hover:text-[#1E1417]"
        >
          Home
        </a>
        <span className="mx-2">/</span>
        <a
          href={`#/shop?cat=${encodeURIComponent(product.categories[0] || 'All')}`}
          onClick={(e) => {
            e.preventDefault();
            onNavigate(`#/shop?cat=${encodeURIComponent(product.categories[0] || 'All')}`);
          }}
          className="hover:text-[#1E1417]"
        >
          {product.categories[0] || 'Collection'}
        </a>
        <span className="mx-2">/</span>
        <span className="text-[#1E1417]">{product.title}</span>
      </nav>

      {/* Main PDP Split */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14">
        {/* Left Gallery */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[84px_1fr] lg:col-span-7">
          <div className="order-2 flex gap-3 sm:order-1 sm:flex-col">
            {[0, 1, 2, 3].map((idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setAngle(idx)}
                aria-label={`View angle ${idx + 1} of ${product.title}`}
                className={`aspect-[3/4] w-16 overflow-hidden border bg-[#F8DCE4] transition-opacity sm:w-full ${
                  angle === idx ? 'border-[#1E1417] opacity-100' : 'border-[#ECCFD7] opacity-65 hover:opacity-100'
                }`}
              >
                <ProductImage product={product} selectedColor={selectedColor} angle={idx} />
              </button>
            ))}
          </div>

          <div className="order-1 aspect-[3/4] overflow-hidden border border-[#ECCFD7] bg-[#F8DCE4] sm:order-2">
            <ProductImage product={product} selectedColor={selectedColor} angle={angle} />
          </div>
        </div>

        {/* Right Sticky Purchase Module */}
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-24">
            <p className="text-xs tracking-[0.14em] text-[#665156] uppercase">
              {product.categories.join(' · ')}
            </p>
            <h1 className="text-balance mt-2 font-serif text-3xl font-normal text-[#1E1417] sm:text-4xl">
              {product.title}
            </h1>

            <div className="mt-4 flex items-center justify-between border-b border-[#ECCFD7] pb-5">
              <div className="tabular-nums flex items-center gap-3 text-xl">
                {onSale ? (
                  <>
                    <span className="font-medium text-[#8C233B]">{formatCurrency(activePrice)}</span>
                    <span className="text-base text-[#8B7178] line-through">
                      {formatCurrency(product.price)}
                    </span>
                  </>
                ) : (
                  <span className="text-[#1E1417]">{formatCurrency(activePrice)}</span>
                )}
              </div>
              <span
                className={`text-xs font-medium tracking-[0.12em] uppercase ${
                  product.stock > 5
                    ? 'text-[#254E3A]'
                    : product.stock > 0
                      ? 'text-[#9C6B21]'
                      : 'text-[#8C233B]'
                }`}
              >
                {product.stock > 5
                  ? 'In Stock'
                  : product.stock > 0
                    ? `Only ${product.stock} Left`
                    : 'Sold Out'}
              </span>
            </div>

            <p className="mt-5 text-sm leading-relaxed text-[#665156]">{product.description}</p>

            {/* Color Selection */}
            <div className="mt-6">
              <p className="text-xs tracking-[0.14em] text-[#665156] uppercase">
                Color: <span className="font-medium text-[#1E1417]">{selectedColor}</span>
              </p>
              <div className="mt-2.5 flex flex-wrap gap-3">
                {product.colors.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setSelectedColor(c)}
                    aria-label={`Select color ${c}`}
                    aria-pressed={selectedColor === c}
                    title={c}
                    className={`h-6 w-6 rounded-full border border-black/20 transition-transform ${
                      selectedColor === c ? 'ring-1 ring-[#1E1417] ring-offset-2' : ''
                    }`}
                    style={{ backgroundColor: resolveColorHex(c, product.colorHexes) }}
                  />
                ))}
              </div>
            </div>

            {/* Size Selection */}
            <div className="mt-6">
              <div className="flex items-center justify-between">
                <span className="text-xs tracking-[0.14em] text-[#665156] uppercase">
                  Select Size
                </span>
                <button
                  type="button"
                  onClick={() => setSizeGuideOpen(true)}
                  className="text-xs text-[#1E1417] underline underline-offset-4 hover:opacity-70"
                >
                  Size Guide
                </button>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {sizeOptions.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setSelectedSize(sz)}
                    aria-pressed={selectedSize === sz}
                    className={`min-w-13 border px-4 py-2.5 text-xs font-medium transition-colors ${
                      selectedSize === sz
                        ? 'border-[#1E1417] bg-[#1E1417] text-white'
                        : 'border-[#ECCFD7] bg-[#FFF7F9] text-[#1E1417] hover:border-[#1E1417]'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>

            {/* Quantity + Add to Cart + Wishlist */}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <div className="inline-flex h-12 items-center border border-[#ECCFD7] bg-[#FFF7F9]">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="flex h-full w-10 items-center justify-center hover:bg-[#F8DCE4]"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="tabular-nums min-w-10 text-center text-sm font-medium">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(Math.max(1, product.stock), q + 1))}
                  aria-label="Increase quantity"
                  className="flex h-full w-10 items-center justify-center hover:bg-[#F8DCE4]"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={product.stock === 0}
                onClick={() => onAddToCart(product.id, selectedColor, selectedSize, qty)}
                className="h-12 flex-1 bg-[#1E1417] px-6 text-xs font-medium tracking-[0.15em] text-white uppercase whitespace-nowrap transition-colors hover:bg-[#3A272D] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {product.stock === 0 ? 'Out of Stock' : 'Add to Cart'}
              </button>

              <button
                type="button"
                onClick={() => onToggleWishlist(product.id)}
                aria-label={isWished ? 'Remove from wishlist' : 'Save to wishlist'}
                className="inline-flex h-12 w-12 items-center justify-center border border-[#ECCFD7] bg-[#FFF7F9] text-[#1E1417] hover:border-[#1E1417]"
              >
                <Heart
                  className={`h-4 w-4 ${isWished ? 'text-[#8C233B]' : ''}`}
                  fill={isWished ? 'currentColor' : 'none'}
                  strokeWidth={1.6}
                />
              </button>
            </div>

            {/* Accordion Specifications */}
            <div className="mt-8 border-t border-[#ECCFD7]">
              {[
                {
                  id: 'composition' as const,
                  title: 'Composition & Care',
                  body: `${product.composition} SKU: ${product.sku}.`,
                },
                {
                  id: 'shipping' as const,
                  title: 'Shipping & Delivery Charge',
                  body: `Standard delivery charge of ${formatCurrency(deliverySettings.deliveryCharge)} (or designated regional rate for Qatar and UAE) is automatically calculated in your checkout total. Cash on Delivery available at checkout.`,
                },
                {
                  id: 'returns' as const,
                  title: 'Returns & Exchanges',
                  body: 'Unworn pieces with original brand tags attached may be returned or exchanged within 30 days of delivery.',
                },
              ].map((sec) => {
                const isOpen = openAccordion === sec.id;
                return (
                  <div key={sec.id} className="border-b border-[#ECCFD7]">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() =>
                        setOpenAccordion(isOpen ? ('' as typeof openAccordion) : sec.id)
                      }
                      className="flex w-full items-center justify-between py-4 text-left text-xs font-medium tracking-[0.12em] uppercase"
                    >
                      <span>{sec.title}</span>
                      <ChevronDown
                        className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                      />
                    </button>
                    {isOpen && (
                      <p className="pb-4 text-sm leading-relaxed text-[#665156]">{sec.body}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Related Pieces */}
      <section className="mt-20 border-t border-[#ECCFD7] pt-12">
        <h2 className="font-serif text-3xl font-normal text-[#1E1417]">You May Also Like</h2>
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {related.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              isWished={wishlist.includes(p.id)}
              onNavigate={onNavigate}
              onToggleWishlist={onToggleWishlist}
              onQuickAdd={(pid, col, sz) => onAddToCart(pid, col, sz, 1)}
            />
          ))}
        </div>
      </section>

      {/* Size Guide Modal */}
      {sizeGuideOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="SOPHIA Size Guide"
          onClick={() => setSizeGuideOpen(false)}
        >
          <div
            className="w-full max-w-xl border border-[#ECCFD7] bg-[#FCEEF2] p-6 sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#ECCFD7] pb-4">
              <h2 className="font-serif text-2xl font-normal">SOPHIA Size Guide</h2>
              <button
                type="button"
                onClick={() => setSizeGuideOpen(false)}
                aria-label="Close size guide"
                className="inline-flex h-9 w-9 items-center justify-center"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-4 text-sm text-[#665156]">
              Garments are cut for a relaxed architectural drape. Body measurements are listed in
              centimeters.
            </p>
            <div className="mt-5 overflow-x-auto border border-[#ECCFD7] bg-[#FFF7F9]">
              <table className="tabular-nums w-full border-collapse text-left text-sm">
                <thead className="bg-[#F8DCE4] text-[11px] tracking-[0.12em] text-[#665156] uppercase">
                  <tr>
                    <th className="px-4 py-3">Size</th>
                    <th className="px-4 py-3">Chest (cm)</th>
                    <th className="px-4 py-3">Waist (cm)</th>
                    <th className="px-4 py-3">Hip (cm)</th>
                    <th className="px-4 py-3">US / EU</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECCFD7]">
                  <tr><td className="px-4 py-2.5 font-medium">XS</td><td className="px-4 py-2.5">82–86</td><td className="px-4 py-2.5">64–68</td><td className="px-4 py-2.5">90–94</td><td className="px-4 py-2.5">0–2 / 34</td></tr>
                  <tr><td className="px-4 py-2.5 font-medium">S</td><td className="px-4 py-2.5">87–91</td><td className="px-4 py-2.5">69–73</td><td className="px-4 py-2.5">95–99</td><td className="px-4 py-2.5">4–6 / 36</td></tr>
                  <tr><td className="px-4 py-2.5 font-medium">M</td><td className="px-4 py-2.5">92–96</td><td className="px-4 py-2.5">74–78</td><td className="px-4 py-2.5">100–104</td><td className="px-4 py-2.5">8–10 / 38–40</td></tr>
                  <tr><td className="px-4 py-2.5 font-medium">L</td><td className="px-4 py-2.5">97–103</td><td className="px-4 py-2.5">79–85</td><td className="px-4 py-2.5">105–111</td><td className="px-4 py-2.5">12–14 / 42</td></tr>
                  <tr><td className="px-4 py-2.5 font-medium">XL</td><td className="px-4 py-2.5">104–110</td><td className="px-4 py-2.5">86–92</td><td className="px-4 py-2.5">112–118</td><td className="px-4 py-2.5">16 / 44</td></tr>
                  <tr><td className="px-4 py-2.5 font-medium">F/S</td><td className="px-4 py-2.5">87–106</td><td className="px-4 py-2.5">69–88</td><td className="px-4 py-2.5">95–114</td><td className="px-4 py-2.5">Free Size (S–XL)</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
