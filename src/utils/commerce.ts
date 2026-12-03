import { DEFAULT_DISPLAY_PHOTOS, DEFAULT_FLAGSHIP_STORE } from '../data/seedData.ts';
import type {
  CartItem,
  CheckoutFormInput,
  CmsContent,
  DeliverySettings,
  DiscountCode,
  FlagshipStoreInfo,
  Order,
  OrderPaymentStatus,
  OrderStatus,
  Product,
  ProductFilterOptions,
  ReturnRecord,
  ReturnStatus,
  SiteDisplayPhotos,
  User,
} from '../types/store.ts';

export const FREE_SHIPPING_THRESHOLD = 250;
export const STANDARD_SHIPPING_FEE = 18;
export const DEFAULT_DELIVERY_CONFIG: DeliverySettings = {
  deliveryCharge: STANDARD_SHIPPING_FEE,
  freeDeliveryEnabled: false,
  freeDeliveryThreshold: FREE_SHIPPING_THRESHOLD,
  qatarLocationCharges: {
    Doha: 10,
    Lusail: 12,
    'The Pearl-Qatar': 12,
    'West Bay': 10,
    'Al Sadd': 10,
    'Al Rayyan': 14,
    'Al Wakrah': 15,
    'Al Wukair': 15,
    'Al Daayen': 15,
    'Umm Salal': 16,
    'Al Khor': 20,
    'Al Thakhira': 22,
    'Al Shahaniya': 22,
    'Al Shamal (Madinat ash Shamal)': 25,
    Dukhan: 25,
    Mesaieed: 22,
  },
  uaeDeliveryCharge: 28,
  uaeLocationCharges: {
    Dubai: 25,
    'Abu Dhabi': 28,
    Sharjah: 28,
    Ajman: 30,
    'Umm Al Quwain': 32,
    'Ras Al Khaimah': 35,
    Fujairah: 35,
  },
  customLocationCharges: {},
};

export interface DeliveryDestination {
  country?: string;
  location?: string;
}

export function resolveBaseDeliveryCharge(
  deliverySettings: DeliverySettings,
  destination?: DeliveryDestination
): number {
  const country = (destination?.country || '').trim().toLowerCase();
  const location = (destination?.location || '').trim().toLowerCase();

  if (country === 'qatar') {
    const qatarMap = deliverySettings.qatarLocationCharges || {};
    if (location) {
      const matchedKey = Object.keys(qatarMap).find((k) => k.toLowerCase() === location);
      if (matchedKey !== undefined) {
        return Math.max(0, Number(qatarMap[matchedKey]) || 0);
      }
    }
    if (qatarMap.Doha !== undefined) {
      return Math.max(0, Number(qatarMap.Doha) || 0);
    }
  }

  if (country === 'united arab emirates' || country === 'uae') {
    const uaeMap = deliverySettings.uaeLocationCharges || {};
    if (location) {
      const matchedKey = Object.keys(uaeMap).find((k) => k.toLowerCase() === location);
      if (matchedKey !== undefined) {
        return Math.max(0, Number(uaeMap[matchedKey]) || 0);
      }
    }
    if (Number.isFinite(deliverySettings.uaeDeliveryCharge)) {
      return Math.max(0, Number(deliverySettings.uaeDeliveryCharge) || 0);
    }
  }

  const customMap = deliverySettings.customLocationCharges || {};
  const customMatch = Object.keys(customMap).find(
    (k) => k.toLowerCase() === country || (location !== '' && k.toLowerCase() === location)
  );
  if (customMatch !== undefined) {
    return Math.max(0, Number(customMap[customMatch]) || 0);
  }

  return Math.max(0, Number(deliverySettings.deliveryCharge) || 0);
}

export const ORDER_STATUS_FLOW: Exclude<OrderStatus, 'Cancelled'>[] = [
  'Placed',
  'Processing',
  'Shipped',
  'Delivered',
];

export function formatCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return 'QAR ' + safe.toFixed(2).replace(/\.00$/, '');
}

