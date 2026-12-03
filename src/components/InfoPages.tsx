import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { STUDIO_IMAGE_ASSETS } from '../data/seedData';
import type { FlagshipStoreInfo } from '../types/store';
import { resolveFlagshipStore } from '../utils/commerce';

export const AboutPage: React.FC<{
  aboutPhoto?: string;
  onNavigate: (hash: string) => void;
}> = ({ aboutPhoto = STUDIO_IMAGE_ASSETS.atelierCraft, onNavigate }) => (
  <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
    <p className="text-xs tracking-[0.18em] text-[#665156] uppercase">House of SOPHIA</p>
    <h1 className="text-balance mt-3 font-serif text-4xl font-normal leading-tight text-[#1E1417] sm:text-5xl">
      Architectural Restraint, Crafted in Natural Fibers
    </h1>
    <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#665156]">
      Founded with a commitment to stripping away seasonal noise, SOPHIA designs enduring wardrobe
      foundations. Each coat, shirt, and knit is developed in small workshops across Italy,
      Portugal, and Japan using traceable virgin wools, 22-momme mulberry silk, and organic
      cottons.
    </p>

    <div className="mt-10 overflow-hidden border border-[#ECCFD7] bg-[#F8DCE4]">
      <img
        src={aboutPhoto}
        alt="SOPHIA design studio"
        referrerPolicy="no-referrer"
        className="aspect-[16/9] w-full object-cover"
      />
    </div>

    <div className="mt-12 grid grid-cols-1 gap-8 border-y border-[#ECCFD7] py-10 sm:grid-cols-3">
      <div>
        <h2 className="font-serif text-2xl font-normal">Small-Batch Runs</h2>
        <p className="mt-2 text-sm text-[#665156]">
          We produce in numbered, limited quantities to eliminate overproduction and deadstock.
        </p>
      </div>
      <div>
        <h2 className="font-serif text-2xl font-normal">Traceable Mills</h2>
        <p className="mt-2 text-sm text-[#665156]">
          100% of our wools and silks carry independent animal-welfare and ecological mill
          certifications.
        </p>
      </div>
      <div>
        <h2 className="font-serif text-2xl font-normal">Garment Care</h2>
        <p className="mt-2 text-sm text-[#665156]">
          Complimentary horn button replacement and garment care guidance for every piece.
        </p>
      </div>
    </div>

    <div className="mt-10">
      <button
        type="button"
        onClick={() => onNavigate('#/shop?cat=All')}
        className="h-12 bg-[#1E1417] px-8 text-xs font-medium tracking-[0.15em] text-white uppercase hover:bg-[#3A272D]"
      >
        Explore the Collection
      </button>
    </div>
  </div>
);

interface ContactPageProps {
  flagshipStore?: FlagshipStoreInfo;
  onSubmitInquiry: (data: {
    name: string;
    email: string;
    orderRef: string;
    message: string;
  }) => Promise<boolean>;
}

