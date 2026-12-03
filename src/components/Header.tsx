import React, { useState } from 'react';
import { Heart, Menu, Search, ShoppingBag, User as UserIcon, X } from 'lucide-react';
import { DEFAULT_SITE_LOGO } from '../data/seedData';
import type { CategoryName } from '../types/store';

interface HeaderProps {
  announcement: string;
  logoUrl?: string;
  currentPath: string;
  activeCategory: CategoryName;
  cartCount: number;
  wishlistCount: number;
  isSignedIn: boolean;
  isAdminSignedIn?: boolean;
  onNavigate: (hash: string) => void;
  onOpenSearch: () => void;
  onOpenCart: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  announcement,
  logoUrl = DEFAULT_SITE_LOGO,
  currentPath,
  activeCategory,
  cartCount,
  wishlistCount,
  isSignedIn,
  isAdminSignedIn = false,
  onNavigate,
  onOpenSearch,
  onOpenCart,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const navItems: { label: string; hash: string; matchCat?: CategoryName; matchPath?: string }[] = [
    { label: 'New Arrivals', hash: '#/shop?cat=New Arrivals', matchCat: 'New Arrivals' },
    { label: 'Women', hash: '#/shop?cat=Women', matchCat: 'Women' },
    { label: 'Men', hash: '#/shop?cat=Men', matchCat: 'Men' },
    { label: 'Sale', hash: '#/shop?cat=Sale', matchCat: 'Sale' },
    { label: 'About', hash: '#/about', matchPath: '/about' },
  ];