export function formatPaymentMethodLabel(
  order: Pick<Order, 'paymentMethod' | 'paymentLast4'>
): string {
  if (order.paymentMethod === 'cod') {
    return 'Cash on Delivery';
  }
  if (order.paymentMethod === 'fawran') {
    return order.paymentLast4 ? `Fawran (${order.paymentLast4})` : 'Fawran Payment';
  }
  if (order.paymentMethod === 'gcash') {
    return order.paymentLast4 ? `G-Cash (•••• ${order.paymentLast4})` : 'G-Cash Payment';
  }
  return `Card ending in ${order.paymentLast4 || '4242'}`;
}

export function resolveOrderPaymentStatus(
  order: Pick<Order, 'paymentStatus' | 'paymentMethod' | 'status'>
): OrderPaymentStatus {
  if (order.paymentStatus === 'Paid' || order.paymentStatus === 'Unpaid') {
    return order.paymentStatus;
  }
  return order.paymentMethod === 'cod' && order.status !== 'Delivered' ? 'Unpaid' : 'Paid';
}

export function getEffectivePrice(product: Pick<Product, 'price' | 'salePrice'>): number {
  if (product.salePrice !== null && product.salePrice >= 0 && product.salePrice < product.price) {
    return product.salePrice;
  }
  return product.price;
}

export const STANDARD_COLOR_HEX: Record<string, string> = {
  Obsidian: '#1A1A18',
  Black: '#181818',
  Charcoal: '#33363A',
  Ivory: '#F2F0EB',
  White: '#F7F6F2',
  Cream: '#F4EFE4',
  'Warm Stone': '#CBBBA6',
  Beige: '#D9CDBB',
  Sand: '#D5C3AA',
  Camel: '#C19A6B',
  Tan: '#C59B6D',
  Taupe: '#9C8E82',
  Espresso: '#413228',
  Brown: '#5B4031',
  Chocolate: '#3D271E',
  Slate: '#555E66',
  Grey: '#808488',
  Gray: '#808488',
  Silver: '#C2C6CA',
  Bordeaux: '#7F2B2B',
  Burgundy: '#6E1E2B',
  Wine: '#681C2A',
  Red: '#B22222',
  Crimson: '#A61C28',
  Rose: '#C97B89',
  Blush: '#E8B4BC',
  'Rose Blush': '#D98A99',
  Pink: '#E38CA3',
  Coral: '#D96B5A',
  Terracotta: '#B55B45',
  Rust: '#9B4229',
  Orange: '#D16D32',
  Gold: '#C9A24B',
  Yellow: '#E2BD52',
  Olive: '#4A5444',
  Sage: '#8B9A82',
  Green: '#2F5E45',
  Emerald: '#1F6348',
  Forest: '#244734',
  Teal: '#28646B',
  Navy: '#1E2C47',
  Blue: '#2E5B88',
  'Sky Blue': '#7EA8CC',
  Cobalt: '#244C9C',
  Lavender: '#A996C7',
  Purple: '#63437D',
  Plum: '#562947',
};

export function resolveColorHex(
  colorName: string,
  productColorHexes?: Record<string, string>
): string {
  const clean = colorName.trim();
  if (productColorHexes) {
    const customMatch = Object.keys(productColorHexes).find(
      (k) => k.toLowerCase() === clean.toLowerCase()
    );
    if (customMatch && productColorHexes[customMatch]) {
      return productColorHexes[customMatch];
    }
  }
  const stdMatch = Object.keys(STANDARD_COLOR_HEX).find(
    (k) => k.toLowerCase() === clean.toLowerCase()
  );
  if (stdMatch) {
    return STANDARD_COLOR_HEX[stdMatch];
  }
  return '#1A1A18';
}

export interface ColorPresentation {
  hex: string;
  isShifted: boolean;
  filter: string;
  colorLayerOpacity: number;
  shadeLayerOpacity: number;
  shadeBlendMode: 'multiply' | 'screen';
}

