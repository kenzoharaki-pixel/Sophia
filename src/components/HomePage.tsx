import React from 'react';
import { ArrowRight } from 'lucide-react';
import { DEFAULT_SITE_LOGO } from '../data/seedData';
import type { CmsContent, Product } from '../types/store';
import { resolveSiteDisplayPhotos } from '../utils/commerce';
import { ProductCard } from './ProductCard';

interface HomePageProps {
  cms: CmsContent;
  products: Product[];
  wishlist: string[];
  onNavigate: (hash: string) => void;
  onToggleWishlist: (productId: string) => void;
  onQuickAdd: (productId: string, color: string, size: string) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  cms,
  products,
  wishlist,
  onNavigate,
  onToggleWishlist,
  onQuickAdd,
}) => {
  const bestsellers = products.filter((p) => p.bestseller).slice(0, 4);
  const displayPhotos = resolveSiteDisplayPhotos(cms);
  const isDefaultEmblem = displayPhotos.heroPhoto === DEFAULT_SITE_LOGO;

  const featuredCollections = [
    {
      name: 'Women',
      subtitle: 'Tailoring & Silk',
      hash: '#/shop?cat=Women',
      image: displayPhotos.collectionWomenPhoto,
    },
    {
      name: 'Men',
      subtitle: 'Modern Menswear',
      hash: '#/shop?cat=Men',
      image: displayPhotos.collectionMenPhoto,
    },
    {
      name: 'New Arrivals',
      subtitle: 'Seasonal Releases',
      hash: '#/shop?cat=New Arrivals',
      image: displayPhotos.collectionNewArrivalsPhoto,
    },
    {
      name: 'Archive Sale',
      subtitle: 'Selected Editions',
      hash: '#/shop?cat=Sale',
      image: displayPhotos.collectionSalePhoto,
    },
  ];

  const handleLink = (e: React.MouseEvent, hash: string) => {
    e.preventDefault();
    onNavigate(hash);
  };

  return (
    <div>
      {/* 1. Hero Campaign Split */}
      <section className="border-b border-[#ECCFD7] bg-[#FCEEF2]">
        <div className="mx-auto grid max-w-[1360px] grid-cols-1 items-stretch lg:grid-cols-12">
          <div className="flex flex-col justify-center px-4 py-14 sm:px-6 lg:col-span-6 lg:py-24 lg:pl-8 lg:pr-12">
            <p className="text-xs font-medium tracking-[0.18em] text-[#665156] uppercase">
              {cms.heroEyebrow}
            </p>
            <h1 className="text-balance mt-4 font-serif text-4xl font-normal leading-[1.06] tracking-tight text-[#1E1417] sm:text-5xl lg:text-6xl">
              {cms.heroTitle}
            </h1>
            <p className="mt-5 max-w-md text-base leading-relaxed text-[#665156]">
              {cms.heroSubtitle}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <a
                href="#/shop?cat=Women"
                onClick={(e) => handleLink(e, '#/shop?cat=Women')}
                className="inline-flex h-12 items-center justify-center bg-[#1E1417] px-7 text-xs font-medium tracking-[0.15em] text-white uppercase whitespace-nowrap shrink-0 transition-colors hover:bg-[#3A272D]"
              >
                Shop Women
              </a>
              <a
                href="#/shop?cat=Men"
                onClick={(e) => handleLink(e, '#/shop?cat=Men')}
                className="inline-flex h-12 items-center justify-center border border-[#1E1417] bg-transparent px-7 text-xs font-medium tracking-[0.15em] text-[#1E1417] uppercase whitespace-nowrap shrink-0 transition-colors hover:bg-[#1E1417] hover:text-white"
              >
                Shop Men
              </a>
              <a
                href="#/shop?cat=New Arrivals"
                onClick={(e) => handleLink(e, '#/shop?cat=New Arrivals')}
                className="inline-flex h-12 items-center gap-1.5 px-3 text-xs font-medium tracking-[0.14em] text-[#1E1417] uppercase underline-offset-4 hover:underline whitespace-nowrap shrink-0"
              >
                New Arrivals
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          <div
            className={`relative flex min-h-[380px] items-center justify-center overflow-hidden border-t border-[#ECCFD7] lg:col-span-6 lg:border-l lg:border-t-0 ${
              isDefaultEmblem ? 'bg-white p-6 sm:p-10' : 'bg-[#F8DCE4]'
            }`}
          >
            <img
              src={displayPhotos.heroPhoto}
              alt="Sophia Online Store — Refine your style"
              referrerPolicy="no-referrer"
              className={
                isDefaultEmblem
                  ? 'max-h-[460px] w-full max-w-[460px] object-contain'
                  : 'h-full w-full object-cover object-center'
              }
            />
          </div>
        </div>
      </section>

      {/* 2. Brand Introduction & Featured Collections */}
      <section className="mx-auto max-w-[1360px] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs tracking-[0.18em] text-[#665156] uppercase">
            The Philosophy of SOPHIA
          </p>
          <h2 className="text-balance mt-3 font-serif text-3xl font-normal leading-snug text-[#1E1417] sm:text-4xl">
            Designed with restraint, constructed for permanence.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-[#665156]">
            Every garment balances architectural drape with traceable natural fibers—responsible
            virgin wool, 22-momme mulberry silk, and organic Japanese cotton.
          </p>
        </div>

        <div className="mt-14 flex items-end justify-between gap-4 border-b border-[#ECCFD7] pb-4">
          <div>
            <p className="text-[11px] tracking-[0.16em] text-[#665156] uppercase">
              Curated Categories
            </p>
            <h2 className="mt-1 font-serif text-3xl font-normal text-[#1E1417]">
              Featured Collections
            </h2>
          </div>
          <a
            href="#/shop?cat=All"
            onClick={(e) => handleLink(e, '#/shop?cat=All')}
            className="text-xs font-medium tracking-[0.12em] text-[#1E1417] uppercase underline-offset-4 hover:underline whitespace-nowrap"
          >
            View All Pieces
          </a>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {featuredCollections.map((col) => (
            <a
              key={col.name}
              href={col.hash}
              onClick={(e) => handleLink(e, col.hash)}
              className="group relative block aspect-[3/4] overflow-hidden border border-[#ECCFD7] bg-[#F8DCE4]"
            >
              <img
                src={col.image}
                alt={`${col.name} — ${col.subtitle}`}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-5 pt-16 text-white">
                <p className="text-[11px] tracking-[0.14em] text-white/80 uppercase">
                  {col.subtitle}
                </p>
                <div className="mt-1 flex items-center justify-between">
                  <h3 className="font-serif text-2xl font-normal">{col.name}</h3>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </div>
              </div>
            </a>
          ))}
        </div>
      </section>

      {/* 3. Bestsellers */}
      <section className="mx-auto max-w-[1360px] px-4 pb-16 sm:px-6 lg:px-8 lg:pb-20">
        <div className="flex items-end justify-between gap-4 border-b border-[#ECCFD7] pb-4">
          <div>
            <p className="text-[11px] tracking-[0.16em] text-[#665156] uppercase">
              Client Favorites
            </p>
            <h2 className="mt-1 font-serif text-3xl font-normal text-[#1E1417]">Bestsellers</h2>
          </div>
          <a
            href="#/shop?cat=All"
            onClick={(e) => handleLink(e, '#/shop?cat=All')}
            className="text-xs font-medium tracking-[0.12em] text-[#1E1417] uppercase underline-offset-4 hover:underline whitespace-nowrap"
          >
            Shop Bestsellers
          </a>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {bestsellers.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              isWished={wishlist.includes(p.id)}
              onNavigate={onNavigate}
              onToggleWishlist={onToggleWishlist}
              onQuickAdd={onQuickAdd}
            />
          ))}
        </div>
      </section>

      {/* 4. Promotional & Craftsmanship Story Split */}
      <section className="border-y border-[#ECCFD7] bg-[#2B171D] text-[#FCEEF2]">
        <div className="mx-auto grid max-w-[1360px] grid-cols-1 items-stretch lg:grid-cols-12">
          <div className="flex flex-col justify-center px-4 py-14 sm:px-6 lg:col-span-6 lg:px-12 lg:py-20">
            <p className="text-xs tracking-[0.16em] text-[#D8BAC2] uppercase">
              {cms.promoEyebrow}
            </p>
            <h2 className="text-balance mt-3 font-serif text-3xl font-normal leading-tight text-white sm:text-4xl lg:text-5xl">
              {cms.promoTitle}
            </h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[#EBD6DC]">
              {cms.promoBody}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href="#/shop?cat=Sale"
                onClick={(e) => handleLink(e, '#/shop?cat=Sale')}
                className="inline-flex h-11 items-center justify-center bg-[#FCEEF2] px-6 text-xs font-medium tracking-[0.15em] text-[#1E1417] uppercase whitespace-nowrap hover:bg-white"
              >
                Explore Archive Sale
              </a>
              <a
                href="#/about"
                onClick={(e) => handleLink(e, '#/about')}
                className="inline-flex h-11 items-center justify-center border border-white/30 px-6 text-xs font-medium tracking-[0.15em] text-white uppercase whitespace-nowrap hover:border-white"
              >
                Our Story
              </a>
            </div>
          </div>

          <div className="min-h-[320px] overflow-hidden lg:col-span-6">
            <img
              src={displayPhotos.promoPhoto}
              alt="SOPHIA design studio with virgin wool and mulberry silk bolts"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* 5. Service & Craftsmanship Pillars */}
      <section className="mx-auto max-w-[1360px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 border-b border-[#ECCFD7] pb-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <h3 className="font-serif text-xl font-medium text-[#1E1417]">Certified Fibers</h3>
            <p className="mt-1.5 text-sm text-[#665156]">
              Traceable virgin wool, Grade-A cashmere, and organic Japanese cottons.
            </p>
          </div>
          <div>
            <h3 className="font-serif text-xl font-medium text-[#1E1417]">
              Express Delivery
            </h3>
            <p className="mt-1.5 text-sm text-[#665156]">
              Tracked courier delivery with location-based rates auto-calculated at checkout.
            </p>
          </div>
          <div>
            <h3 className="font-serif text-xl font-medium text-[#1E1417]">30-Day Easy Returns</h3>
            <p className="mt-1.5 text-sm text-[#665156]">
              Effortless size exchanges and full refunds within 30 days of delivery.
            </p>
          </div>
          <div>
            <h3 className="font-serif text-xl font-medium text-[#1E1417]">Cash on Delivery</h3>
            <p className="mt-1.5 text-sm text-[#665156]">
              Pay securely in cash upon courier delivery with instant receipt confirmation.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
