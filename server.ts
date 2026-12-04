import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { createAdminAuthService } from './serverAuth.ts';
import { createInitialStoreSnapshot } from './src/data/seedData.ts';
import type {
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
  StoreSnapshot,
  User,
} from './src/types/store.ts';
import { calculateCartTotals, validateCheckoutForm } from './src/utils/commerce.ts';

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'store.json');

function loadStore(): StoreSnapshot {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<StoreSnapshot>;
      const base = createInitialStoreSnapshot();
      const products = parsed.products ?? base.products;
      let migrated = false;

      if (!parsed.deliverySettings || !parsed.deliverySettings.qatarLocationCharges) {
        for (const seedProduct of base.products) {
          if (!products.some((p) => p.id === seedProduct.id)) {
            products.push(seedProduct);
          }
        }
        migrated = true;
      }

      const mergedDeliverySettings: DeliverySettings = {
        deliveryCharge:
          parsed.deliverySettings?.deliveryCharge ?? base.deliverySettings.deliveryCharge,
        freeDeliveryEnabled: false,
        freeDeliveryThreshold:
          parsed.deliverySettings?.freeDeliveryThreshold ??
          base.deliverySettings.freeDeliveryThreshold,
        qatarLocationCharges: {
          ...base.deliverySettings.qatarLocationCharges,
          ...(parsed.deliverySettings?.qatarLocationCharges ?? {}),
        },
        uaeDeliveryCharge:
          parsed.deliverySettings?.uaeDeliveryCharge ?? base.deliverySettings.uaeDeliveryCharge,
        uaeLocationCharges: {
          ...base.deliverySettings.uaeLocationCharges,
          ...(parsed.deliverySettings?.uaeLocationCharges ?? {}),
        },
        customLocationCharges: {
          ...(parsed.deliverySettings?.customLocationCharges ?? {}),
        },
      };

      const mergedCms: CmsContent = {
        ...base.cms,
        ...(parsed.cms ?? {}),
        flagshipStore: {
          ...base.cms.flagshipStore!,
          ...(parsed.cms?.flagshipStore ?? {}),
        },
        displayPhotos: {
          ...base.cms.displayPhotos!,
          ...(parsed.cms?.displayPhotos ?? {}),
        },
      };
      if (mergedCms.announcement && mergedCms.announcement.includes('$250')) {
        mergedCms.announcement = mergedCms.announcement.replace(/\$250/g, 'QAR 250');
        migrated = true;
      }
      if (
        mergedCms.announcement &&
        mergedCms.announcement.toLowerCase().includes('complimentary express shipping')
      ) {
        mergedCms.announcement = base.cms.announcement;
        migrated = true;
      }
      if (parsed.deliverySettings?.freeDeliveryEnabled) {
        migrated = true;
      }

      if (
        !parsed.returns ||
        !parsed.cms?.displayPhotos ||
        parsed.cms?.codNote === undefined ||
        !parsed.cms?.flagshipStore
      ) {
        migrated = true;
      }

      const snapshot: StoreSnapshot = {
        products,
        orders: parsed.orders ?? base.orders,
        returns: parsed.returns ?? base.returns,
        users: parsed.users ?? base.users,
        discounts: parsed.discounts ?? base.discounts,
        cms: mergedCms,
        deliverySettings: mergedDeliverySettings,
        newsletterSubscribers: parsed.newsletterSubscribers ?? [],
        inquiries: parsed.inquiries ?? [],
      };
      if (parsed.adminCredential) {
        migrated = true;
      }
      if (migrated) {
        saveStore(snapshot);
      }
      return snapshot;
    }
  } catch (err) {
    console.error('Failed to read store.json, using initial seed:', err);
  }
  const initial = createInitialStoreSnapshot();
  saveStore(initial);
  return initial;
}

function saveStore(snapshot: StoreSnapshot): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(snapshot, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to persist store.json:', err);
  }
}