export function computeColorPresentation(
  hex: string,
  isPrimaryColor: boolean
): ColorPresentation {
  if (isPrimaryColor) {
    return {
      hex,
      isShifted: false,
      filter: 'none',
      colorLayerOpacity: 0,
      shadeLayerOpacity: 0,
      shadeBlendMode: 'multiply',
    };
  }

  let normalized = (hex || '#1A1A18').replace('#', '').trim();
  if (normalized.length === 3) {
    normalized = normalized
      .split('')
      .map((ch) => ch + ch)
      .join('');
  }
  const parsedInt = parseInt(normalized, 16);
  const r = Number.isFinite(parsedInt) && normalized.length === 6 ? (parsedInt >> 16) & 255 : 26;
  const g = Number.isFinite(parsedInt) && normalized.length === 6 ? (parsedInt >> 8) & 255 : 26;
  const b = Number.isFinite(parsedInt) && normalized.length === 6 ? parsedInt & 255 : 24;

  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const maxC = Math.max(r, g, b) / 255;
  const minC = Math.min(r, g, b) / 255;
  const saturation = maxC - minC;

  if (luminance < 0.22 && saturation < 0.2) {
    return {
      hex,
      isShifted: true,
      filter: 'brightness(0.62) contrast(1.18) saturate(0.35)',
      colorLayerOpacity: 0,
      shadeLayerOpacity: 0.42,
      shadeBlendMode: 'multiply',
    };
  }

  if (luminance > 0.78 && saturation < 0.2) {
    return {
      hex,
      isShifted: true,
      filter: 'brightness(1.14) contrast(0.95) saturate(0.45)',
      colorLayerOpacity: 0,
      shadeLayerOpacity: 0.28,
      shadeBlendMode: 'screen',
    };
  }

  return {
    hex,
    isShifted: true,
    filter: 'contrast(1.06) saturate(0.85)',
    colorLayerOpacity: 0.72,
    shadeLayerOpacity: 0.22,
    shadeBlendMode: 'multiply',
  };
}

export function getProductSizeOptions(sizes: string[]): string[] {
  const seen = new Set<string>();
  const normalized: string[] = [];
  for (const raw of sizes) {
    const trimmed = raw.trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      normalized.push(trimmed);
    }
  }
  if (!seen.has('F/S')) {
    normalized.push('F/S');
  }
  return normalized;
}

export function filterAndSortProducts(
  products: Product[],
  filters: ProductFilterOptions
): Product[] {
  const query = filters.search.trim().toLowerCase();

  const filtered = products.filter((product) => {
    if (filters.category !== 'All' && !product.categories.includes(filters.category)) {
      return false;
    }
    if (filters.size && !getProductSizeOptions(product.sizes).includes(filters.size)) {
      return false;
    }
    if (filters.color && !product.colors.includes(filters.color)) {
      return false;
    }
    if (filters.silhouette && product.silhouette !== filters.silhouette) {
      return false;
    }
    if (getEffectivePrice(product) > filters.maxPrice) {
      return false;
    }
    if (query) {
      const haystack = `${product.title} ${product.silhouette} ${product.description} ${product.composition} ${product.categories.join(' ')}`.toLowerCase();
      if (!haystack.includes(query)) {
        return false;
      }
    }
    return true;
  });

  if (filters.sort === 'price-asc') {
    return [...filtered].sort((a, b) => getEffectivePrice(a) - getEffectivePrice(b));
  }
  if (filters.sort === 'price-desc') {
    return [...filtered].sort((a, b) => getEffectivePrice(b) - getEffectivePrice(a));
  }
  if (filters.sort === 'newest') {
    return [...filtered].sort(
      (a, b) =>
        Number(b.categories.includes('New Arrivals')) -
        Number(a.categories.includes('New Arrivals'))
    );
  }
  return [...filtered].sort(
    (a, b) => Number(b.featured) - Number(a.featured) || Number(b.bestseller) - Number(a.bestseller)
  );
}

export function validateDiscountCode(
  rawCode: string,
  discounts: DiscountCode[]
): DiscountCode | null {
  const normalized = rawCode.trim().toUpperCase();
  if (!normalized) return null;
  return discounts.find((d) => d.code.toUpperCase() === normalized && d.active) ?? null;
}

