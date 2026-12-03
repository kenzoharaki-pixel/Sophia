import React, { useState } from 'react';
import { COLOR_SWATCH_HEX, GARMENT_SILHOUETTES } from '../data/seedData';
import type {
  CategoryName,
  GarmentSilhouette,
  Product,
  ProductFilterOptions,
} from '../types/store';
import { filterAndSortProducts, formatCurrency, resolveColorHex } from '../utils/commerce';
import { ProductCard } from './ProductCard';

interface ShopPageProps {
  products: Product[];
  category: CategoryName;
  wishlist: string[];
  onNavigate: (hash: string) => void;
  onToggleWishlist: (productId: string) => void;
  onQuickAdd: (productId: string, color: string, size: string) => void;
}

const CATEGORIES: CategoryName[] = ['All', 'Women', 'Men', 'New Arrivals', 'Sale'];
const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'F/S', 'One Size', '38', '39', '40', '41', '42'];

export const ShopPage: React.FC<ShopPageProps> = ({
  products,
  category,
  wishlist,
  onNavigate,
  onToggleWishlist,
  onQuickAdd,
}) => {
  const [search, setSearch] = useState('');
  const [size, setSize] = useState('');
  const [color, setColor] = useState('');
  const [silhouette, setSilhouette] = useState<GarmentSilhouette | ''>('');
  const [maxPrice, setMaxPrice] = useState(600);
  const [sort, setSort] = useState<ProductFilterOptions['sort']>('featured');

  const filtered = filterAndSortProducts(products, {
    category,
    search,
    size,
    color,
    silhouette,
    maxPrice,
    sort,
  });

  const resetAll = () => {
    setSearch('');
    setSize('');
    setColor('');
    setSilhouette('');
    setMaxPrice(600);
    setSort('featured');
    onNavigate('#/shop?cat=All');
  };

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-[#ECCFD7] pb-6">
        <p className="text-xs tracking-[0.16em] text-[#665156] uppercase">Collection</p>
        <h1 className="mt-1 font-serif text-4xl font-normal text-[#1E1417]">
          {category === 'All' ? 'All Ready-to-Wear' : category}
        </h1>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[250px_1fr]">
        {/* Sidebar Filters */}
        <aside className="border-b border-[#ECCFD7] pb-6 lg:border-b-0 lg:border-r lg:pb-0 lg:pr-7">
          <div className="flex items-center justify-between border-b border-[#ECCFD7] pb-3">
            <span className="text-xs font-medium tracking-[0.14em] uppercase">Refine By</span>
            <button
              type="button"
              onClick={resetAll}
              className="text-xs text-[#665156] underline-offset-4 hover:text-[#1E1417] hover:underline"
            >
              Reset
            </button>
          </div>

          <div className="border-b border-[#ECCFD7] py-5">
            <label
              htmlFor="plp-keyword-search"
              className="block text-[11px] font-medium tracking-[0.14em] text-[#665156] uppercase"
            >
              Keyword
            </label>
            <input
              id="plp-keyword-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Wool, silk, blazer..."
              className="mt-2.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
            />
          </div>

          <div className="border-b border-[#ECCFD7] py-5">
            <p className="text-[11px] font-medium tracking-[0.14em] text-[#665156] uppercase">
              Size
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {SIZES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSize((prev) => (prev === s ? '' : s))}
                  className={`border px-3 py-1.5 text-xs transition-colors ${
                    size === s
                      ? 'border-[#1E1417] bg-[#1E1417] text-white'
                      : 'border-[#ECCFD7] bg-[#FFF7F9] text-[#1E1417] hover:border-[#1E1417]'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="border-b border-[#ECCFD7] py-5">
            <p className="text-[11px] font-medium tracking-[0.14em] text-[#665156] uppercase">
              Color
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {Array.from(
                new Set([
                  ...Object.keys(COLOR_SWATCH_HEX),
                  ...products.flatMap((p) => p.colors),
                ])
              ).map((c) => {
                const hexSource = products.find((p) => p.colorHexes?.[c])?.colorHexes;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor((prev) => (prev === c ? '' : c))}
                    className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 text-xs transition-colors ${
                      color === c
                        ? 'border-[#1E1417] bg-[#1E1417] text-white'
                        : 'border-[#ECCFD7] bg-[#FFF7F9] text-[#1E1417] hover:border-[#1E1417]'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-black/20"
                      style={{ backgroundColor: resolveColorHex(c, hexSource) }}
                      aria-hidden="true"
                    />
                    {c}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-b border-[#ECCFD7] py-5">
            <p className="text-[11px] font-medium tracking-[0.14em] text-[#665156] uppercase">
              Silhouette
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {GARMENT_SILHOUETTES.map((sil) => (
                <button
                  key={sil}
                  type="button"
                  onClick={() => setSilhouette((prev) => (prev === sil ? '' : sil))}
                  className={`border px-2.5 py-1.5 text-xs capitalize transition-colors ${
                    silhouette === sil
                      ? 'border-[#1E1417] bg-[#1E1417] text-white'
                      : 'border-[#ECCFD7] bg-[#FFF7F9] text-[#1E1417] hover:border-[#1E1417]'
                  }`}
                >
                  {sil}
                </button>
              ))}
            </div>
          </div>

          <div className="py-5">
            <div className="flex items-center justify-between text-[11px] font-medium tracking-[0.14em] text-[#665156] uppercase">
              <label htmlFor="plp-max-price">Max Price</label>
              <span className="tabular-nums text-[#1E1417]">{formatCurrency(maxPrice)}</span>
            </div>
            <input
              id="plp-max-price"
              type="range"
              min={20}
              max={600}
              step={20}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="mt-3 w-full accent-[#1E1417]"
            />
          </div>
        </aside>

        {/* Product Grid Area */}
        <div>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-1.5 bg-[#F8DCE4] p-1">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onNavigate(`#/shop?cat=${encodeURIComponent(cat)}`)}
                  className={`px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                    category === cat
                      ? 'bg-[#FFF7F9] text-[#1E1417] shadow-xs'
                      : 'text-[#665156] hover:text-[#1E1417]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-4">
              <span className="tabular-nums text-xs tracking-[0.12em] text-[#665156] uppercase">
                {filtered.length} {filtered.length === 1 ? 'Piece' : 'Pieces'}
              </span>
              <label htmlFor="plp-sort" className="sr-only">
                Sort products
              </label>
              <select
                id="plp-sort"
                value={sort}
                onChange={(e) => setSort(e.target.value as ProductFilterOptions['sort'])}
                className="h-10 border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-xs text-[#1E1417] focus:border-[#1E1417] focus:outline-none"
              >
                <option value="featured">Sort: Featured</option>
                <option value="newest">Sort: Newest</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
              </select>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="border border-[#ECCFD7] bg-[#FFF7F9] px-6 py-16 text-center">
              <p className="text-sm text-[#665156]">
                No pieces match your active filters.
              </p>
              <button
                type="button"
                onClick={resetAll}
                className="mt-5 border border-[#1E1417] px-6 py-2.5 text-xs font-medium tracking-[0.14em] uppercase hover:bg-[#1E1417] hover:text-white"
              >
                Clear All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  isWished={wishlist.includes(p.id)}
                  preferredColor={color || undefined}
                  onNavigate={onNavigate}
                  onToggleWishlist={onToggleWishlist}
                  onQuickAdd={onQuickAdd}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
