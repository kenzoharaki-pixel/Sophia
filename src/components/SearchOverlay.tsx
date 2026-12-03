import React, { useState } from 'react';
import { Search, X } from 'lucide-react';
import type { Product } from '../types/store';
import { ProductCard } from './ProductCard';

interface SearchOverlayProps {
  open: boolean;
  products: Product[];
  wishlist: string[];
  onClose: () => void;
  onNavigate: (hash: string) => void;
  onToggleWishlist: (productId: string) => void;
  onQuickAdd: (productId: string, color: string, size: string) => void;
}

export const SearchOverlay: React.FC<SearchOverlayProps> = ({
  open,
  products,
  wishlist,
  onClose,
  onNavigate,
  onToggleWishlist,
  onQuickAdd,
}) => {
  const [query, setQuery] = useState('');

  if (!open) return null;

  const trimmed = query.trim().toLowerCase();
  const matches = trimmed
    ? products.filter((p) =>
        `${p.title} ${p.description} ${p.composition} ${p.categories.join(' ')}`
          .toLowerCase()
          .includes(trimmed)
      )
    : products.slice(0, 4);

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-[#FCEEF2]/98 px-4 py-10 backdrop-blur-md sm:px-6"
      role="dialog"
      aria-modal="true"
      aria-label="Search Catalog"
    >
      <div className="mx-auto max-w-[1200px]">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="inline-flex h-10 items-center gap-2 border border-[#ECCFD7] bg-[#FFF7F9] px-4 text-xs tracking-[0.12em] uppercase hover:border-[#1E1417]"
          >
            <span>Close</span>
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mx-auto mt-6 flex max-w-3xl items-center gap-4 border-b border-[#1E1417] pb-3">
          <Search className="h-6 w-6 text-[#665156]" strokeWidth={1.5} />
          <label htmlFor="global-search-input" className="sr-only">
            Search SOPHIA pieces
          </label>
          <input
            id="global-search-input"
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search coats, mulberry silk, cashmere, blazers..."
            className="w-full bg-transparent font-serif text-2xl text-[#1E1417] placeholder-[#8B7178] focus:outline-none sm:text-3xl"
          />
        </div>

        <div className="mt-10">
          <p className="mb-6 text-xs tracking-[0.14em] text-[#665156] uppercase">
            {trimmed ? `Results for "${query}" (${matches.length})` : 'Curated Highlights'}
          </p>
          {matches.length === 0 ? (
            <p className="py-12 text-center text-sm text-[#665156]">
              No pieces matched "{query}". Try searching for wool, silk, blazer, or tote.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {matches.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  isWished={wishlist.includes(p.id)}
                  onNavigate={(h) => {
                    onClose();
                    onNavigate(h);
                  }}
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