export interface CartTotals {
  itemCount: number;
  subtotal: number;
  discountAmt: number;
  appliedDiscountCode: string | null;
  shipping: number;
  total: number;
  amountUntilFreeShipping: number;
  freeDeliveryEnabled: boolean;
  freeDeliveryThreshold: number;
  baseDeliveryCharge: number;
}

export function calculateCartTotals(
  cart: CartItem[],
  products: Product[],
  activeDiscountCode: string | null,
  discounts: DiscountCode[],
  deliverySettings: DeliverySettings = DEFAULT_DELIVERY_CONFIG,
  destination?: DeliveryDestination
): CartTotals {
  let subtotal = 0;
  let itemCount = 0;

  for (const item of cart) {
    const product = products.find((p) => p.id === item.productId);
    if (!product || item.qty <= 0) continue;
    subtotal += getEffectivePrice(product) * item.qty;
    itemCount += item.qty;
  }

  let discountAmt = 0;
  let appliedDiscountCode: string | null = null;
  if (activeDiscountCode) {
    const matched = validateDiscountCode(activeDiscountCode, discounts);
    if (matched) {
      appliedDiscountCode = matched.code;
      discountAmt =
        matched.type === 'percentage'
          ? Math.round(subtotal * (matched.value / 100) * 100) / 100
          : Math.min(subtotal, matched.value);
    }
  }

  const baseDeliveryCharge =
    Math.round(resolveBaseDeliveryCharge(deliverySettings, destination) * 100) / 100;
  const freeDeliveryEnabled = false;
  const freeDeliveryThreshold = Math.max(0, Number(deliverySettings.freeDeliveryThreshold) || 0);

  const afterDiscount = Math.max(0, Math.round((subtotal - discountAmt) * 100) / 100);
  const shipping = itemCount > 0 ? baseDeliveryCharge : 0;
  const total = Math.round((afterDiscount + shipping) * 100) / 100;
  const amountUntilFreeShipping = 0;

  return {
    itemCount,
    subtotal: Math.round(subtotal * 100) / 100,
    discountAmt,
    appliedDiscountCode,
    shipping,
    total,
    amountUntilFreeShipping,
    freeDeliveryEnabled,
    freeDeliveryThreshold,
    baseDeliveryCharge,
  };
}

export function validateCheckoutForm(input: CheckoutFormInput): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!input.name.trim()) errors.name = 'Full name is required.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    errors.email = 'Please enter a valid email address.';
  }
  if (input.phone.trim().length < 7) errors.phone = 'Valid phone number is required.';
  if (!input.street.trim()) errors.street = 'Street address is required.';
  if (!input.city.trim()) errors.city = 'City is required.';
  if (!input.zip.trim()) errors.zip = 'Postal code is required.';
  if (!input.country.trim()) errors.country = 'Country is required.';

  return errors;
}

export function formatCardNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(.{4})/g, '$1 ').trim();
}

export function getTodayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

export interface DailyRevenueSummary {
  date: string;
  grossRevenue: number;
  orderCount: number;
}

export function computeDailyGrossRevenue(
  orders: Order[],
  date: string = getTodayDateString()
): DailyRevenueSummary {
  const targetDate = date.trim() || getTodayDateString();
  const matching = orders.filter((o) => o.status !== 'Cancelled' && o.date === targetDate);
  const grossRevenue = matching.reduce((sum, o) => sum + o.total, 0);
  return {
    date: targetDate,
    grossRevenue: Math.round(grossRevenue * 100) / 100,
    orderCount: matching.length,
  };
}

export function computeDailyRevenueBreakdown(orders: Order[]): DailyRevenueSummary[] {
  const byDate = new Map<string, { grossRevenue: number; orderCount: number }>();
  for (const order of orders) {
    if (order.status === 'Cancelled' || !order.date) continue;
    const prev = byDate.get(order.date) ?? { grossRevenue: 0, orderCount: 0 };
    byDate.set(order.date, {
      grossRevenue: prev.grossRevenue + order.total,
      orderCount: prev.orderCount + 1,
    });
  }
  return Array.from(byDate.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, info]) => ({
      date,
      grossRevenue: Math.round(info.grossRevenue * 100) / 100,
      orderCount: info.orderCount,
    }));
}

