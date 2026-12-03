import React, { useState } from 'react';
import { DEFAULT_SITE_LOGO } from '../data/seedData';

interface FooterProps {
  logoUrl?: string;
  isAdminSignedIn?: boolean;
  onNavigate: (hash: string) => void;
  onSubscribeNewsletter: (email: string) => Promise<boolean>;
}

export const Footer: React.FC<FooterProps> = ({
  logoUrl = DEFAULT_SITE_LOGO,
  isAdminSignedIn = false,
  onNavigate,
  onSubscribeNewsletter,
}) => {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || submitting) return;
    setSubmitting(true);
    const ok = await onSubscribeNewsletter(email.trim());
    setSubmitting(false);
    if (ok) setEmail('');
  };

  const linkClick = (e: React.MouseEvent, hash: string) => {
    e.preventDefault();
    onNavigate(hash);
  };

  return (
    <footer className="mt-16 bg-[#241419] text-[#FCEEF2]">
      <div className="mx-auto max-w-[1360px] px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-12 border-b border-white/10 pb-12 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="flex items-center gap-3.5">
              <img
                src={logoUrl}
                alt="Sophia Online Store Logo"
                className="h-14 w-14 rounded-full border border-white/25 bg-[#FFF7F9] object-cover"
              />
              <div className="font-serif text-2xl tracking-[0.3em] text-white">SOPHIA</div>
            </div>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#D8BAC2]">
              Architectural ready-to-wear crafted in small batches from natural fibers. Join our
              journal for early seasonal previews and private collection invitations.
            </p>
            <form onSubmit={handleSubmit} className="mt-6 flex max-w-md gap-2">
              <label htmlFor="footer-newsletter-email" className="sr-only">
                Email address for newsletter
              </label>
              <input
                id="footer-newsletter-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                className="h-11 flex-1 border border-white/20 bg-white/5 px-3.5 text-sm text-white placeholder-[#B898A1] focus:border-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting}
                className="h-11 bg-[#FCEEF2] px-5 text-xs font-medium tracking-[0.14em] text-[#1E1417] uppercase whitespace-nowrap shrink-0 transition-colors hover:bg-white disabled:opacity-60"
              >
                {submitting ? 'Joining...' : 'Subscribe'}
              </button>
            </form>
          </div>

          <div className="md:col-span-2">
            <h3 className="text-[11px] font-medium tracking-[0.16em] text-[#C8A8B1] uppercase">
              Collections
            </h3>
            <ul className="mt-4 flex flex-col gap-2.5 text-sm">
              <li>
                <a href="#/shop?cat=New Arrivals" onClick={(e) => linkClick(e, '#/shop?cat=New Arrivals')} className="hover:text-white">
                  New Arrivals
                </a>
              </li>
              <li>
                <a href="#/shop?cat=Women" onClick={(e) => linkClick(e, '#/shop?cat=Women')} className="hover:text-white">
                  Women
                </a>
              </li>
              <li>
                <a href="#/shop?cat=Men" onClick={(e) => linkClick(e, '#/shop?cat=Men')} className="hover:text-white">
                  Men
                </a>
              </li>
              <li>
                <a href="#/shop?cat=Sale" onClick={(e) => linkClick(e, '#/shop?cat=Sale')} className="hover:text-white">
                  Archive Sale
                </a>
              </li>
              <li>
                <a href="#/shop?cat=All" onClick={(e) => linkClick(e, '#/shop?cat=All')} className="hover:text-white">
                  Shop All
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-[11px] font-medium tracking-[0.16em] text-[#C8A8B1] uppercase">
              Client Care
            </h3>
            <ul className="mt-4 flex flex-col gap-2.5 text-sm">
              <li>
                <a href="#/account" onClick={(e) => linkClick(e, '#/account')} className="hover:text-white">
                  Account & Order Tracking
                </a>
              </li>
              <li>
                <a href="#/contact" onClick={(e) => linkClick(e, '#/contact')} className="hover:text-white">
                  Contact Us
                </a>
              </li>
              <li>
                <a href="#/faq" onClick={(e) => linkClick(e, '#/faq')} className="hover:text-white">
                  FAQs & Sizing
                </a>
              </li>
              <li>
                <a href="#/shipping" onClick={(e) => linkClick(e, '#/shipping')} className="hover:text-white">
                  Shipping Policy
                </a>
              </li>
              <li>
                <a href="#/returns" onClick={(e) => linkClick(e, '#/returns')} className="hover:text-white">
                  Returns & Refunds
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h3 className="text-[11px] font-medium tracking-[0.16em] text-[#C8A8B1] uppercase">
              House of Sophia
            </h3>
            <ul className="mt-4 flex flex-col gap-2.5 text-sm">
              <li>
                <a href="#/about" onClick={(e) => linkClick(e, '#/about')} className="hover:text-white">
                  About Us
                </a>
              </li>
              <li>
                <a href="#/privacy" onClick={(e) => linkClick(e, '#/privacy')} className="hover:text-white">
                  Privacy Policy
                </a>
              </li>
              {isAdminSignedIn && (
                <li>
                  <a href="#/admin" onClick={(e) => linkClick(e, '#/admin')} className="hover:text-white">
                    Admin Console
                  </a>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="flex flex-col items-start justify-between gap-4 pt-8 text-xs text-[#C8A8B1] sm:flex-row sm:items-center">
          <p>&copy; {new Date().getFullYear()} SOPHIA Online Store. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <a href="https://instagram.com" target="_blank" rel="noopener noreferrer" className="hover:text-white">
              Instagram
            </a>
            <a href="https://pinterest.com" target="_blank" rel="noopener noreferrer" className="hover:text-white">
              Pinterest
            </a>
            <a href="https://tiktok.com" target="_blank" rel="noopener noreferrer" className="hover:text-white">
              TikTok
            </a>
            <a href="https://youtube.com" target="_blank" rel="noopener noreferrer" className="hover:text-white">
              YouTube
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};