function sanitizeUsers(users: User[]): User[] {
  return users.map(({ password: _pw, ...safe }) => safe);
}

let store = loadStore();
const adminAuth = createAdminAuthService();

function requireAdmin(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const admin = adminAuth.verifyBearerHeader(req.headers.authorization);
  if (!admin) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  next();
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '10mb' }));

  // Admin Auth Status & Direct Session Entry
  app.get('/api/admin/auth/status', (req, res) => {
    const status = adminAuth.getStatus(undefined);
    const admin = adminAuth.verifyBearerHeader(req.headers.authorization);
    res.json({
      configured: false,
      setupRequired: true,
      configuredEmail: status.configuredEmail,
      hasEnvPassword: false,
      authenticated: Boolean(admin),
      admin,
    });
  });

  app.post('/api/admin/auth/enter-open', (_req, res) => {
    if (store.adminCredential) {
      delete store.adminCredential;
      saveStore(store);
    }
    const result = adminAuth.enterOpenSession(undefined);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({
      token: result.token,
      admin: result.admin,
      setupRequired: false,
    });
  });

  app.post('/api/admin/auth/setup', (req, res) => {
    const { email, password } = (req.body || {}) as { email?: string; password?: string };
    const result = adminAuth.claimFirstRunCredential(
      { email, password },
      store.adminCredential
    );
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    store.adminCredential = result.credential;
    saveStore(store);
    res.status(201).json({
      token: result.token,
      admin: result.admin,
    });
  });

  app.post('/api/admin/auth/login', (req, res) => {
    const { email, password } = (req.body || {}) as { email?: string; password?: string };
    const result = adminAuth.verifyAdminLogin(
      { email, password },
      store.adminCredential
    );
    if (!result.ok) {
      res.status(result.status).json({
        error: result.error,
        setupRequired: Boolean(result.setupRequired),
      });
      return;
    }
    res.json({
      token: result.token,
      admin: result.admin,
    });
  });

  app.patch('/api/admin/auth/credentials', requireAdmin, (req, res) => {
    const { currentPassword, newEmail, newPassword } = (req.body || {}) as {
      currentPassword?: string;
      newEmail?: string;
      newPassword?: string;
    };
    const result = adminAuth.updateCredential(
      { currentPassword, newEmail, newPassword },
      store.adminCredential
    );
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    store.adminCredential = result.credential;
    saveStore(store);
    adminAuth.revokeBearerHeader(req.headers.authorization);
    res.json({
      token: result.token,
      admin: result.admin,
    });
  });

  app.delete('/api/admin/auth/credentials', requireAdmin, (req, res) => {
    delete store.adminCredential;
    saveStore(store);
    adminAuth.revokeBearerHeader(req.headers.authorization);
    res.json({ ok: true, setupRequired: true });
  });

  app.post('/api/admin/auth/logout', (req, res) => {
    adminAuth.revokeBearerHeader(req.headers.authorization);
    res.json({ ok: true });
  });

  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    res.json({
      orders: store.orders,
      returns: store.returns,
      users: sanitizeUsers(store.users),
    });
  });

  // Public storefront bootstrap (no customer PII)
  app.get('/api/bootstrap', (_req, res) => {
    res.json({
      products: store.products,
      discounts: store.discounts,
      cms: store.cms,
      deliverySettings: store.deliverySettings,
    });
  });

  // Reset demo data (admin only; preserves adminCredential)
  app.post('/api/reset-demo', requireAdmin, (_req, res) => {
    const preservedCredential = store.adminCredential;
    store = createInitialStoreSnapshot();
    if (preservedCredential) {
      store.adminCredential = preservedCredential;
    }
    saveStore(store);
    res.json({
      products: store.products,
      orders: store.orders,
      returns: store.returns,
      users: sanitizeUsers(store.users),
      discounts: store.discounts,
      cms: store.cms,
      deliverySettings: store.deliverySettings,
    });
  });

  // Products CRUD (admin only)
  app.post('/api/products', requireAdmin, (req, res) => {
    const body = req.body as Partial<Product>;
    if (!body.title || typeof body.price !== 'number') {
      res.status(400).json({ error: 'Title and numeric price are required.' });
      return;
    }
    const product: Product = {
      id: body.id || `p${Date.now()}`,
      sku: body.sku || `SPH-${Date.now().toString().slice(-5)}`,
      title: body.title.trim(),
      categories: body.categories?.length ? body.categories : ['New Arrivals'],
      price: Math.max(1, Number(body.price)),
      salePrice: body.salePrice ? Math.max(1, Number(body.salePrice)) : null,
      description: body.description?.trim() || 'Architectural wardrobe essential.',
      composition: body.composition?.trim() || '100% Certified Natural Fibers.',
      sizes: body.sizes?.length ? body.sizes : ['XS', 'S', 'M', 'L'],
      colors: body.colors?.length ? body.colors : ['Obsidian', 'Warm Stone'],
      colorHexes: body.colorHexes && typeof body.colorHexes === 'object' ? body.colorHexes : undefined,
      colorImages:
        body.colorImages && typeof body.colorImages === 'object' ? body.colorImages : undefined,
      silhouette: body.silhouette || 'coat',
      imageUrl: body.imageUrl?.trim() || '',
      stock: Math.max(0, Number(body.stock ?? 10)),
      bestseller: Boolean(body.bestseller),
      featured: body.featured !== undefined ? Boolean(body.featured) : true,
    };
    store.products.unshift(product);
    saveStore(store);
    res.status(201).json(product);
  });

  app.patch('/api/products/:id', requireAdmin, (req, res) => {
    const idx = store.products.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const patch = req.body as Partial<Product>;
    store.products[idx] = { ...store.products[idx], ...patch, id: store.products[idx].id };
    saveStore(store);
    res.json(store.products[idx]);
  });

  app.delete('/api/products/:id', requireAdmin, (req, res) => {
    const before = store.products.length;
    store.products = store.products.filter((p) => p.id !== req.params.id);
    if (store.products.length === before) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    saveStore(store);
    res.json({ ok: true });
  });

  // Orders & Tracking
  app.post('/api/orders', (req, res) => {
    const { form, items, discountCode } = req.body as {
      form: Parameters<typeof validateCheckoutForm>[0];
      items: { productId: string; color: string; size: string; qty: number }[];
      discountCode: string | null;
    };

    if (!items || !Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'Shopping bag cannot be empty.' });
      return;
    }
    const errors = validateCheckoutForm(form);
    if (Object.keys(errors).length > 0) {
      res.status(400).json({ error: 'Invalid checkout details.', errors });
      return;
    }

    const totals = calculateCartTotals(
      items,
      store.products,
      discountCode,
      store.discounts,
      store.deliverySettings,
      { country: form.country, location: form.deliveryLocation || form.city }
    );
    const orderItems: Order['items'] = [];

    for (const cartItem of items) {
      const product = store.products.find((p) => p.id === cartItem.productId);
      if (!product) continue;
      if (product.stock < cartItem.qty) {
        res.status(409).json({ error: `Insufficient stock for ${product.title}.` });
        return;
      }
      product.stock = Math.max(0, product.stock - cartItem.qty);
      const unitPrice =
        product.salePrice !== null && product.salePrice < product.price
          ? product.salePrice
          : product.price;
      orderItems.push({
        productId: product.id,
        title: product.title,
        color: cartItem.color,
        size: cartItem.size,
        price: unitPrice,
        qty: cartItem.qty,
      });
    }

    const orderId = `SPH-${Math.floor(10000 + Math.random() * 89999)}`;
    const normalizedPaymentMethod = 'cod' as const;
    const last4 = 'COD';

    const newOrder: Order = {
      id: orderId,
      customerName: form.name.trim(),
      customerEmail: form.email.trim(),
      customerPhone: form.phone.trim(),
      shippingAddress: `${form.street.trim()}, ${form.city.trim()} ${form.zip.trim()}, ${form.country.trim()}`,
      items: orderItems,
      subtotal: totals.subtotal,
      discount: totals.discountAmt,
      discountCode: totals.appliedDiscountCode,
      shipping: totals.shipping,
      total: totals.total,
      status: 'Placed',
      date: new Date().toISOString().slice(0, 10),
      paymentMethod: normalizedPaymentMethod,
      paymentLast4: last4,
      paymentStatus: 'Unpaid',
    };

    store.orders.unshift(newOrder);
    saveStore(store);
    res.status(201).json({ order: newOrder, products: store.products });
  });

  app.patch('/api/orders/:id/status', requireAdmin, (req, res) => {
    const { status } = req.body as { status: OrderStatus };
    const order = store.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    order.status = status;
    saveStore(store);
    res.json(order);
  });

  app.patch('/api/orders/:id/payment-status', requireAdmin, (req, res) => {
    const { paymentStatus } = req.body as { paymentStatus?: OrderPaymentStatus };
    if (paymentStatus !== 'Paid' && paymentStatus !== 'Unpaid') {
      res.status(400).json({ error: 'Payment status must be Paid or Unpaid.' });
      return;
    }
    const order = store.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    order.paymentStatus = paymentStatus;
    saveStore(store);
    res.json(order);
  });

  app.get('/api/orders/track/:id', (req, res) => {
    const order = store.orders.find(
      (o) => o.id.toUpperCase() === req.params.id.trim().toUpperCase()
    );
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    res.json(order);
  });

  // Return Item Records (customers can submit a Requested return for their own order; admins can specify status/restock)
  app.post('/api/returns', (req, res) => {
    const isAdmin = Boolean(adminAuth.verifyBearerHeader(req.headers.authorization));
    const body = req.body as Partial<ReturnRecord> & { restock?: boolean };
    const orderId = (body.orderId || '').trim().toUpperCase();
    const customerName = (body.customerName || '').trim();
    const customerEmail = (body.customerEmail || '').trim();
    const productTitle = (body.productTitle || '').trim();
    const reason = (body.reason || '').trim();
    const qty = Math.max(1, Math.floor(Number(body.qty ?? 1)));

    if (!orderId || !customerName || !productTitle || !reason) {
      res
        .status(400)
        .json({ error: 'Order ID, customer name, item title, and return reason are required.' });
      return;
    }

    if (!isAdmin) {
      const matchedOrder = store.orders.find(
        (o) =>
          o.id.toUpperCase() === orderId &&
          o.customerEmail.toLowerCase() === customerEmail.toLowerCase()
      );
      if (!matchedOrder) {
        res.status(403).json({ error: 'Order could not be verified for return request.' });
        return;
      }
    }

    const matchedProduct =
      (body.productId && store.products.find((p) => p.id === body.productId)) ||
      store.products.find((p) => p.title.toLowerCase() === productTitle.toLowerCase());

    const refundAmount = isAdmin
      ? Math.max(0, Math.round((Number(body.refundAmount ?? 0) || 0) * 100) / 100)
      : Math.max(
          0,
          Math.round(
            ((matchedProduct ? (matchedProduct.salePrice ?? matchedProduct.price) : 0) * qty) * 100
          ) / 100
        );

    const allowedStatuses: ReturnStatus[] = [
      'Requested',
      'Approved',
      'Received',
      'Refunded',
      'Rejected',
    ];
    const status: ReturnStatus =
      isAdmin && body.status && allowedStatuses.includes(body.status) ? body.status : 'Requested';

    let restocked = false;
    if (isAdmin && body.restock && matchedProduct) {
      matchedProduct.stock += qty;
      restocked = true;
    }

    const record: ReturnRecord = {
      id: `RET-${Math.floor(10000 + Math.random() * 89999)}`,
      orderId,
      customerName,
      customerEmail,
      productId: matchedProduct?.id || body.productId || '',
      productTitle: matchedProduct?.title || productTitle,
      color: (body.color || 'Default').trim(),
      size: (body.size || 'One Size').trim(),
      qty,
      reason,
      status,
      refundAmount,
      restocked,
      date: new Date().toISOString().slice(0, 10),
      notes: (body.notes || '').trim() || undefined,
    };

    store.returns.unshift(record);
    saveStore(store);
    if (isAdmin) {
      res.status(201).json({ record, returns: store.returns, products: store.products });
    } else {
      const ownReturns = store.returns.filter(
        (r) => r.customerEmail.toLowerCase() === customerEmail.toLowerCase()
      );
      res.status(201).json({ record, returns: ownReturns });
    }
  });

  app.patch('/api/returns/:id', requireAdmin, (req, res) => {
    const record = store.returns.find((r) => r.id === req.params.id);
    if (!record) {
      res.status(404).json({ error: 'Return record not found.' });
      return;
    }

    const body = req.body as Partial<ReturnRecord> & { restock?: boolean };
    const allowedStatuses: ReturnStatus[] = [
      'Requested',
      'Approved',
      'Received',
      'Refunded',
      'Rejected',
    ];
    if (body.status && allowedStatuses.includes(body.status)) {
      record.status = body.status;
    }
    if (body.notes !== undefined) {
      record.notes = body.notes.trim() || undefined;
    }
    if (body.refundAmount !== undefined && Number.isFinite(Number(body.refundAmount))) {
      record.refundAmount = Math.max(0, Math.round(Number(body.refundAmount) * 100) / 100);
    }
    if (body.restock && !record.restocked) {
      const matchedProduct =
        (record.productId && store.products.find((p) => p.id === record.productId)) ||
        store.products.find((p) => p.title.toLowerCase() === record.productTitle.toLowerCase());
      if (matchedProduct) {
        matchedProduct.stock += record.qty;
      }
      record.restocked = true;
    }

    saveStore(store);
    res.json({ record, returns: store.returns, products: store.products });
  });

  app.delete('/api/returns/:id', requireAdmin, (req, res) => {
    const before = store.returns.length;
    store.returns = store.returns.filter((r) => r.id !== req.params.id);
    if (store.returns.length === before) {
      res.status(404).json({ error: 'Return record not found.' });
      return;
    }
    saveStore(store);
    res.json({ returns: store.returns });
  });

  // Customer Accounts
  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body as { email?: string; password?: string };
    const found = store.users.find(
      (u) => u.email.toLowerCase() === (email || '').trim().toLowerCase() && u.password === password
    );
    if (!found) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const { password: _pw, ...safeUser } = found;
    const customerEmail = safeUser.email.toLowerCase();
    const customerOrders = store.orders.filter(
      (o) => o.customerEmail.toLowerCase() === customerEmail
    );
    const customerReturns = store.returns.filter(
      (r) => r.customerEmail.toLowerCase() === customerEmail
    );
    res.json({ user: safeUser, orders: customerOrders, returns: customerReturns });
  });

  app.post('/api/auth/register', (req, res) => {
    const { name, email, password } = req.body as {
      name?: string;
      email?: string;
      password?: string;
    };
    if (!name?.trim() || !email?.trim() || !password?.trim()) {
      res.status(400).json({ error: 'Name, email, and password are required.' });
      return;
    }
    if (store.users.some((u) => u.email.toLowerCase() === email.trim().toLowerCase())) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    const created: User = {
      id: `u${Date.now()}`,
      name: name.trim(),
      email: email.trim(),
      password,
      address: '',
      joined: new Date().toISOString().slice(0, 10),
    };
    store.users.push(created);
    saveStore(store);
    const { password: _pw, ...safeUser } = created;
    res.status(201).json({ user: safeUser, orders: [], returns: [] });
  });

  // Discounts (admin only)
  app.post('/api/discounts', requireAdmin, (req, res) => {
    const { code, type, value } = req.body as DiscountCode;
    const normalized = (code || '').trim().toUpperCase();
    if (!normalized || !value || value <= 0) {
      res.status(400).json({ error: 'Valid code and positive value required.' });
      return;
    }
    if (store.discounts.some((d) => d.code.toUpperCase() === normalized)) {
      res.status(409).json({ error: 'Discount code already exists.' });
      return;
    }
    const created: DiscountCode = {
      code: normalized,
      type: type === 'fixed' ? 'fixed' : 'percentage',
      value: Number(value),
      active: true,
    };
    store.discounts.push(created);
    saveStore(store);
    res.status(201).json(store.discounts);
  });

  app.patch('/api/discounts/:code', requireAdmin, (req, res) => {
    const disc = store.discounts.find(
      (d) => d.code.toUpperCase() === req.params.code.toUpperCase()
    );
    if (!disc) {
      res.status(404).json({ error: 'Discount not found.' });
      return;
    }
    disc.active = !disc.active;
    saveStore(store);
    res.json(store.discounts);
  });

  app.delete('/api/discounts/:code', requireAdmin, (req, res) => {
    store.discounts = store.discounts.filter(
      (d) => d.code.toUpperCase() !== req.params.code.toUpperCase()
    );
    saveStore(store);
    res.json(store.discounts);
  });

  // CMS Content (admin only)
  app.put('/api/cms', requireAdmin, (req, res) => {
    const incoming = req.body as Partial<CmsContent>;
    const baseCms = createInitialStoreSnapshot().cms;
    const currentFlagship = store.cms.flagshipStore ?? baseCms.flagshipStore!;
    const incomingFlagship = incoming.flagshipStore;
    store.cms = {
      ...store.cms,
      ...incoming,
      codNote:
        typeof incoming.codNote === 'string'
          ? incoming.codNote.trim().slice(0, 280)
          : store.cms.codNote,
      flagshipStore: incomingFlagship
        ? {
            name:
              typeof incomingFlagship.name === 'string'
                ? incomingFlagship.name.trim().slice(0, 120) || currentFlagship.name
                : currentFlagship.name,
            address:
              typeof incomingFlagship.address === 'string'
                ? incomingFlagship.address.trim().slice(0, 240) || currentFlagship.address
                : currentFlagship.address,
            hours:
              typeof incomingFlagship.hours === 'string'
                ? incomingFlagship.hours.trim().slice(0, 240) || currentFlagship.hours
                : currentFlagship.hours,
            email:
              typeof incomingFlagship.email === 'string'
                ? incomingFlagship.email.trim().slice(0, 120) || currentFlagship.email
                : currentFlagship.email,
            phone:
              typeof incomingFlagship.phone === 'string'
                ? incomingFlagship.phone.trim().slice(0, 80) || currentFlagship.phone
                : currentFlagship.phone,
          }
        : currentFlagship,
      displayPhotos: {
        ...baseCms.displayPhotos!,
        ...(store.cms.displayPhotos ?? {}),
        ...(incoming.displayPhotos ?? {}),
      },
    };
    saveStore(store);
    res.json(store.cms);
  });

  // Bulk Storefront & Product Display Photos (admin only)
  app.put('/api/display-photos', requireAdmin, (req, res) => {
    const body = req.body as {
      displayPhotos?: Partial<SiteDisplayPhotos>;
      productImages?: Record<string, string>;
    };
    const basePhotos = createInitialStoreSnapshot().cms.displayPhotos!;
    if (body.displayPhotos && typeof body.displayPhotos === 'object') {
      const nextPhotos: SiteDisplayPhotos = {
        ...basePhotos,
        ...(store.cms.displayPhotos ?? {}),
      };
      for (const key of Object.keys(basePhotos) as (keyof SiteDisplayPhotos)[]) {
        const val = body.displayPhotos[key];
        if (typeof val === 'string' && val.trim()) {
          nextPhotos[key] = val.trim();
        }
      }
      store.cms = {
        ...store.cms,
        displayPhotos: nextPhotos,
      };
    }

    if (body.productImages && typeof body.productImages === 'object') {
      for (const product of store.products) {
        const nextUrl = body.productImages[product.id];
        if (typeof nextUrl === 'string' && nextUrl.trim()) {
          product.imageUrl = nextUrl.trim();
        }
      }
    }

    saveStore(store);
    res.json({ cms: store.cms, products: store.products });
  });

  // Delivery Settings (admin only)
  app.put('/api/delivery-settings', requireAdmin, (req, res) => {
    const body = req.body as Partial<DeliverySettings>;
    const charge = Number(body.deliveryCharge ?? store.deliverySettings.deliveryCharge);
    const threshold = Number(
      body.freeDeliveryThreshold ?? store.deliverySettings.freeDeliveryThreshold
    );
    const uaeCharge = Number(body.uaeDeliveryCharge ?? store.deliverySettings.uaeDeliveryCharge);
    if (!Number.isFinite(charge) || charge < 0) {
      res.status(400).json({ error: 'Delivery charge must be a non-negative number.' });
      return;
    }
    if (!Number.isFinite(threshold) || threshold < 0) {
      res.status(400).json({ error: 'Complimentary delivery threshold must be a non-negative number.' });
      return;
    }
    if (!Number.isFinite(uaeCharge) || uaeCharge < 0) {
      res.status(400).json({ error: 'UAE delivery charge must be a non-negative number.' });
      return;
    }

    const sanitizeZoneMap = (
      incoming: Record<string, number> | undefined,
      existing: Record<string, number>
    ) => {
      if (!incoming || typeof incoming !== 'object') {
        return { ...existing };
      }
      const next: Record<string, number> = {};
      for (const [loc, val] of Object.entries(incoming)) {
        const cleanLoc = loc.trim();
        const num = Number(val);
        if (cleanLoc && Number.isFinite(num) && num >= 0) {
          next[cleanLoc] = Math.round(num * 100) / 100;
        }
      }
      return next;
    };

    store.deliverySettings = {
      deliveryCharge: Math.round(charge * 100) / 100,
      freeDeliveryEnabled: false,
      freeDeliveryThreshold: Math.round(threshold * 100) / 100,
      qatarLocationCharges: sanitizeZoneMap(
        body.qatarLocationCharges,
        store.deliverySettings.qatarLocationCharges
      ),
      uaeDeliveryCharge: Math.round(uaeCharge * 100) / 100,
      uaeLocationCharges: sanitizeZoneMap(
        body.uaeLocationCharges,
        store.deliverySettings.uaeLocationCharges
      ),
      customLocationCharges: sanitizeZoneMap(
        body.customLocationCharges,
        store.deliverySettings.customLocationCharges ?? {}
      ),
    };
    saveStore(store);
    res.json(store.deliverySettings);
  });

  // Newsletter & Contact
  app.post('/api/newsletter', (req, res) => {
    const email = (req.body?.email || '').trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Valid email address required.' });
      return;
    }
    if (!store.newsletterSubscribers.includes(email)) {
      store.newsletterSubscribers.push(email);
      saveStore(store);
    }
    res.json({ ok: true });
  });

  app.post('/api/contact', (req, res) => {
    const { name, email, orderRef, message } = req.body as {
      name?: string;
      email?: string;
      orderRef?: string;
      message?: string;
    };
    if (!name?.trim() || !email?.trim() || !message?.trim()) {
      res.status(400).json({ error: 'Name, email, and message are required.' });
      return;
    }
    store.inquiries.unshift({
      id: `INQ-${Date.now().toString().slice(-5)}`,
      name: name.trim(),
      email: email.trim(),
      orderRef: (orderRef || '').trim(),
      message: message.trim(),
      date: new Date().toISOString().slice(0, 10),
    });
    saveStore(store);
    res.status(201).json({ ok: true });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        allowedHosts: true,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`SOPHIA server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