export function computeAdminMetrics(products: Product[], orders: Order[], users: User[]) {
  const grossRevenue = orders
    .filter((o) => o.status !== 'Cancelled')
    .reduce((sum, o) => sum + o.total, 0);
  const lowStockCount = products.filter((p) => p.stock <= 5).length;
  const activeOrders = orders.filter(
    (o) => o.status !== 'Delivered' && o.status !== 'Cancelled'
  ).length;

  return {
    grossRevenue: Math.round(grossRevenue * 100) / 100,
    totalOrders: orders.length,
    activeOrders,
    activeSkus: products.length,
    lowStockCount,
    customerCount: users.length,
  };
}

export function computeReturnMetrics(returns: ReturnRecord[]) {
  const pendingReturns = returns.filter(
    (r) => r.status === 'Requested' || r.status === 'Approved' || r.status === 'Received'
  ).length;
  const refundedAmount = returns
    .filter((r) => r.status === 'Refunded')
    .reduce((sum, r) => sum + (Number(r.refundAmount) || 0), 0);
  const restockedCount = returns.filter((r) => r.restocked).length;

  return {
    totalReturns: returns.length,
    pendingReturns,
    refundedAmount: Math.round(refundedAmount * 100) / 100,
    restockedCount,
  };
}

export function filterReturnRecords(
  returns: ReturnRecord[],
  search: string,
  statusFilter: ReturnStatus | 'All' = 'All'
): ReturnRecord[] {
  const q = search.trim().toLowerCase();
  return returns.filter((r) => {
    if (statusFilter !== 'All' && r.status !== statusFilter) return false;
    if (!q) return true;
    const haystack = `${r.id} ${r.orderId} ${r.customerName} ${r.customerEmail} ${r.productTitle} ${r.reason} ${r.notes ?? ''}`.toLowerCase();
    return haystack.includes(q);
  });
}

export function resolveSiteDisplayPhotos(cms?: Partial<CmsContent>): SiteDisplayPhotos {
  const raw = cms?.displayPhotos;
  return {
    siteLogo: raw?.siteLogo?.trim() || DEFAULT_DISPLAY_PHOTOS.siteLogo,
    heroPhoto: raw?.heroPhoto?.trim() || DEFAULT_DISPLAY_PHOTOS.heroPhoto,
    collectionWomenPhoto:
      raw?.collectionWomenPhoto?.trim() || DEFAULT_DISPLAY_PHOTOS.collectionWomenPhoto,
    collectionMenPhoto:
      raw?.collectionMenPhoto?.trim() || DEFAULT_DISPLAY_PHOTOS.collectionMenPhoto,
    collectionNewArrivalsPhoto:
      raw?.collectionNewArrivalsPhoto?.trim() || DEFAULT_DISPLAY_PHOTOS.collectionNewArrivalsPhoto,
    collectionSalePhoto:
      raw?.collectionSalePhoto?.trim() || DEFAULT_DISPLAY_PHOTOS.collectionSalePhoto,
    promoPhoto: raw?.promoPhoto?.trim() || DEFAULT_DISPLAY_PHOTOS.promoPhoto,
    aboutPhoto: raw?.aboutPhoto?.trim() || DEFAULT_DISPLAY_PHOTOS.aboutPhoto,
  };
}

export function resolveFlagshipStore(cms?: Partial<CmsContent>): FlagshipStoreInfo {
  const raw = cms?.flagshipStore;
  return {
    name: raw?.name?.trim() || DEFAULT_FLAGSHIP_STORE.name,
    address: raw?.address?.trim() || DEFAULT_FLAGSHIP_STORE.address,
    hours: raw?.hours?.trim() || DEFAULT_FLAGSHIP_STORE.hours,
    email: raw?.email?.trim() || DEFAULT_FLAGSHIP_STORE.email,
    phone: raw?.phone?.trim() || DEFAULT_FLAGSHIP_STORE.phone,
  };
}