export const ContactPage: React.FC<ContactPageProps> = ({
  flagshipStore,
  onSubmitInquiry,
}) => {
  const store = resolveFlagshipStore({ flagshipStore });
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [orderRef, setOrderRef] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    const ok = await onSubmitInquiry({ name, email, orderRef, message });
    setSending(false);
    if (ok) {
      setName('');
      setEmail('');
      setOrderRef('');
      setMessage('');
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-xs tracking-[0.18em] text-[#665156] uppercase">Client Concierge</p>
      <h1 className="mt-2 font-serif text-4xl font-normal text-[#1E1417]">Contact Us</h1>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 border border-[#ECCFD7] bg-[#FFF7F9] p-6 lg:col-span-7"
        >
          <h2 className="border-b border-[#ECCFD7] pb-3 font-serif text-2xl font-normal">
            Send an Inquiry
          </h2>
          <div>
            <label htmlFor="cnt-name" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
              Full Name *
            </label>
            <input
              id="cnt-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className="mt-1.5 h-11 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="cnt-email" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
              Email Address *
            </label>
            <input
              id="cnt-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1.5 h-11 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="cnt-ref" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
              Order Reference (Optional)
            </label>
            <input
              id="cnt-ref"
              value={orderRef}
              onChange={(e) => setOrderRef(e.target.value)}
              placeholder="SPH-10482"
              className="font-mono mt-1.5 h-11 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="cnt-msg" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
              Message *
            </label>
            <textarea
              id="cnt-msg"
              required
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Sizing guidance, private appointments, or order assistance..."
              className="mt-1.5 w-full border border-[#ECCFD7] bg-[#FCEEF2] p-3 text-sm focus:border-[#1E1417] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={sending}
            className="h-11 bg-[#1E1417] px-7 text-xs font-medium tracking-[0.14em] text-white uppercase hover:bg-[#3A272D] disabled:opacity-60"
          >
            {sending ? 'Sending...' : 'Send Message'}
          </button>
        </form>

        <div className="border border-[#ECCFD7] bg-[#FFF7F9] p-6 lg:col-span-5">
          <h2 className="border-b border-[#ECCFD7] pb-3 font-serif text-2xl font-normal">
            Flagship Store
          </h2>
          <div data-testid="flagship-store-details" className="mt-4 space-y-4 text-sm text-[#665156]">
            <p>
              <strong className="block text-[#1E1417]">{store.name}</strong>
              {store.address}
            </p>
            <p>
              <strong className="block text-[#1E1417]">Store Hours</strong>
              <span className="whitespace-pre-line">{store.hours}</span>
            </p>
            <p>
              <strong className="block text-[#1E1417]">Direct Concierge</strong>
              {store.email}
              <br />
              {store.phone}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export const FaqPage: React.FC = () => {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const faqs = [
    [
      'How do SOPHIA garments fit?',
      'Our silhouettes are tailored with a relaxed, architectural drape. If you prefer a closer shoulder on coats and overshirts, we recommend taking one size down. Detailed centimeter charts are available in the Size Guide on every product page.',
    ],
    [
      'How quickly are orders dispatched?',
      'Orders placed before 14:00 EST ship the same business day. Domestic express delivery arrives within 1–3 business days; international DHL Express arrives in 3–6 business days.',
    ],
    [
      'What is your return and exchange policy?',
      'Unworn garments in original condition with brand tags attached may be returned or exchanged within 30 days of delivery.',
    ],
    [
      'How should I care for double-faced wool and mulberry silk?',
      'Air virgin wool outerwear between wears on a wide cedar hanger and dry clean sparingly. Wash 22-momme mulberry silk shirts cold by hand using pH-neutral silk detergent or dry clean.',
    ],
  ];

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <p className="text-xs tracking-[0.18em] text-[#665156] uppercase">Client Care</p>
      <h1 className="mt-2 font-serif text-4xl font-normal text-[#1E1417]">
        Frequently Asked Questions
      </h1>
      <div className="mt-8 border-t border-[#ECCFD7]">
        {faqs.map(([q, a], idx) => {
          const isOpen = openIdx === idx;
          return (
            <div key={q} className="border-b border-[#ECCFD7]">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="flex w-full items-center justify-between py-5 text-left text-sm font-medium text-[#1E1417]"
              >
                <span>{q}</span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                />
              </button>
              {isOpen && <p className="pb-5 text-sm leading-relaxed text-[#665156]">{a}</p>}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const PolicyPage: React.FC<{ type: 'shipping' | 'returns' | 'privacy' }> = ({ type }) => {
  const policies = {
    shipping: {
      title: 'Shipping Policy',
      paragraphs: [
        'All SOPHIA orders are steamed, wrapped in acid-free archival tissue, and dispatched in 100% recyclable garment boxes within 24 business hours.',
        'Domestic and international orders ship with location-based delivery charges (default QAR 18, or designated Qatar and UAE regional rates) automatically added to your total at checkout.',
        'International DHL Express deliveries arrive within 3–6 business days with duties and taxes calculated transparently at checkout.',
      ],
    },
    returns: {
      title: 'Returns & Refunds Policy',
      paragraphs: [
        'We gladly accept returns and size exchanges within 30 days of delivery.',
        'Returned garments must be unworn, unwashed, unaltered, and accompanied by all original SOPHIA brand tags and garment packaging.',
        'Refunds are credited to your original payment method within 3–5 business days following quality inspection.',
      ],
    },
    privacy: {
      title: 'Privacy Policy',
      paragraphs: [
        'SOPHIA respects your privacy and operates in accordance with GDPR and CCPA data-protection standards. We collect only the contact, shipping, and order details necessary to fulfill your purchases and maintain your client account.',
        'Orders are fulfilled exclusively via Cash on Delivery, so SOPHIA never collects or stores credit card numbers or online wallet credentials.',
        'You may request export or deletion of your personal client record at any time by contacting concierge@sophia-store.com.',
      ],
    },
  }[type];

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <p className="text-xs tracking-[0.18em] text-[#665156] uppercase">
        Legal & Client Standards
      </p>
      <h1 className="mt-2 font-serif text-4xl font-normal text-[#1E1417]">{policies.title}</h1>
      <div className="mt-8 space-y-5 border border-[#ECCFD7] bg-[#FFF7F9] p-6 text-sm leading-relaxed text-[#665156] sm:p-8">
        {policies.paragraphs.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
    </div>
  );
};
