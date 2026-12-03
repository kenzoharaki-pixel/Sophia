import { useCallback, useEffect, useMemo, useState } from 'react';
import { AccountPage } from './components/AccountPage';
import { AdminAuthGate } from './components/AdminAuthGate';
import { AdminDashboard } from './components/AdminDashboard';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutPage } from './components/CheckoutPage';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HomePage } from './components/HomePage';
import { AboutPage, ContactPage, FaqPage, PolicyPage } from './components/InfoPages';
import { ProductDetailPage } from './components/ProductDetailPage';
import { ReceiptModal } from './components/ReceiptModal';
import { SearchOverlay } from './components/SearchOverlay';
import { ShopPage } from './components/ShopPage';
import { WishlistPage } from './components/WishlistPage';
import {
  DEFAULT_CMS,
  DEFAULT_DELIVERY_SETTINGS,
  DEFAULT_DISCOUNTS,
  DEFAULT_PRODUCTS,
} from './data/seedData';
import type {
  AdminAuthStatus,
  CartItem,
  CategoryName,
  CheckoutFormInput,
  CmsContent,
  DeliverySettings,
  DiscountCode,
  Order,
  OrderPaymentStatus,
  OrderStatus,
  Product,
  ReturnRecord,
  ReturnStatus,
  SiteDisplayPhotos,
  User,
} from './types/store';
import {
  resolveFlagshipStore,
  resolveSiteDisplayPhotos,
  validateDiscountCode,
} from './utils/commerce';

const LOCAL_CART_KEY = 'sophia_cart_v1';
const LOCAL_WISHLIST_KEY = 'sophia_wishlist_v1';
const LOCAL_USER_KEY = 'sophia_user_v1';

function parseHashRoute(rawHash: string) {
  const cleaned = rawHash.startsWith('#') ? rawHash.slice(1) : rawHash;
  const [pathPart, queryPart] = (cleaned || '/home').split('?');
  const params = new URLSearchParams(queryPart || '');
  return { path: pathPart || '/home', params };
}