  const handleNavClick = (e: React.MouseEvent, hash: string) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    onNavigate(hash);
  };

  return (
    <>
      {!bannerDismissed && announcement && (
        <div className="relative flex items-center justify-center bg-[#2B171D] px-10 py-2 text-center text-[11px] tracking-[0.14em] text-[#FCEEF2] uppercase">
          <span className="truncate">{announcement}</span>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss announcement"
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#FCEEF2]/75 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <header className="sticky top-0 z-40 border-b border-[#ECCFD7] bg-[#FCEEF2]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-2 px-3 sm:gap-6 sm:px-6 lg:gap-8 lg:px-8">
          {/* Zone 1: Brand Wordmark */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center text-[#1E1417] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <a
              href="#/home"
              onClick={(e) => handleNavClick(e, '#/home')}
              className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0"
              aria-label="SOPHIA Home"
            >
              <img
                src={logoUrl}
                alt="Sophia Online Store Logo"
                className="h-10 w-10 rounded-full border border-[#ECCFD7] bg-[#FFF7F9] object-cover sm:h-11 sm:w-11"
              />
              <span className="font-serif text-xl font-medium tracking-[0.2em] text-[#1E1417] sm:text-2xl sm:tracking-[0.28em]">
                SOPHIA
              </span>
            </a>
          </div>

          {/* Zone 2: 5 Single-Line Navigation Links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden lg:flex items-center gap-7 text-xs font-medium tracking-[0.12em] uppercase"
          >
            {navItems.map((item) => {
              const isActive =
                (currentPath === '/shop' && item.matchCat && activeCategory === item.matchCat) ||
                (item.matchPath && currentPath === item.matchPath);
              return (
                <a
                  key={item.label}
                  href={item.hash}
                  onClick={(e) => handleNavClick(e, item.hash)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
                    item.matchCat === 'Sale'
                      ? 'text-[#8C233B] hover:text-[#1E1417]'
                      : isActive
                        ? 'text-[#1E1417]'
                        : 'text-[#665156] hover:text-[#1E1417]'
                  }`}
                >
                  {item.label}
                  <span
                    className={`absolute bottom-0 left-0 h-px bg-[#1E1417] transition-all duration-200 ${
                      isActive ? 'w-full' : 'w-0'
                    }`}
                  />
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Primary Action & Client Utility Controls */}
          <div className="flex items-center gap-1 sm:gap-3 lg:gap-4 shrink-0">
            {isAdminSignedIn && (
              <a
                href="#/admin"
                onClick={(e) => handleNavClick(e, '#/admin')}
                aria-label="Admin console (signed in)"
                className={`hidden sm:inline-flex items-center gap-1.5 text-xs font-medium tracking-[0.12em] uppercase whitespace-nowrap shrink-0 transition-colors ${
                  currentPath === '/admin'
                    ? 'text-[#1E1417] underline underline-offset-4'
                    : 'text-[#665156] hover:text-[#1E1417]'
                }`}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full bg-[#254E3A]"
                  aria-hidden="true"
                />
                Admin
              </a>
            )}
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Search catalog"
              className="inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center text-[#1E1417] transition-opacity hover:opacity-65"
            >
              <Search className="h-[18px] w-[18px]" strokeWidth={1.6} />
            </button>
            <a
              href="#/wishlist"
              onClick={(e) => handleNavClick(e, '#/wishlist')}
              aria-label={`Wishlist (${wishlistCount} saved)`}
              className="relative inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center text-[#1E1417] transition-opacity hover:opacity-65"
            >
              <Heart className="h-[18px] w-[18px]" strokeWidth={1.6} />
              {wishlistCount > 0 && (
                <span className="tabular-nums absolute right-0.5 top-1 flex h-4 min-w-4 items-center justify-center bg-[#1E1417] px-1 text-[10px] font-medium text-white">
                  {wishlistCount}
                </span>
              )}
            </a>
            <a
              href="#/account"
              onClick={(e) => handleNavClick(e, '#/account')}
              aria-label={isSignedIn ? 'Client account (signed in)' : 'Client account'}
              className="inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center text-[#1E1417] transition-opacity hover:opacity-65"
            >
              <UserIcon className="h-[18px] w-[18px]" strokeWidth={1.6} />
            </a>
            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Shopping bag (${cartCount} items)`}
              className="inline-flex h-9 sm:h-10 items-center gap-1.5 bg-[#1E1417] px-2.5 sm:px-3.5 text-xs font-medium tracking-[0.1em] text-white uppercase whitespace-nowrap shrink-0 transition-colors hover:bg-[#3A272D]"
            >
              <ShoppingBag className="h-4 w-4" strokeWidth={1.6} />
              <span className="tabular-nums">
                <span className="hidden sm:inline">Bag </span>({cartCount})
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/40"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="flex h-full w-80 max-w-[85vw] flex-col justify-between bg-[#FCEEF2] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="flex items-center justify-between border-b border-[#ECCFD7] pb-4">
                <div className="flex items-center gap-2.5">
                  <img
                    src={logoUrl}
                    alt="Sophia Online Store Logo"
                    className="h-9 w-9 rounded-full border border-[#ECCFD7] bg-[#FFF7F9] object-cover"
                  />
                  <span className="font-serif text-xl tracking-[0.25em]">SOPHIA</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="inline-flex h-10 w-10 items-center justify-center"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <nav className="mt-6 flex flex-col gap-4 text-sm font-medium tracking-[0.1em] uppercase">
                <a href="#/shop?cat=New Arrivals" onClick={(e) => handleNavClick(e, '#/shop?cat=New Arrivals')} className="py-1">
                  New Arrivals
                </a>
                <a href="#/shop?cat=Women" onClick={(e) => handleNavClick(e, '#/shop?cat=Women')} className="py-1">
                  Women
                </a>
                <a href="#/shop?cat=Men" onClick={(e) => handleNavClick(e, '#/shop?cat=Men')} className="py-1">
                  Men
                </a>
                <a
                  href="#/shop?cat=Sale"
                  onClick={(e) => handleNavClick(e, '#/shop?cat=Sale')}
                  className="py-1 text-[#8C233B]"
                >
                  Sale
                </a>
                <a href="#/shop?cat=All" onClick={(e) => handleNavClick(e, '#/shop?cat=All')} className="py-1">
                  Shop All
                </a>
                <div className="my-2 border-t border-[#ECCFD7]" />
                <a href="#/account" onClick={(e) => handleNavClick(e, '#/account')} className="py-1 text-[#665156]">
                  Account & Tracking
                </a>
                <a href="#/wishlist" onClick={(e) => handleNavClick(e, '#/wishlist')} className="py-1 text-[#665156]">
                  Wishlist
                </a>
                <a href="#/about" onClick={(e) => handleNavClick(e, '#/about')} className="py-1 text-[#665156]">
                  About Us
                </a>
                <a href="#/contact" onClick={(e) => handleNavClick(e, '#/contact')} className="py-1 text-[#665156]">
                  Contact Us
                </a>
                {isAdminSignedIn && (
                  <a href="#/admin" onClick={(e) => handleNavClick(e, '#/admin')} className="py-1 text-[#665156]">
                    Admin Console
                  </a>
                )}
              </nav>
            </div>

            <p className="text-xs text-[#665156]">SOPHIA Online Store · New York</p>
          </div>
        </div>
      )}
    </>
  );
};
