import React, { useEffect, useState } from 'react';
import { Heart } from 'lucide-react';
import type { Product } from '../types/store';
import {
  formatCurrency,
  getEffectivePrice,
  getProductSizeOptions,
  resolveColorHex,
} from '../utils/commerce';
import { ProductImage } from './ProductImage';

interface ProductCardProps {
  product: Product;
  isWished: boolean;
  preferredColor?: string;
  onNavigate: (hash: string) => void;
  onToggleWishlist: (productId: string) => void;
  onQuickAdd: (productId: string, color: string, size: string) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  isWished,
  preferredColor,
  onNavigate,
  onToggleWishlist,
  onQuickAdd,
}) => {
  const [selectedColor, setSelectedColor] = useState(() => {
    if (preferredColor && product.colors.includes(preferredColor)) {
      return preferredColor;
    }
    return product.colors[0] || 'Obsidian';
  });

  useEffect(() => {
    if (preferredColor && product.colors.includes(preferredColor)) {
      setSelectedColor(preferredColor);
    }
  }, [preferredColor, product.colors]);

  useEffect(() => {
    if (!product.colors.includes(selectedColor)) {
      setSelectedColor(product.colors[0] || 'Obsidian');
    }
  }, [product.colors, selectedColor]);

  const activePrice = getEffectivePrice(product);
  const onSale = product.salePrice !== null && product.salePrice < product.price;
  const isNew = product.categories.includes('New Arrivals');
  const sizeOptions = getProductSizeOptions(product.sizes);
  const productDetailHash = `#/product/${product.id}?color=${encodeURIComponent(selectedColor)}`;

  return (
    <article className="group flex flex-col">
      <div className="relative aspect-[3/4] overflow-hidden border border-[#ECCFD7] bg-[#F8DCE4]">
        <a
          href={productDetailHash}
          onClick={(e) => {
            e.preventDefault();
            onNavigate(productDetailHash);
          }}
          className="block h-full w-full"
          aria-label={`View ${product.title}`}
        >
          <ProductImage
            product={product}
            selectedColor={selectedColor}
            className="group-hover:scale-[1.03]"
          />
        </a>

        {/* Minimal single text marker (zero pill cluster spam) */}
        {(onSale || isNew || product.stock === 0) && (
          <span
            className={`pointer-events-none absolute left-3 top-3 px-2 py-0.5 text-[10px] font-medium tracking-[0.14em] uppercase ${
              product.stock === 0
                ? 'bg-[#1E1417] text-white'
                : onSale
                  ? 'bg-[#8C233B] text-white'
                  : 'bg-[#FCEEF2]/92 text-[#1E1417]'
            }`}
          >
            {product.stock === 0 ? 'Sold Out' : onSale ? 'Archive Sale' : 'New'}
          </span>
        )}

        <button
          type="button"
          onClick={() => onToggleWishlist(product.id)}
          aria-label={isWished ? `Remove ${product.title} from wishlist` : `Save ${product.title} to wishlist`}
          className={`absolute right-3 top-3 flex h-9 w-9 items-center justify-center border border-[#ECCFD7] bg-[#FCEEF2]/92 transition-colors ${
            isWished ? 'text-[#8C233B]' : 'text-[#1E1417] hover:bg-[#FFF7F9]'
          }`}
        >
          <Heart className="h-4 w-4" fill={isWished ? 'currentColor' : 'none'} strokeWidth={1.6} />
        </button>

        {product.stock > 0 && (
          <div className="absolute inset-x-0 bottom-0 translate-y-full border-t border-[#ECCFD7] bg-[#FCEEF2]/95 px-3 py-2.5 transition-transform duration-200 group-hover:translate-y-0 group-focus-within:translate-y-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] tracking-[0.14em] text-[#665156] uppercase">
                Quick Add
              </span>
              <div className="flex flex-wrap gap-1">
                {sizeOptions.map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => onQuickAdd(product.id, selectedColor, size)}
                    aria-label={`Quick add ${product.title} size ${size}`}
                    className="border border-[#ECCFD7] bg-[#FFF7F9] px-2 py-0.5 text-[11px] font-medium text-[#1E1417] transition-colors hover:border-[#1E1417] hover:bg-[#1E1417] hover:text-white"
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="mt-3.5 flex flex-1 flex-col gap-1">
        <div className="text-[11px] tracking-[0.12em] text-[#665156] uppercase">
          {product.categories.join(' · ')}
        </div>
        <a
          href={productDetailHash}
          onClick={(e) => {
            e.preventDefault();
            onNavigate(productDetailHash);
          }}
          className="text-[15px] font-medium text-[#1E1417] hover:underline"
        >
          {product.title}
        </a>
        <div className="tabular-nums flex items-center gap-2 text-sm">
          {onSale ? (
            <>
              <span className="font-medium text-[#8C233B]">{formatCurrency(activePrice)}</span>
              <span className="text-[#8B7178] line-through">{formatCurrency(product.price)}</span>
            </>
          ) : (
            <span className="text-[#1E1417]">{formatCurrency(activePrice)}</span>
          )}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          {product.colors.map((color) => (
            <button
              key={color}
              type="button"
              onClick={() => setSelectedColor(color)}
              aria-label={`Select color ${color} for ${product.title}`}
              aria-pressed={selectedColor === color}
              title={color}
              className={`h-4 w-4 rounded-full border border-black/25 transition-transform ${
                selectedColor === color ? 'scale-110 ring-1 ring-[#1E1417] ring-offset-2' : 'hover:scale-110'
              }`}
              style={{ backgroundColor: resolveColorHex(color, product.colorHexes) }}
            />
          ))}
          <span className="ml-1 text-[11px] text-[#665156]">{selectedColor}</span>
        </div>
      </div>
    </article>
  );
};