export default function App() {
  const [hash, setHash] = useState<string>(() => window.location.hash || '#/home');
  const [products, setProducts] = useState<Product[]>(DEFAULT_PRODUCTS);
  const [orders, setOrders] = useState<Order[]>([]);
  const [returns, setReturns] = useState<ReturnRecord[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [discounts, setDiscounts] = useState<DiscountCode[]>(DEFAULT_DISCOUNTS);
  const [cms, setCms] = useState<CmsContent>(DEFAULT_CMS);
  const [deliverySettings, setDeliverySettings] = useState<DeliverySettings>(
    DEFAULT_DELIVERY_SETTINGS
  );
  // Admin session token held strictly in React state memory (never localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);
  const [adminAuthStatus, setAdminAuthStatus] = useState<{
    configured: boolean;
    setupRequired: boolean;
    configuredEmail: string;
    hasEnvPassword: boolean;
  }>({
    configured: false,
    setupRequired: false,
    configuredEmail: 'sophiastyle@gmail.com',
    hasEnvPassword: false,
  });
  const [adminStatusLoading, setAdminStatusLoading] = useState(true);
  const [adminOpening, setAdminOpening] = useState(false);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_CART_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [wishlist, setWishlist] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_WISHLIST_KEY);
      return raw ? (JSON.parse(raw) as string[]) : ['p1', 'p4'];
    } catch {
      return ['p1', 'p4'];
    }
  });
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_USER_KEY);
      return raw ? (JSON.parse(raw) as User) : null;
    } catch {
      return null;
    }
  });
  const [activeDiscountCode, setActiveDiscountCode] = useState<string | null>(null);

  const [cartOpen, setCartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  // Sync cart, wishlist, and signed-in user to localStorage
  useEffect(() => {
    localStorage.setItem(LOCAL_CART_KEY, JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem(LOCAL_WISHLIST_KEY, JSON.stringify(wishlist));
  }, [wishlist]);

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(currentUser));
    } else {
      localStorage.removeItem(LOCAL_USER_KEY);
    }
  }, [currentUser]);

  // Load persisted store & admin auth status from Express backend
  useEffect(() => {
    let active = true;
    fetch('/api/bootstrap')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (Array.isArray(data.products)) setProducts(data.products);
        if (Array.isArray(data.discounts)) setDiscounts(data.discounts);
        if (data.cms) setCms(data.cms);
        if (data.deliverySettings) setDeliverySettings(data.deliverySettings);
      })
      .catch(() => {
        // Fallback to seed data silently if API unavailable
      });

    fetch('/api/admin/auth/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((status: AdminAuthStatus | null) => {
        if (!active || !status) return;
        setAdminAuthStatus({
          configured: Boolean(status.configured),
          setupRequired: Boolean(status.setupRequired),
          configuredEmail: status.configuredEmail || 'sophiastyle@gmail.com',
          hasEnvPassword: Boolean(status.hasEnvPassword),
        });
      })
      .catch(() => {})
      .finally(() => {
        if (active) setAdminStatusLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Hash navigation listener
  useEffect(() => {
    const onHashChange = () => setHash(window.location.hash || '#/home');
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((targetHash: string) => {
    window.location.hash = targetHash;
    setHash(targetHash);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const route = useMemo(() => parseHashRoute(hash), [hash]);
  const activeCategory = (route.params.get('cat') as CategoryName) || 'All';
  const cartCount = useMemo(() => cart.reduce((sum, i) => sum + i.qty, 0), [cart]);

  // Cart Actions
  const handleAddToCart = (productId: string, color: string, size: string, qty = 1) => {
    const product = products.find((p) => p.id === productId);
    if (!product || product.stock <= 0) {
      notify('This piece is currently out of stock.');
      return;
    }

    setCart((prev) => {
      const existing = prev.find(
        (i) => i.productId === productId && i.color === color && i.size === size
      );
      if (existing) {
        const nextQty = Math.min(product.stock, existing.qty + qty);
        if (existing.qty + qty > product.stock) {
          notify(`Only ${product.stock} available in stock.`);
        }
        return prev.map((i) =>
          i.productId === productId && i.color === color && i.size === size
            ? { ...i, qty: nextQty }
            : i
        );
      }
      return [...prev, { productId, color, size, qty: Math.min(qty, product.stock) }];
    });
    notify(`Added ${product.title} (${size}) to bag`);
    setCartOpen(true);
  };

  const handleUpdateCartQty = (idx: number, delta: number) => {
    setCart((prev) => {
      const target = prev[idx];
      if (!target) return prev;
      const product = products.find((p) => p.id === target.productId);
      const nextQty = target.qty + delta;
      if (nextQty <= 0) return prev.filter((_, i) => i !== idx);
      if (product && nextQty > product.stock) {
        notify(`Maximum stock available is ${product.stock}.`);
        return prev;
      }
      return prev.map((item, i) => (i === idx ? { ...item, qty: nextQty } : item));
    });
  };

  const handleRemoveCartItem = (idx: number) => {
    setCart((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleApplyPromo = (code: string) => {
    const matched = validateDiscountCode(code, discounts);
    if (!matched) {
      notify('Invalid or inactive promo code.');
      return;
    }
    setActiveDiscountCode(matched.code);
    notify(`Code ${matched.code} applied.`);
  };

  const handleToggleWishlist = (productId: string) => {
    setWishlist((prev) => {
      const exists = prev.includes(productId);
      notify(exists ? 'Removed from wishlist' : 'Saved to wishlist');
      return exists ? prev.filter((id) => id !== productId) : [...prev, productId];
    });
  };

  // Checkout Order Submission
  const handleSubmitOrder = async (form: CheckoutFormInput): Promise<Order | null> => {
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ form, items: cart, discountCode: activeDiscountCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Could not complete order.');
        return null;
      }
      setOrders((prev) => [data.order, ...prev]);
      if (Array.isArray(data.products)) setProducts(data.products);
      setCart([]);
      setActiveDiscountCode(null);
      notify(`Order ${data.order.id} confirmed!`);
      return data.order as Order;
    } catch {
      notify('Network error while placing order.');
      return null;
    }
  };

  // Auth Actions (Customer)
  const handleLogin = async (email: string, password: string): Promise<boolean> => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Invalid credentials.');
        return false;
      }
      setCurrentUser(data.user);
      if (!adminToken) {
        if (Array.isArray(data.orders)) setOrders(data.orders);
        if (Array.isArray(data.returns)) setReturns(data.returns);
      }
      notify(`Welcome back, ${data.user.name}`);
      return true;
    } catch {
      notify('Could not sign in.');
      return false;
    }
  };

  const handleDemoLogin = async () => {
    const ok = await handleLogin('claire@example.com', 'password123');
    if (!ok && users[0]) {
      setCurrentUser(users[0]);
      notify(`Signed in as ${users[0].name}`);
    }
  };

  const handleRegister = async (
    name: string,
    email: string,
    password: string
  ): Promise<boolean> => {
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Registration failed.');
        return false;
      }
      setCurrentUser(data.user);
      if (!adminToken) {
        if (Array.isArray(data.orders)) setOrders(data.orders);
        if (Array.isArray(data.returns)) setReturns(data.returns);
      }
      notify(`Account created for ${data.user.name}`);
      return true;
    } catch {
      notify('Could not create account.');
      return false;
    }
  };

  const handleTrackLookup = async (orderId: string): Promise<Order | null> => {
    try {
      const res = await fetch(`/api/orders/track/${encodeURIComponent(orderId)}`);
      if (!res.ok) return null;
      return (await res.json()) as Order;
    } catch {
      return null;
    }
  };

  // Admin Auth Helpers
  const clearAdminSession = useCallback(
    (message?: string) => {
      setAdminToken(null);
      setAdminEmail(null);
      setOrders([]);
      setReturns([]);
      setUsers([]);
      if (message) notify(message);
    },
    [notify]
  );

  const loadAdminOverview = useCallback(
    async (token: string) => {
      const res = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        clearAdminSession('Admin session expired. Please sign in again.');
        return false;
      }
      if (!res.ok) return false;
      const data = await res.json();
      if (Array.isArray(data.orders)) setOrders(data.orders);
      if (Array.isArray(data.returns)) setReturns(data.returns);
      if (Array.isArray(data.users)) setUsers(data.users);
      return true;
    },
    [clearAdminSession]
  );

  const adminFetch = useCallback(
    async (url: string, init: RequestInit = {}) => {
      const headers = new Headers(init.headers);
      if (adminToken) {
        headers.set('Authorization', `Bearer ${adminToken}`);
      }
      const res = await fetch(url, { ...init, headers });
      if (res.status === 401) {
        clearAdminSession('Admin session expired. Please sign in again.');
      }
      return res;
    },
    [adminToken, clearAdminSession]
  );

  const handleAdminSetup = async (
    email: string,
    password: string
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/admin/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data.error || 'Could not complete admin setup.' };
      }
      setAdminToken(data.token);
      setAdminEmail(data.admin?.email || email);
      setAdminAuthStatus({
        configured: true,
        setupRequired: false,
        configuredEmail: data.admin?.email || email,
        hasEnvPassword: false,
      });
      await loadAdminOverview(data.token);
      notify(`Admin access configured for ${data.admin?.email || email}.`);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error during admin setup.' };
    }
  };

  const handleAdminLogin = async (
    email: string,
    password: string
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.setupRequired) {
          setAdminAuthStatus((prev) => ({ ...prev, configured: false, setupRequired: true }));
        }
        return { ok: false, error: data.error || 'Invalid admin email or password.' };
      }
      setAdminToken(data.token);
      setAdminEmail(data.admin?.email || email);
      setAdminAuthStatus((prev) => ({
        ...prev,
        configured: true,
        setupRequired: false,
      }));
      await loadAdminOverview(data.token);
      notify(`Signed in to Admin Console as ${data.admin?.email || email}.`);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error while signing in.' };
    }
  };

  const handleUpdateAdminCredentials = async (payload: {
    currentPassword: string;
    newEmail: string;
    newPassword: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await adminFetch('/api/admin/auth/credentials', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data.error || 'Could not update admin credentials.' };
      }
      setAdminToken(data.token);
      const nextEmail = data.admin?.email || payload.newEmail.trim().toLowerCase();
      setAdminEmail(nextEmail);
      setAdminAuthStatus((prev) => ({
        ...prev,
        configuredEmail: nextEmail,
      }));
      notify(`Admin login updated to ${nextEmail}.`);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error while updating credentials.' };
    }
  };

  // Auto-enter Admin Dashboard directly when no admin security email/password is configured yet
  useEffect(() => {
    if (
      route.path !== '/admin' ||
      adminStatusLoading ||
      adminToken ||
      !adminAuthStatus.setupRequired
    ) {
      setAdminOpening(false);
      return;
    }
    let active = true;
    setAdminOpening(true);
    fetch('/api/admin/auth/enter-open', { method: 'POST' })
      .then(async (res) => {
        if (!res.ok) return null;
        return res.json();
      })
      .then(async (data) => {
        if (!active || !data?.token) return;
        setAdminOpening(false);
        setAdminToken(data.token);
        setAdminEmail(null);
        await loadAdminOverview(data.token);
      })
      .catch(() => {})
      .finally(() => {
        setAdminOpening(false);
      });
    return () => {
      active = false;
      setAdminOpening(false);
    };
  }, [route.path, adminStatusLoading, adminToken, adminAuthStatus.setupRequired, loadAdminOverview]);

  const handleResetAdminCredentials = async (): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await adminFetch('/api/admin/auth/credentials', {
        method: 'DELETE',
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        return { ok: false, error: data.error || 'Could not remove admin password.' };
      }
      setAdminEmail(null);
      setAdminAuthStatus({
        configured: false,
        setupRequired: true,
        configuredEmail: 'sophiastyle@gmail.com',
        hasEnvPassword: false,
      });
      const openRes = await fetch('/api/admin/auth/enter-open', { method: 'POST' });
      if (openRes.ok) {
        const openData = await openRes.json();
        setAdminToken(openData.token);
        await loadAdminOverview(openData.token);
      } else {
        clearAdminSession();
      }
      notify('Admin password removed. Direct admin entry is active.');
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error while removing admin password.' };
    }
  };

  const handleAdminLogout = async () => {
    const tokenToRevoke = adminToken;
    const wasConfigured = adminAuthStatus.configured;
    clearAdminSession('Logged out of Admin Console.');
    if (tokenToRevoke) {
      await fetch('/api/admin/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenToRevoke}` },
      }).catch(() => {});
    }
    if (!wasConfigured) {
      navigate('#/home');
    }
  };

  // Admin Actions
  const handleSaveProduct = async (product: Partial<Product>, editId?: string) => {
    try {
      const res = await adminFetch(editId ? `/api/products/${editId}` : '/api/products', {
        method: editId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(product),
      });
      const saved = (await res.json()) as Product;
      if (!res.ok) {
        if (res.status !== 401) notify('Failed to save product.');
        return;
      }
      setProducts((prev) =>
        editId ? prev.map((p) => (p.id === editId ? saved : p)) : [saved, ...prev]
      );
      notify(editId ? 'Product updated.' : 'New product published.');
    } catch {
      notify('Error saving product.');
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      const res = await adminFetch(`/api/products/${id}`, { method: 'DELETE' });
      if (!res.ok) return;
      setProducts((prev) => prev.filter((p) => p.id !== id));
      notify('Product removed.');
    } catch {
      notify('Could not delete product.');
    }
  };

  const handleAdjustStock = async (id: string, newStock: number) => {
    const prevProducts = products;
    setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, stock: newStock } : p)));
    const res = await adminFetch(`/api/products/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stock: newStock }),
    }).catch(() => null);
    if (!res || !res.ok) {
      setProducts(prevProducts);
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    const prevOrders = orders;
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
    const res = await adminFetch(`/api/orders/${encodeURIComponent(orderId)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    }).catch(() => null);
    if (!res || !res.ok) {
      setOrders(prevOrders);
      return;
    }
    notify(`Order ${orderId} updated to ${status}`);
  };

  const handleUpdateOrderPaymentStatus = async (
    orderId: string,
    paymentStatus: OrderPaymentStatus
  ) => {
    const prevOrders = orders;
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, paymentStatus } : o)));
    const res = await adminFetch(`/api/orders/${encodeURIComponent(orderId)}/payment-status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentStatus }),
    }).catch(() => null);
    if (!res || !res.ok) {
      setOrders(prevOrders);
      if (res && res.status !== 401) {
        notify('Could not update payment status.');
      }
      return;
    }
    const updated = (await res.json().catch(() => null)) as Order | null;
    if (updated) {
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
    }
    notify(`Order ${orderId} marked as ${paymentStatus}`);
  };

  const handleCreateDiscount = async (discount: {
    code: string;
    type: 'percentage' | 'fixed';
    value: number;
  }) => {
    const res = await adminFetch('/api/discounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(discount),
    });
    const data = await res.json();
    if (!res.ok) {
      if (res.status !== 401) notify(data.error || 'Could not create discount.');
      return;
    }
    setDiscounts(data);
    notify(`Code ${discount.code} created.`);
  };

  const handleToggleDiscount = async (code: string) => {
    const res = await adminFetch(`/api/discounts/${encodeURIComponent(code)}`, { method: 'PATCH' });
    if (res.ok) setDiscounts(await res.json());
  };

  const handleDeleteDiscount = async (code: string) => {
    const res = await adminFetch(`/api/discounts/${encodeURIComponent(code)}`, { method: 'DELETE' });
    if (res.ok) setDiscounts(await res.json());
  };

  const handleSaveCms = async (nextCms: CmsContent) => {
    const res = await adminFetch('/api/cms', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(nextCms),
    });
    if (res.ok) {
      setCms(await res.json());
      notify('Storefront content published.');
    }
  };

  const handleSaveCodNote = async (nextNote: string): Promise<boolean> => {
    const res = await adminFetch('/api/cms', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...cms, codNote: nextNote.trim() }),
    }).catch(() => null);
    if (!res || !res.ok) {
      if (res && res.status !== 401) notify('Could not save Cash on Delivery note.');
      return false;
    }
    setCms(await res.json());
    notify('Cash on Delivery note updated.');
    return true;
  };

  const handleSaveDisplayPhotos = async (
    displayPhotos: SiteDisplayPhotos,
    productImages: Record<string, string>
  ): Promise<boolean> => {
    try {
      const res = await adminFetch('/api/display-photos', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayPhotos, productImages }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status !== 401) notify(data.error || 'Could not save display photos.');
        return false;
      }
      if (data.cms) setCms(data.cms);
      if (Array.isArray(data.products)) setProducts(data.products);
      notify('All site display photos updated.');
      return true;
    } catch {
      notify('Network error while saving display photos.');
      return false;
    }
  };

  const handleSaveDeliverySettings = async (nextSettings: DeliverySettings) => {
    const res = await adminFetch('/api/delivery-settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(nextSettings),
    });
    const data = await res.json();
    if (!res.ok) {
      if (res.status !== 401) notify(data.error || 'Could not update delivery charge.');
      return;
    }
    setDeliverySettings(data);
    notify('Delivery charge settings updated.');
  };

  const handleCreateReturn = async (
    payload: Omit<ReturnRecord, 'id' | 'date' | 'restocked'> & { restock?: boolean }
  ): Promise<boolean> => {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (adminToken) {
        headers.Authorization = `Bearer ${adminToken}`;
      }
      const res = await fetch('/api/returns', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Could not record return item.');
        return false;
      }
      if (Array.isArray(data.returns)) setReturns(data.returns);
      if (Array.isArray(data.products)) setProducts(data.products);
      notify(`Return record ${data.record.id} saved.`);
      return true;
    } catch {
      notify('Network error while recording return.');
      return false;
    }
  };

  const handleUpdateReturn = async (
    id: string,
    patch: { status?: ReturnStatus; notes?: string; refundAmount?: number; restock?: boolean }
  ) => {
    try {
      const res = await adminFetch(`/api/returns/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status !== 401) notify(data.error || 'Could not update return record.');
        return;
      }
      if (Array.isArray(data.returns)) setReturns(data.returns);
      if (Array.isArray(data.products)) setProducts(data.products);
      if (patch.restock) {
        notify(`Stock restored for ${id}.`);
      } else if (patch.status) {
        notify(`Return ${id} updated to ${patch.status}.`);
      }
    } catch {
      notify('Could not update return record.');
    }
  };

  const handleDeleteReturn = async (id: string) => {
    try {
      const res = await adminFetch(`/api/returns/${encodeURIComponent(id)}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) return;
      if (Array.isArray(data.returns)) setReturns(data.returns);
      notify(`Return ${id} removed.`);
    } catch {
      notify('Could not delete return record.');
    }
  };

  const handleResetDemo = async () => {
    const res = await adminFetch('/api/reset-demo', { method: 'POST' });
    if (res.ok) {
      const data = await res.json();
      setProducts(data.products);
      setOrders(data.orders);
      if (Array.isArray(data.returns)) setReturns(data.returns);
      setUsers(data.users);
      setDiscounts(data.discounts);
      setCms(data.cms);
      if (data.deliverySettings) setDeliverySettings(data.deliverySettings);
      notify('Demo catalog and orders restored.');
    }
  };

  const handleSubscribeNewsletter = async (email: string): Promise<boolean> => {
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      if (!res.ok) {
        notify('Please enter a valid email address.');
        return false;
      }
      notify('Welcome to the House of SOPHIA.');
      return true;
    } catch {
      return false;
    }
  };

  const handleSubmitInquiry = async (inquiry: {
    name: string;
    email: string;
    orderRef: string;
    message: string;
  }): Promise<boolean> => {
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(inquiry),
      });
      if (!res.ok) {
        notify('Please complete all required fields.');
        return false;
      }
      notify('Inquiry received. Our concierge will respond within 24 hours.');
      return true;
    } catch {
      return false;
    }
  };

  const renderMainContent = () => {
    if (route.path === '/shop') {
      return (
        <ShopPage
          products={products}
          category={activeCategory}
          wishlist={wishlist}
          onNavigate={navigate}
          onToggleWishlist={handleToggleWishlist}
          onQuickAdd={(pid, col, sz) => handleAddToCart(pid, col, sz, 1)}
        />
      );
    }

    if (route.path.startsWith('/product/')) {
      const pid = route.path.replace('/product/', '');
      const prod = products.find((p) => p.id === pid);
      const initialColor = route.params.get('color') || undefined;
      return (
        <ProductDetailPage
          product={prod}
          allProducts={products}
          wishlist={wishlist}
          deliverySettings={deliverySettings}
          initialColor={initialColor}
          onNavigate={navigate}
          onAddToCart={handleAddToCart}
          onToggleWishlist={handleToggleWishlist}
        />
      );
    }

    switch (route.path) {
      case '/checkout':
        return (
          <CheckoutPage
            cart={cart}
            products={products}
            discounts={discounts}
            activeDiscountCode={activeDiscountCode}
            deliverySettings={deliverySettings}
            codNote={cms.codNote ?? DEFAULT_CMS.codNote ?? ''}
            isAdminSignedIn={Boolean(adminToken)}
            onSaveCodNote={handleSaveCodNote}
            currentUser={currentUser}
            onApplyPromo={handleApplyPromo}
            onSubmitOrder={handleSubmitOrder}
            onPrintReceipt={(order) => setReceiptOrder(order)}
            onNavigate={navigate}
          />
        );
      case '/account':
        return (
          <AccountPage
            currentUser={currentUser}
            orders={orders}
            returns={returns}
            initialTrackId={route.params.get('track') || ''}
            onLogin={handleLogin}
            onRegister={handleRegister}
            onDemoLogin={handleDemoLogin}
            onLogout={() => {
              setCurrentUser(null);
              notify('Signed out');
            }}
            onTrackLookup={handleTrackLookup}
            onPrintReceipt={(order) => setReceiptOrder(order)}
            onRequestReturn={handleCreateReturn}
          />
        );
      case '/wishlist':
        return (
          <WishlistPage
            products={products}
            wishlist={wishlist}
            onNavigate={navigate}
            onToggleWishlist={handleToggleWishlist}
            onQuickAdd={(pid, col, sz) => handleAddToCart(pid, col, sz, 1)}
          />
        );
      case '/about':
        return <AboutPage aboutPhoto={resolveSiteDisplayPhotos(cms).aboutPhoto} onNavigate={navigate} />;
      case '/contact':
        return (
          <ContactPage
            flagshipStore={resolveFlagshipStore(cms)}
            onSubmitInquiry={handleSubmitInquiry}
          />
        );
      case '/faq':
        return <FaqPage />;
      case '/shipping':
        return <PolicyPage type="shipping" />;
      case '/returns':
        return <PolicyPage type="returns" />;
      case '/privacy':
        return <PolicyPage type="privacy" />;
      case '/admin':
        if (!adminToken) {
          if (adminStatusLoading || adminOpening || adminAuthStatus.setupRequired) {
            return (
              <div className="mx-auto max-w-[540px] px-4 py-16 text-center">
                <div className="border border-[#ECCFD7] bg-[#FFF7F9] px-6 py-10 text-xs tracking-[0.14em] text-[#665156] uppercase">
                  Opening Admin Console...
                </div>
              </div>
            );
          }
          return (
            <AdminAuthGate
              setupRequired={adminAuthStatus.setupRequired}
              configuredEmail={adminAuthStatus.configuredEmail}
              loadingStatus={adminStatusLoading}
              onSetup={handleAdminSetup}
              onLogin={handleAdminLogin}
              onNavigate={navigate}
            />
          );
        }
        return (
          <AdminDashboard
            products={products}
            orders={orders}
            returns={returns}
            users={users}
            discounts={discounts}
            cms={cms}
            deliverySettings={deliverySettings}
            onSaveProduct={handleSaveProduct}
            onDeleteProduct={handleDeleteProduct}
            onAdjustStock={handleAdjustStock}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onUpdateOrderPaymentStatus={handleUpdateOrderPaymentStatus}
            onCreateReturn={handleCreateReturn}
            onUpdateReturn={handleUpdateReturn}
            onDeleteReturn={handleDeleteReturn}
            onCreateDiscount={handleCreateDiscount}
            onToggleDiscount={handleToggleDiscount}
            onDeleteDiscount={handleDeleteDiscount}
            onSaveCms={handleSaveCms}
            onSaveDisplayPhotos={handleSaveDisplayPhotos}
            onSaveDeliverySettings={handleSaveDeliverySettings}
            onPrintReceipt={(order) => setReceiptOrder(order)}
            onResetDemo={handleResetDemo}
            adminEmail={adminEmail || undefined}
            configuredAdminEmail={adminAuthStatus.configuredEmail}
            adminSecurityEnabled={adminAuthStatus.configured}
            hasEnvPassword={adminAuthStatus.hasEnvPassword}
            onEnableAdminSecurity={handleAdminSetup}
            onUpdateAdminCredentials={handleUpdateAdminCredentials}
            onResetAdminCredentials={handleResetAdminCredentials}
            onAdminLogout={handleAdminLogout}
          />
        );
      case '/home':
      default:
        return (
          <HomePage
            cms={cms}
            products={products}
            wishlist={wishlist}
            onNavigate={navigate}
            onToggleWishlist={handleToggleWishlist}
            onQuickAdd={(pid, col, sz) => handleAddToCart(pid, col, sz, 1)}
          />
        );
    }
  };

  const resolvedPhotos = resolveSiteDisplayPhotos(cms);

  return (
    <div className="flex min-h-screen flex-col bg-[#FCEEF2] text-[#1E1417]">
      <Header
        announcement={cms.announcement}
        logoUrl={resolvedPhotos.siteLogo}
        currentPath={route.path}
        activeCategory={activeCategory}
        cartCount={cartCount}
        wishlistCount={wishlist.length}
        isSignedIn={Boolean(currentUser)}
        isAdminSignedIn={Boolean(adminToken)}
        onNavigate={navigate}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenCart={() => setCartOpen(true)}
      />

      <main className="flex-1">{renderMainContent()}</main>

      <Footer
        logoUrl={resolvedPhotos.siteLogo}
        isAdminSignedIn={Boolean(adminToken)}
        onNavigate={navigate}
        onSubscribeNewsletter={handleSubscribeNewsletter}
      />

      <CartDrawer
        open={cartOpen}
        cart={cart}
        products={products}
        activeDiscountCode={activeDiscountCode}
        discounts={discounts}
        deliverySettings={deliverySettings}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onApplyPromo={handleApplyPromo}
        onCheckout={() => {
          setCartOpen(false);
          navigate('#/checkout');
        }}
        onExplore={() => {
          setCartOpen(false);
          navigate('#/shop?cat=New Arrivals');
        }}
      />

      <SearchOverlay
        open={searchOpen}
        products={products}
        wishlist={wishlist}
        onClose={() => setSearchOpen(false)}
        onNavigate={navigate}
        onToggleWishlist={handleToggleWishlist}
        onQuickAdd={(pid, col, sz) => {
          setSearchOpen(false);
          handleAddToCart(pid, col, sz, 1);
        }}
      />

      <ReceiptModal order={receiptOrder} onClose={() => setReceiptOrder(null)} />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed bottom-6 left-6 z-50 border border-[#ECCFD7] bg-[#1E1417] px-5 py-3 text-xs tracking-[0.06em] text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
