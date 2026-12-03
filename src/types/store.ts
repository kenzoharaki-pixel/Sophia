export type CategoryName = 'All' | 'Women' | 'Men' | 'New Arrivals' | 'Sale';

export type GarmentSilhouette =
  | 'coat'
  | 'blazer'
  | 'shirt'
  | 'trousers'
  | 'dress'
  | 'knit'
  | 'tote'
  | 'scarf'
  | 'cap'
  | 'socks'
  | 'shoes';

export type PaymentMethod = 'cod';
export type OrderPaymentMethod = PaymentMethod | 'card' | 'fawran' | 'gcash';

export interface DeliverySettings {
  deliveryCharge: number;
  freeDeliveryEnabled: boolean;
  freeDeliveryThreshold: number;
  qatarLocationCharges: Record<string, number>;
  uaeDeliveryCharge: number;
  uaeLocationCharges: Record<string, number>;
  customLocationCharges?: Record<string, number>;
}

export interface Product {
  id: string;
  title: string;
  sku: string;
  categories: Exclude<CategoryName, 'All'>[];
  price: number;
  salePrice: number | null;
  description: string;
  composition: string;
  sizes: string[];
  colors: string[];
  colorHexes?: Record<string, string>;
  colorImages?: Record<string, string>;
  silhouette: GarmentSilhouette;
  imageUrl: string;
  stock: number;
  bestseller: boolean;
  featured: boolean;
}

export interface CartItem {
  productId: string;
  color: string;
  size: string;
  qty: number;
}

export type OrderStatus = 'Placed' | 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled';
export type OrderPaymentStatus = 'Paid' | 'Unpaid';

export interface OrderItem {
  productId: string;
  title: string;
  color: string;
  size: string;
  price: number;
  qty: number;
}

export interface Order {
  id: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  discountCode: string | null;
  shipping: number;
  total: number;
  status: OrderStatus;
  date: string;
  paymentMethod: OrderPaymentMethod;
  paymentLast4: string;
  paymentStatus?: OrderPaymentStatus;
}

export interface User {
  id: string;
  name: string;
  email: string;
  password?: string;
  address: string;
  city?: string;
  zip?: string;
  country?: string;
  joined: string;
}

export interface DiscountCode {
  code: string;
  type: 'percentage' | 'fixed';
  value: number;
  active: boolean;
}

export interface SiteDisplayPhotos {
  siteLogo: string;
  heroPhoto: string;
  collectionWomenPhoto: string;
  collectionMenPhoto: string;
  collectionNewArrivalsPhoto: string;
  collectionSalePhoto: string;
  promoPhoto: string;
  aboutPhoto: string;
}

export interface FlagshipStoreInfo {
  name: string;
  address: string;
  hours: string;
  email: string;
  phone: string;
}

export interface CmsContent {
  announcement: string;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  promoEyebrow: string;
  promoTitle: string;
  promoBody: string;
  codNote?: string;
  flagshipStore?: FlagshipStoreInfo;
  displayPhotos?: SiteDisplayPhotos;
}

export type ReturnStatus = 'Requested' | 'Approved' | 'Received' | 'Refunded' | 'Rejected';

export interface ReturnRecord {
  id: string;
  orderId: string;
  customerName: string;
  customerEmail: string;
  productId: string;
  productTitle: string;
  color: string;
  size: string;
  qty: number;
  reason: string;
  status: ReturnStatus;
  refundAmount: number;
  restocked: boolean;
  date: string;
  notes?: string;
}

export interface ContactInquiry {
  id: string;
  name: string;
  email: string;
  orderRef: string;
  message: string;
  date: string;
}

export interface AdminCredential {
  email: string;
  passwordHash: string;
  updatedAt: string;
}

export interface AdminAuthStatus {
  configured: boolean;
  setupRequired: boolean;
  configuredEmail: string;
  hasEnvPassword?: boolean;
  authenticated: boolean;
  admin: { email: string; role: 'admin' } | null;
}

export interface StoreSnapshot {
  products: Product[];
  orders: Order[];
  returns: ReturnRecord[];
  users: User[];
  discounts: DiscountCode[];
  cms: CmsContent;
  deliverySettings: DeliverySettings;
  newsletterSubscribers: string[];
  inquiries: ContactInquiry[];
  adminCredential?: AdminCredential;
}

export interface ProductFilterOptions {
  category: CategoryName;
  search: string;
  size: string;
  color: string;
  silhouette?: GarmentSilhouette | '';
  maxPrice: number;
  sort: 'featured' | 'price-asc' | 'price-desc' | 'newest';
}

export interface CheckoutFormInput {
  name: string;
  email: string;
  phone: string;
  street: string;
  city: string;
  deliveryLocation?: string;
  zip: string;
  country: string;
  paymentMethod: PaymentMethod;
}
