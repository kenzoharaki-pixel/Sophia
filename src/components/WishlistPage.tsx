import React from 'react';
import type { Product } from '../types/store';
import { ProductCard } from './ProductCard';

interface WishlistPageProps {
  products: Product[];
  wishlist: string[];
  onNavigate: (hash: string) => void;
  onToggleWishlist: (productId: string) => void;
  onQuickAdd: (productId: string, color: string, size: string) => void;
}

export const WishlistPage: React.FC<WishlistPageProps> = ({
  products,
  wishlist,
  onNavigate,
  onToggleWishlist,
  onQuickAdd,
}) => {
  const saved = products.filter((p) => wishlist.includes(p.id));

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-[#ECCFD7] pb-6">
        <p className="text-xs tracking-[0.16em] text-[#665156] uppercase">Saved Pieces</p>
        <h1 className="mt-1 font-serif text-4xl font-normal text-[#1E1417]">
          Wishlist ({saved.length})
        </h1>
      </div>

      {saved.length === 0 ? (
        <div className="mt-10 border border-[#ECCFD7] bg-[#FFF7F9] px-6 py-16 text-center">
          <p className="text-sm text-[#665156]">You have not saved any pieces yet.</p>
          <button
            type="button"
            onClick={() => onNavigate('#/shop?cat=All')}
            className="mt-5 bg-[#1E1417] px-7 py-3 text-xs font-medium tracking-[0.15em] text-white uppercase hover:bg-[#3A272D]"
          >
            Discover Collection
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {saved.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              isWished={true}
              onNavigate={onNavigate}
              onToggleWishlist={onToggleWishlist}
              onQuickAdd={onQuickAdd}
            />
          ))}
        </div>
      )}
    </div>
  );
};
