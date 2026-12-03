import React, { useEffect, useRef, useState } from 'react';
import { Image as ImageIcon, KeyRound, LogOut, MapPin, Plus, Printer, RotateCcw, ShieldCheck, Trash2, Upload, X } from 'lucide-react';
import {
  COLOR_SWATCH_HEX,
  DEFAULT_DISPLAY_PHOTOS,
  DEFAULT_FLAGSHIP_STORE,
  GARMENT_SILHOUETTES,
  QATAR_LOCATIONS,
  RETURN_STATUS_FLOW,
  STUDIO_IMAGE_ASSETS,
  UAE_LOCATIONS,
} from '../data/seedData';
import type {
  CategoryName,
  CmsContent,
  DeliverySettings,
  DiscountCode,
  FlagshipStoreInfo,
  GarmentSilhouette,
  Order,
  OrderPaymentStatus,
  OrderStatus,
  Product,
  ReturnRecord,
  ReturnStatus,
  SiteDisplayPhotos,
  User,
} from '../types/store';
import {
  computeAdminMetrics,
  computeDailyGrossRevenue,
  computeDailyRevenueBreakdown,
  computeReturnMetrics,
  filterReturnRecords,
  formatCurrency,
  formatPaymentMethodLabel,
  getTodayDateString,
  resolveColorHex,
  resolveFlagshipStore,
  resolveOrderPaymentStatus,
  resolveSiteDisplayPhotos,
} from '../utils/commerce';

const STOREFRONT_PHOTO_SLOTS: {
  key: keyof SiteDisplayPhotos;
  label: string;
  location: string;
}[] = [
  { key: 'siteLogo', label: 'Store Logo', location: 'Header & Footer circular emblem' },
  { key: 'heroPhoto', label: 'Homepage Hero Photo', location: 'Main homepage banner image' },
  {
    key: 'collectionWomenPhoto',
    label: 'Featured Collection — Women',
    location: 'Homepage Women collection card',
  },
  {
    key: 'collectionMenPhoto',
    label: 'Featured Collection — Men',
    location: 'Homepage Men collection card',
  },
  {
    key: 'collectionNewArrivalsPhoto',
    label: 'Featured Collection — New Arrivals',
    location: 'Homepage New Arrivals collection card',
  },
  {
    key: 'collectionSalePhoto',
    label: 'Featured Collection — Archive Sale',
    location: 'Homepage Sale collection card',
  },
  {
    key: 'promoPhoto',
    label: 'Promotional Section Photo',
    location: 'Homepage dark burgundy promotional split',
  },
  { key: 'aboutPhoto', label: 'About Us Page Photo', location: 'House of SOPHIA story banner' },
];

async function readImageFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result || file.size <= 350_000 || file.type === 'image/svg+xml') {
        resolve(result);
        return;
      }
      const img = new window.Image();
      img.onload = () => {
        const maxDim = 1200;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => resolve(result);
      img.src = result;
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

interface AdminDashboardProps {
  products: Product[];
  orders: Order[];
  returns: ReturnRecord[];
  users: User[];
  discounts: DiscountCode[];
  cms: CmsContent;
  deliverySettings: DeliverySettings;
  onSaveProduct: (product: Partial<Product>, editId?: string) => Promise<void>;
  onDeleteProduct: (id: string) => Promise<void>;
  onAdjustStock: (id: string, newStock: number) => Promise<void>;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  onUpdateOrderPaymentStatus: (orderId: string, paymentStatus: OrderPaymentStatus) => Promise<void>;
  onCreateReturn: (
    payload: Omit<ReturnRecord, 'id' | 'date' | 'restocked'> & { restock?: boolean }
  ) => Promise<boolean>;
  onUpdateReturn: (
    id: string,
    patch: { status?: ReturnStatus; notes?: string; refundAmount?: number; restock?: boolean }
  ) => Promise<void>;
  onDeleteReturn: (id: string) => Promise<void>;
  onCreateDiscount: (discount: {
    code: string;
    type: 'percentage' | 'fixed';
    value: number;
  }) => Promise<void>;
  onToggleDiscount: (code: string) => Promise<void>;
  onDeleteDiscount: (code: string) => Promise<void>;
  onSaveCms: (cms: CmsContent) => Promise<void>;
  onSaveDisplayPhotos: (
    displayPhotos: SiteDisplayPhotos,
    productImages: Record<string, string>
  ) => Promise<boolean>;
  onSaveDeliverySettings: (settings: DeliverySettings) => Promise<void>;
  onPrintReceipt: (order: Order) => void;
  onResetDemo: () => Promise<void>;
  adminEmail?: string;
  configuredAdminEmail?: string;
  adminSecurityEnabled?: boolean;
  hasEnvPassword?: boolean;
  onEnableAdminSecurity?: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  onUpdateAdminCredentials?: (payload: {
    currentPassword: string;
    newEmail: string;
    newPassword: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onResetAdminCredentials?: () => Promise<{ ok: boolean; error?: string }>;
  onAdminLogout: () => Promise<void> | void;
}

type AdminTab = 'products' | 'orders' | 'returns' | 'customers' | 'discounts' | 'delivery' | 'cms';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  products,
  orders,
  returns,
  users,
  discounts,
  cms,
  deliverySettings,
  onSaveProduct,
  onDeleteProduct,
  onAdjustStock,
  onUpdateOrderStatus,
  onUpdateOrderPaymentStatus,
  onCreateReturn,
  onUpdateReturn,
  onDeleteReturn,
  onCreateDiscount,
  onToggleDiscount,
  onDeleteDiscount,
  onSaveCms,
  onSaveDisplayPhotos,
  onSaveDeliverySettings,
  onPrintReceipt,
  onResetDemo,
  adminEmail,
  configuredAdminEmail = 'sophiastyle@gmail.com',
  adminSecurityEnabled = false,
  hasEnvPassword = false,
  onEnableAdminSecurity,
  onUpdateAdminCredentials,
  onResetAdminCredentials,
  onAdminLogout,
}) => {
  const [tab, setTab] = useState<AdminTab>('products');
  const [productSearch, setProductSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // Product Form State
  const [pTitle, setPTitle] = useState('');
  const [pPrice, setPPrice] = useState('260');
  const [pSalePrice, setPSalePrice] = useState('');
  const [pStock, setPStock] = useState('12');
  const [pSilhouette, setPSilhouette] = useState<GarmentSilhouette>('coat');
  const [pCategories, setPCategories] = useState('Women, New Arrivals');
  const [pSizes, setPSizes] = useState('XS, S, M, L, F/S');
  const [pColorList, setPColorList] = useState<string[]>(['Obsidian', 'Warm Stone']);
  const [pColorHexes, setPColorHexes] = useState<Record<string, string>>({});
  const [pColorImages, setPColorImages] = useState<Record<string, string>>({});
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#8C233B');
  const [newColorImg, setNewColorImg] = useState('');
  const [pImageUrl, setPImageUrl] = useState<string>(STUDIO_IMAGE_ASSETS.woolCoat);
  const [pDescription, setPDescription] = useState('');
  const mainImgFileInputRef = useRef<HTMLInputElement | null>(null);
  const newColorFileInputRef = useRef<HTMLInputElement | null>(null);

  const handleImageFileSelect = async (
    e: React.ChangeEvent<HTMLInputElement>,
    onLoaded: (dataUrl: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file);
      if (dataUrl) {
        onLoaded(dataUrl);
      }
    } finally {
      e.target.value = '';
    }
  };

  // Discount Form State
  const [dCode, setDCode] = useState('');
  const [dType, setDType] = useState<'percentage' | 'fixed'>('percentage');
  const [dValue, setDValue] = useState('20');

  // CMS & Delivery Form State
  const [cmsDraft, setCmsDraft] = useState<CmsContent>(cms);
  const [deliveryDraft, setDeliveryDraft] = useState<DeliverySettings>(deliverySettings);
  const [qatarModalOpen, setQatarModalOpen] = useState(false);
  const [uaeModalOpen, setUaeModalOpen] = useState(false);
  const [addLocationModalOpen, setAddLocationModalOpen] = useState(false);
  const [newLocRegion, setNewLocRegion] = useState<'qatar' | 'uae' | 'custom'>('qatar');
  const [newLocName, setNewLocName] = useState('');
  const [newLocCharge, setNewLocCharge] = useState('15');
  const [qatarBulkRate, setQatarBulkRate] = useState('15');

  // Return Item Records State
  const [returnSearch, setReturnSearch] = useState('');
  const [returnStatusFilter, setReturnStatusFilter] = useState<ReturnStatus | 'All'>('All');
  const [returnModalOpen, setReturnModalOpen] = useState(false);
  const [rOrderId, setROrderId] = useState('');
  const [rCustomerName, setRCustomerName] = useState('');
  const [rCustomerEmail, setRCustomerEmail] = useState('');
  const [rProductId, setRProductId] = useState('');
  const [rProductTitle, setRProductTitle] = useState('');
  const [rColor, setRColor] = useState('');
  const [rSize, setRSize] = useState('');
  const [rQty, setRQty] = useState('1');
  const [rRefundAmount, setRRefundAmount] = useState('');
  const [rReason, setRReason] = useState('Size exchange');
  const [rStatus, setRStatus] = useState<ReturnStatus>('Requested');
  const [rRestock, setRRestock] = useState(false);
  const [rNotes, setRNotes] = useState('');

  // Site Display Photos Manager State
  const [photosModalOpen, setPhotosModalOpen] = useState(false);
  const [photosDraft, setPhotosDraft] = useState<SiteDisplayPhotos>(() =>
    resolveSiteDisplayPhotos(cms)
  );
  const [productPhotosDraft, setProductPhotosDraft] = useState<Record<string, string>>({});

  const openDisplayPhotosModal = () => {
    setPhotosDraft(resolveSiteDisplayPhotos(cms));
    const map: Record<string, string> = {};
    for (const p of products) {
      map[p.id] = p.imageUrl;
    }
    setProductPhotosDraft(map);
    setPhotosModalOpen(true);
  };

  // Flagship Store Editor Modal State
  const [flagshipModalOpen, setFlagshipModalOpen] = useState(false);
  const [flagshipDraft, setFlagshipDraft] = useState<FlagshipStoreInfo>(() =>
    resolveFlagshipStore(cms)
  );
  const openFlagshipModal = () => {
    setFlagshipDraft(resolveFlagshipStore(cms));
    setFlagshipModalOpen(true);
  };

  // Daily Revenue Filter Date
  const [revenueDate, setRevenueDate] = useState<string>(() => getTodayDateString());

  // Admin Login Credentials & Security Modal State
  const [securityModalOpen, setSecurityModalOpen] = useState(false);
  const [credEmail, setCredEmail] = useState(adminEmail || configuredAdminEmail || 'sophiastyle@gmail.com');
  const [credCurrentPw, setCredCurrentPw] = useState('');
  const [credNewPw, setCredNewPw] = useState('');
  const [credConfirmPw, setCredConfirmPw] = useState('');
  const [credError, setCredError] = useState('');
  const [credSaving, setCredSaving] = useState(false);
  const [confirmResetCred, setConfirmResetCred] = useState(false);

  const openSecurityModal = () => {
    setCredEmail(adminEmail || configuredAdminEmail || 'sophiastyle@gmail.com');
    setCredCurrentPw('');
    setCredNewPw('');
    setCredConfirmPw('');
    setCredError('');
    setConfirmResetCred(false);
    setSecurityModalOpen(true);
  };

  useEffect(() => {
    const next = adminEmail || configuredAdminEmail;
    if (next) {
      setCredEmail(next);
    }
  }, [adminEmail, configuredAdminEmail]);

  useEffect(() => {
    setDeliveryDraft(deliverySettings);
  }, [deliverySettings]);

  useEffect(() => {
    setCmsDraft(cms);
  }, [cms]);

  const metrics = computeAdminMetrics(products, orders, users);
  const dailyRevenue = computeDailyGrossRevenue(orders, revenueDate);
  const dailyRevenueBreakdown = computeDailyRevenueBreakdown(orders);
  const returnMetrics = computeReturnMetrics(returns);
  const filteredReturns = filterReturnRecords(returns, returnSearch, returnStatusFilter);

  const openReturnModal = () => {
    const firstOrder = orders[0];
    const firstItem = firstOrder?.items[0];
    const fallbackProd = products[0];
    if (firstOrder && firstItem) {
      setROrderId(firstOrder.id);
      setRCustomerName(firstOrder.customerName);
      setRCustomerEmail(firstOrder.customerEmail);
      setRProductId(firstItem.productId);
      setRProductTitle(firstItem.title);
      setRColor(firstItem.color);
      setRSize(firstItem.size);
      setRQty('1');
      setRRefundAmount(String(firstItem.price));
    } else if (fallbackProd) {
      setROrderId('SPH-10001');
      setRCustomerName('');
      setRCustomerEmail('');
      setRProductId(fallbackProd.id);
      setRProductTitle(fallbackProd.title);
      setRColor(fallbackProd.colors[0] || 'Obsidian');
      setRSize(fallbackProd.sizes[0] || 'S');
      setRQty('1');
      setRRefundAmount(String(fallbackProd.salePrice ?? fallbackProd.price));
    } else {
      setROrderId('');
      setRCustomerName('');
      setRCustomerEmail('');
      setRProductId('');
      setRProductTitle('');
      setRColor('');
      setRSize('');
      setRQty('1');
      setRRefundAmount('0');
    }
    setRReason('Size exchange');
    setRStatus('Requested');
    setRRestock(false);
    setRNotes('');
    setReturnModalOpen(true);
  };

  const openProductModal = (prod?: Product) => {
    if (prod) {
      setEditingProduct(prod);
      setPTitle(prod.title);
      setPPrice(String(prod.price));
      setPSalePrice(prod.salePrice ? String(prod.salePrice) : '');
      setPStock(String(prod.stock));
      setPSilhouette(prod.silhouette);
      setPCategories(prod.categories.join(', '));
      setPSizes(prod.sizes.join(', '));
      setPColorList(prod.colors.length ? prod.colors : ['Obsidian']);
      setPColorHexes(prod.colorHexes ? { ...prod.colorHexes } : {});
      setPColorImages(prod.colorImages ? { ...prod.colorImages } : {});
      setPImageUrl(prod.imageUrl);
      setPDescription(prod.description);
    } else {
      setEditingProduct(null);
      setPTitle('');
      setPPrice('260');
      setPSalePrice('');
      setPStock('15');
      setPSilhouette('coat');
      setPCategories('Women, New Arrivals');
      setPSizes('XS, S, M, L, F/S');
      setPColorList(['Obsidian', 'Warm Stone']);
      setPColorHexes({});
      setPColorImages({});
      setPImageUrl(STUDIO_IMAGE_ASSETS.woolCoat);
      setPDescription('');
    }
    setNewColorName('');
    setNewColorHex('#8C233B');
    setNewColorImg('');
    setModalOpen(true);
  };

  const handleAddProductColor = () => {
    const cleanName = newColorName.trim();
    if (!cleanName) {
      document.getElementById('ap-new-color-name')?.focus();
      return;
    }
    setPColorList((prev) => (prev.includes(cleanName) ? prev : [...prev, cleanName]));
    setPColorHexes((prev) => ({ ...prev, [cleanName]: newColorHex }));
    if (newColorImg.trim()) {
      setPColorImages((prev) => ({ ...prev, [cleanName]: newColorImg.trim() }));
    }
    setNewColorName('');
    setNewColorImg('');
  };

  const handleProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedCats = pCategories
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean) as Exclude<CategoryName, 'All'>[];

    const finalColors = pColorList.length ? pColorList : ['Obsidian'];
    const filteredHexes: Record<string, string> = {};
    const filteredImages: Record<string, string> = {};
    for (const c of finalColors) {
      if (pColorHexes[c]) filteredHexes[c] = pColorHexes[c];
      if (pColorImages[c]?.trim()) filteredImages[c] = pColorImages[c].trim();
    }

    await onSaveProduct(
      {
        title: pTitle.trim(),
        price: Number(pPrice),
        salePrice: pSalePrice.trim() ? Number(pSalePrice) : null,
        stock: Number(pStock),
        silhouette: pSilhouette,
        categories: parsedCats.length ? parsedCats : ['New Arrivals'],
        sizes: pSizes.split(',').map((s) => s.trim()).filter(Boolean),
        colors: finalColors,
        colorHexes: Object.keys(filteredHexes).length ? filteredHexes : undefined,
        colorImages: Object.keys(filteredImages).length ? filteredImages : undefined,
        imageUrl: pImageUrl.trim(),
        description: pDescription.trim(),
      },
      editingProduct?.id
    );
    setModalOpen(false);
  };

  const filteredProducts = products.filter((p) =>
    `${p.title} ${p.sku} ${p.categories.join(' ')}`
      .toLowerCase()
      .includes(productSearch.trim().toLowerCase())
  );

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#ECCFD7] pb-6">
        <div>
          <p className="text-xs tracking-[0.16em] text-[#665156] uppercase">
            Back-Office Console
            {adminSecurityEnabled
              ? ` · Protected (${adminEmail || configuredAdminEmail})`
              : ' · Direct Entry Mode (No Password Set)'}
          </p>
          <h1 className="mt-1 font-serif text-4xl font-normal text-[#1E1417]">
            SOPHIA Admin Dashboard
          </h1>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={openSecurityModal}
            className={`inline-flex h-10 items-center gap-1.5 border px-4 text-xs font-medium tracking-[0.12em] uppercase whitespace-nowrap ${
              adminSecurityEnabled
                ? 'border-[#1E1417] bg-[#FFF7F9] text-[#1E1417] hover:bg-[#1E1417] hover:text-white'
                : 'border-[#8C233B] bg-[#8C233B] text-white hover:bg-[#6E1A2D]'
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            {adminSecurityEnabled ? 'Admin Security' : 'Set Admin Security'}
          </button>
          <button
            type="button"
            onClick={openFlagshipModal}
            className="inline-flex h-10 items-center gap-1.5 border border-[#1E1417] bg-[#FFF7F9] px-4 text-xs font-medium tracking-[0.12em] text-[#1E1417] uppercase whitespace-nowrap hover:bg-[#1E1417] hover:text-white"
          >
            <MapPin className="h-4 w-4" />
            Edit Flagship Store
          </button>
          <button
            type="button"
            onClick={openDisplayPhotosModal}
            className="inline-flex h-10 items-center gap-1.5 border border-[#1E1417] bg-[#FFF7F9] px-4 text-xs font-medium tracking-[0.12em] text-[#1E1417] uppercase whitespace-nowrap hover:bg-[#1E1417] hover:text-white"
          >
            <ImageIcon className="h-4 w-4" />
            Change Display Photos
          </button>
          <button
            type="button"
            onClick={() => openProductModal()}
            className="inline-flex h-10 items-center gap-1.5 bg-[#1E1417] px-4 text-xs font-medium tracking-[0.12em] text-white uppercase whitespace-nowrap hover:bg-[#3A272D]"
          >
            <Plus className="h-4 w-4" />
            Add Product
          </button>
          <button
            type="button"
            onClick={onResetDemo}
            className="inline-flex h-10 items-center border border-[#ECCFD7] bg-[#FFF7F9] px-4 text-xs font-medium tracking-[0.12em] text-[#1E1417] uppercase whitespace-nowrap hover:border-[#1E1417]"
          >
            Reset Demo Store
          </button>
          <button
            type="button"
            onClick={() => onAdminLogout()}
            className="inline-flex h-10 items-center gap-1.5 border border-[#8C233B] bg-[#FFF7F9] px-4 text-xs font-medium tracking-[0.12em] text-[#8C233B] uppercase whitespace-nowrap hover:bg-[#8C233B] hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            {adminSecurityEnabled ? 'Log Out' : 'Exit Admin'}
          </button>
        </div>
      </div>

      {!adminSecurityEnabled && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border border-[#8C233B]/35 bg-[#FFF7F9] px-5 py-3.5">
          <div className="flex items-center gap-2.5 text-sm text-[#1E1417]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#8C233B]" />
            <span>
              Admin security is not set yet. Set an email and password inside Admin to protect
              access to your console.
            </span>
          </div>
          <button
            type="button"
            onClick={openSecurityModal}
            className="h-9 bg-[#1E1417] px-4 text-xs font-medium tracking-[0.12em] text-white uppercase whitespace-nowrap hover:bg-[#3A272D]"
          >
            Set Email &amp; Password
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="border border-[#ECCFD7] bg-[#FFF7F9] p-5">
          <p className="text-[11px] font-medium tracking-[0.14em] text-[#665156] uppercase">
            Gross Revenue
          </p>
          <p className="tabular-nums mt-2 text-3xl font-medium tracking-tight text-[#1E1417]">
            {formatCurrency(metrics.grossRevenue)}
          </p>
        </div>
        <div className="border border-[#ECCFD7] bg-[#FFF7F9] p-5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="admin-daily-revenue-date"
              className="text-[11px] font-medium tracking-[0.14em] text-[#665156] uppercase"
            >
              Daily Gross Revenue
            </label>
          </div>
          <p
            data-testid="daily-gross-revenue-amount"
            className="tabular-nums mt-2 text-3xl font-medium tracking-tight text-[#1E1417]"
          >
            {formatCurrency(dailyRevenue.grossRevenue)}
          </p>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <input
              id="admin-daily-revenue-date"
              type="date"
              aria-label="Daily gross revenue date"
              value={revenueDate}
              onChange={(e) => setRevenueDate(e.target.value || getTodayDateString())}
              className="tabular-nums h-7 border border-[#ECCFD7] bg-[#FCEEF2] px-2 text-xs text-[#1E1417] focus:border-[#1E1417] focus:outline-none"
            />
            <span className="tabular-nums text-[11px] text-[#665156]">
              {dailyRevenue.orderCount} {dailyRevenue.orderCount === 1 ? 'order' : 'orders'}
            </span>
          </div>
        </div>
        <div className="border border-[#ECCFD7] bg-[#FFF7F9] p-5">
          <p className="text-[11px] font-medium tracking-[0.14em] text-[#665156] uppercase">
            Total Orders
          </p>
          <p className="tabular-nums mt-2 text-3xl font-medium tracking-tight text-[#1E1417]">
            {metrics.totalOrders}
          </p>
        </div>
        <div className="border border-[#ECCFD7] bg-[#FFF7F9] p-5">
          <p className="text-[11px] font-medium tracking-[0.14em] text-[#665156] uppercase">
            Active SKUs
          </p>
          <p className="tabular-nums mt-2 text-3xl font-medium tracking-tight text-[#1E1417]">
            {metrics.activeSkus}
          </p>
        </div>
        <div className="border border-[#ECCFD7] bg-[#FFF7F9] p-5">
          <p className="text-[11px] font-medium tracking-[0.14em] text-[#665156] uppercase">
            Low Stock Alerts (≤5)
          </p>
          <p
            className={`tabular-nums mt-2 text-3xl font-medium tracking-tight ${
              metrics.lowStockCount > 0 ? 'text-[#8C233B]' : 'text-[#1E1417]'
            }`}
          >
            {metrics.lowStockCount}
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="mt-8 flex flex-wrap gap-1 border-b border-[#ECCFD7]" role="tablist">
        {(
          [
            ['products', 'Products & Inventory'],
            ['orders', 'Orders'],
            ['returns', 'Return Items'],
            ['customers', 'Customers'],
            ['discounts', 'Discounts'],
            ['delivery', 'Delivery Charge'],
            ['cms', 'Website Content (CMS)'],
          ] as [AdminTab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => {
              setTab(key);
              if (key === 'cms') setCmsDraft(cms);
              if (key === 'delivery') setDeliveryDraft(deliverySettings);
            }}
            className={`border-b-2 px-4 py-3 text-xs font-medium tracking-[0.1em] uppercase whitespace-nowrap transition-colors ${
              tab === key
                ? 'border-[#1E1417] text-[#1E1417]'
                : 'border-transparent text-[#665156] hover:text-[#1E1417]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {tab === 'products' && (
          <div>
            <div className="mb-4 flex items-center justify-between gap-4">
              <label htmlFor="admin-prod-search" className="sr-only">
                Search products
              </label>
              <input
                id="admin-prod-search"
                type="text"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Filter by product name, SKU, or category..."
                className="h-10 w-full max-w-sm border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
              />
            </div>

            <div className="overflow-x-auto border border-[#ECCFD7] bg-[#FFF7F9]">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="bg-[#F8DCE4] text-[11px] tracking-[0.12em] text-[#665156] uppercase">
                  <tr>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">Categories</th>
                    <th className="px-4 py-3 text-right">Price</th>
                    <th className="px-4 py-3">Stock</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECCFD7]">
                  {filteredProducts.map((p) => (
                    <tr key={p.id} className="hover:bg-[#FCEEF2]">
                      <td className="px-4 py-3">
                        <div className="font-medium text-[#1E1417]">{p.title}</div>
                        <div className="font-mono text-xs text-[#665156]">
                          {p.sku} · {p.sizes.join(', ')}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#665156]">
                        {p.categories.join(' · ')}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-right">
                        {p.salePrice ? (
                          <div>
                            <span className="font-medium text-[#8C233B]">
                              {formatCurrency(p.salePrice)}
                            </span>{' '}
                            <span className="text-xs text-[#8B7178] line-through">
                              {formatCurrency(p.price)}
                            </span>
                          </div>
                        ) : (
                          <span>{formatCurrency(p.price)}</span>
                        )}
                      </td>
                      <td className="tabular-nums px-4 py-3">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onAdjustStock(p.id, Math.max(0, p.stock - 1))}
                            aria-label={`Decrease stock for ${p.title}`}
                            className="h-7 w-7 border border-[#ECCFD7] bg-[#FFF7F9] text-xs hover:border-[#1E1417]"
                          >
                            -
                          </button>
                          <span className="min-w-6 text-center">{p.stock}</span>
                          <button
                            type="button"
                            onClick={() => onAdjustStock(p.id, p.stock + 1)}
                            aria-label={`Increase stock for ${p.title}`}
                            className="h-7 w-7 border border-[#ECCFD7] bg-[#FFF7F9] text-xs hover:border-[#1E1417]"
                          >
                            +
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs font-medium">
                        {p.stock === 0 ? (
                          <span className="text-[#8C233B]">Out of Stock</span>
                        ) : p.stock <= 5 ? (
                          <span className="text-[#9C6B21]">Low Stock</span>
                        ) : (
                          <span className="text-[#254E3A]">In Stock</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openProductModal(p)}
                          className="mr-2 border border-[#ECCFD7] px-3 py-1 text-xs hover:border-[#1E1417]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteProduct(p.id)}
                          className="border border-[#ECCFD7] px-3 py-1 text-xs text-[#8C233B] hover:border-[#8C233B]"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'orders' && (
          <div className="space-y-6">
            <div className="border border-[#ECCFD7] bg-[#FFF7F9] p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECCFD7] pb-3">
                <div>
                  <h2 className="font-serif text-xl font-normal text-[#1E1417]">
                    Daily Gross Revenue by Date
                  </h2>
                  <p className="mt-0.5 text-xs text-[#665156]">
                    Excludes cancelled orders. Select a date below to inspect its daily gross total.
                  </p>
                </div>
                <div className="tabular-nums text-sm font-medium text-[#1E1417]">
                  {dailyRevenue.date}: {formatCurrency(dailyRevenue.grossRevenue)} (
                  {dailyRevenue.orderCount} {dailyRevenue.orderCount === 1 ? 'order' : 'orders'})
                </div>
              </div>
              {dailyRevenueBreakdown.length === 0 ? (
                <p className="pt-3 text-xs text-[#665156]">No active orders recorded yet.</p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="bg-[#F8DCE4] text-[11px] tracking-[0.12em] text-[#665156] uppercase">
                      <tr>
                        <th className="px-3 py-2">Date</th>
                        <th className="px-3 py-2 text-right">Orders</th>
                        <th className="px-3 py-2 text-right">Daily Gross Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ECCFD7]">
                      {dailyRevenueBreakdown.map((row) => (
                        <tr
                          key={row.date}
                          className={
                            row.date === revenueDate ? 'bg-[#F8DCE4]/70' : 'hover:bg-[#FCEEF2]'
                          }
                        >
                          <td className="px-3 py-2">
                            <button
                              type="button"
                              onClick={() => setRevenueDate(row.date)}
                              className="tabular-nums font-mono font-medium text-[#1E1417] underline-offset-2 hover:underline"
                            >
                              {row.date}
                            </button>
                          </td>
                          <td className="tabular-nums px-3 py-2 text-right text-[#665156]">
                            {row.orderCount}
                          </td>
                          <td className="tabular-nums px-3 py-2 text-right font-semibold text-[#1E1417]">
                            {formatCurrency(row.grossRevenue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="overflow-x-auto border border-[#ECCFD7] bg-[#FFF7F9]">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="bg-[#F8DCE4] text-[11px] tracking-[0.12em] text-[#665156] uppercase">
                  <tr>
                    <th className="px-4 py-3">Order ID</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Items & Payment</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3">Payment Status</th>
                    <th className="px-4 py-3">Fulfillment Status</th>
                    <th className="px-4 py-3 text-right">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECCFD7]">
                  {orders.map((order) => {
                    const paymentStatus = resolveOrderPaymentStatus(order);
                    return (
                      <tr key={order.id} className="hover:bg-[#FCEEF2]">
                        <td className="font-mono px-4 py-3 font-medium">{order.id}</td>
                        <td className="tabular-nums px-4 py-3 text-[#665156]">{order.date}</td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-[#1E1417]">{order.customerName}</div>
                          <div className="text-xs text-[#665156]">{order.customerEmail}</div>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#665156]">
                          <div>{order.items.map((i) => `${i.title} (×${i.qty})`).join(', ')}</div>
                          <div className="mt-1 text-[11px] text-[#1E1417]">
                            {formatPaymentMethodLabel(order)} · Delivery:{' '}
                            {formatCurrency(order.shipping)}
                          </div>
                        </td>
                        <td className="tabular-nums px-4 py-3 text-right font-medium">
                          {formatCurrency(order.total)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div
                            role="group"
                            aria-label={`Payment status for order ${order.id}`}
                            className="inline-flex border border-[#ECCFD7] bg-[#FFF7F9]"
                          >
                            <button
                              type="button"
                              aria-pressed={paymentStatus === 'Paid'}
                              aria-label={`Mark order ${order.id} as Paid`}
                              onClick={() => onUpdateOrderPaymentStatus(order.id, 'Paid')}
                              className={`h-8 px-3 text-[11px] font-medium tracking-[0.08em] uppercase transition-colors ${
                                paymentStatus === 'Paid'
                                  ? 'bg-[#254E3A] text-white'
                                  : 'bg-[#FFF7F9] text-[#665156] hover:bg-[#FCEEF2] hover:text-[#1E1417]'
                              }`}
                            >
                              Paid
                            </button>
                            <button
                              type="button"
                              aria-pressed={paymentStatus === 'Unpaid'}
                              aria-label={`Mark order ${order.id} as Unpaid`}
                              onClick={() => onUpdateOrderPaymentStatus(order.id, 'Unpaid')}
                              className={`h-8 border-l border-[#ECCFD7] px-3 text-[11px] font-medium tracking-[0.08em] uppercase transition-colors ${
                                paymentStatus === 'Unpaid'
                                  ? 'bg-[#8C233B] text-white'
                                  : 'bg-[#FFF7F9] text-[#665156] hover:bg-[#FCEEF2] hover:text-[#1E1417]'
                              }`}
                            >
                              Unpaid
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <label htmlFor={`status-${order.id}`} className="sr-only">
                            Order status for {order.id}
                          </label>
                          <select
                            id={`status-${order.id}`}
                            value={order.status}
                            onChange={(e) =>
                              onUpdateOrderStatus(order.id, e.target.value as OrderStatus)
                            }
                            className="h-9 border border-[#ECCFD7] bg-[#FCEEF2] px-2.5 text-xs focus:border-[#1E1417] focus:outline-none"
                          >
                            {(['Placed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'] as OrderStatus[]).map(
                              (st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              )
                            )}
                          </select>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onPrintReceipt(order)}
                            className="inline-flex items-center gap-1.5 border border-[#ECCFD7] bg-[#FFF7F9] px-3 py-1.5 text-xs font-medium hover:border-[#1E1417]"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            Print Receipt
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'returns' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="border border-[#ECCFD7] bg-[#FFF7F9] p-4">
                <p className="text-[11px] font-medium tracking-[0.14em] text-[#665156] uppercase">
                  Total Return Records
                </p>
                <p className="tabular-nums mt-1.5 text-2xl font-medium text-[#1E1417]">
                  {returnMetrics.totalReturns}
                </p>
              </div>
              <div className="border border-[#ECCFD7] bg-[#FFF7F9] p-4">
                <p className="text-[11px] font-medium tracking-[0.14em] text-[#665156] uppercase">
                  Open / In Progress
                </p>
                <p className="tabular-nums mt-1.5 text-2xl font-medium text-[#8C233B]">
                  {returnMetrics.pendingReturns}
                </p>
              </div>
              <div className="border border-[#ECCFD7] bg-[#FFF7F9] p-4">
                <p className="text-[11px] font-medium tracking-[0.14em] text-[#665156] uppercase">
                  Total Refunded
                </p>
                <p className="tabular-nums mt-1.5 text-2xl font-medium text-[#1E1417]">
                  {formatCurrency(returnMetrics.refundedAmount)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-1 flex-wrap items-center gap-3">
                <label htmlFor="admin-return-search" className="sr-only">
                  Search return records
                </label>
                <input
                  id="admin-return-search"
                  type="text"
                  value={returnSearch}
                  onChange={(e) => setReturnSearch(e.target.value)}
                  placeholder="Search Return ID, Order ID, customer, item, or reason..."
                  className="h-10 w-full max-w-sm border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                />
                <label htmlFor="admin-return-filter" className="sr-only">
                  Filter returns by status
                </label>
                <select
                  id="admin-return-filter"
                  value={returnStatusFilter}
                  onChange={(e) => setReturnStatusFilter(e.target.value as ReturnStatus | 'All')}
                  className="h-10 border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-xs focus:border-[#1E1417] focus:outline-none"
                >
                  <option value="All">All Statuses</option>
                  {RETURN_STATUS_FLOW.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={openReturnModal}
                className="inline-flex h-10 items-center gap-1.5 bg-[#1E1417] px-5 text-xs font-medium tracking-[0.12em] text-white uppercase whitespace-nowrap hover:bg-[#3A272D]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Record Return Item
              </button>
            </div>

            <div className="overflow-x-auto border border-[#ECCFD7] bg-[#FFF7F9]">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="bg-[#F8DCE4] text-[11px] tracking-[0.12em] text-[#665156] uppercase">
                  <tr>
                    <th className="px-4 py-3">Return ID / Date</th>
                    <th className="px-4 py-3">Order & Customer</th>
                    <th className="px-4 py-3">Returned Item</th>
                    <th className="px-4 py-3">Reason</th>
                    <th className="px-4 py-3 text-right">Refund</th>
                    <th className="px-4 py-3">Inventory</th>
                    <th className="px-4 py-3">Return Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECCFD7]">
                  {filteredReturns.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-sm text-[#665156]">
                        No return item records match the current filter.
                      </td>
                    </tr>
                  ) : (
                    filteredReturns.map((ret) => (
                      <tr key={ret.id} className="hover:bg-[#FCEEF2]">
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="font-mono font-medium text-[#1E1417]">{ret.id}</div>
                          <div className="tabular-nums text-xs text-[#665156]">{ret.date}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-mono text-xs font-medium text-[#1E1417]">
                            {ret.orderId}
                          </div>
                          <div className="font-medium text-[#1E1417]">{ret.customerName}</div>
                          {ret.customerEmail && (
                            <div className="text-xs text-[#665156]">{ret.customerEmail}</div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-[#1E1417]">{ret.productTitle}</div>
                          <div className="text-xs text-[#665156]">
                            {ret.color} · {ret.size} × {ret.qty}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#1E1417]">
                          <div>{ret.reason}</div>
                          {ret.notes && (
                            <div className="mt-0.5 text-[11px] text-[#665156]">{ret.notes}</div>
                          )}
                        </td>
                        <td className="tabular-nums px-4 py-3 text-right font-medium whitespace-nowrap">
                          {formatCurrency(ret.refundAmount)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {ret.restocked ? (
                            <span className="inline-block border border-[#254E3A]/30 bg-[#EDF6F0] px-2.5 py-1 text-[11px] font-medium text-[#254E3A]">
                              Restocked (+{ret.qty})
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onUpdateReturn(ret.id, { restock: true })}
                              className="border border-[#ECCFD7] bg-[#FCEEF2] px-2.5 py-1 text-xs font-medium text-[#1E1417] hover:border-[#1E1417]"
                            >
                              Restock (+{ret.qty})
                            </button>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <label htmlFor={`ret-status-${ret.id}`} className="sr-only">
                            Return status for {ret.id}
                          </label>
                          <select
                            id={`ret-status-${ret.id}`}
                            value={ret.status}
                            onChange={(e) =>
                              onUpdateReturn(ret.id, { status: e.target.value as ReturnStatus })
                            }
                            className="h-9 border border-[#ECCFD7] bg-[#FCEEF2] px-2.5 text-xs focus:border-[#1E1417] focus:outline-none"
                          >
                            {RETURN_STATUS_FLOW.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onDeleteReturn(ret.id)}
                            aria-label={`Delete return ${ret.id}`}
                            className="inline-flex h-8 w-8 items-center justify-center border border-[#ECCFD7] text-[#8C233B] hover:border-[#8C233B]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'customers' && (
          <div className="overflow-x-auto border border-[#ECCFD7] bg-[#FFF7F9]">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="bg-[#F8DCE4] text-[11px] tracking-[0.12em] text-[#665156] uppercase">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-4 py-3 text-right">Orders</th>
                  <th className="px-4 py-3 text-right">Lifetime Spend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECCFD7]">
                {users.map((u) => {
                  const uOrders = orders.filter(
                    (o) =>
                      o.customerEmail.toLowerCase() === u.email.toLowerCase() &&
                      o.status !== 'Cancelled'
                  );
                  const spend = uOrders.reduce((s, o) => s + o.total, 0);
                  return (
                    <tr key={u.id} className="hover:bg-[#FCEEF2]">
                      <td className="px-4 py-3 font-medium">{u.name}</td>
                      <td className="px-4 py-3 text-[#665156]">{u.email}</td>
                      <td className="tabular-nums px-4 py-3 text-[#665156]">{u.joined}</td>
                      <td className="tabular-nums px-4 py-3 text-right">{uOrders.length}</td>
                      <td className="tabular-nums px-4 py-3 text-right font-medium">
                        {formatCurrency(spend)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'discounts' && (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await onCreateDiscount({ code: dCode, type: dType, value: Number(dValue) });
                setDCode('');
              }}
              className="space-y-4 border border-[#ECCFD7] bg-[#FFF7F9] p-6 lg:col-span-4"
            >
              <h2 className="border-b border-[#ECCFD7] pb-3 font-serif text-2xl font-normal">
                Create Promo Code
              </h2>
              <div>
                <label htmlFor="disc-code" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
                  Code
                </label>
                <input
                  id="disc-code"
                  required
                  value={dCode}
                  onChange={(e) => setDCode(e.target.value.toUpperCase())}
                  placeholder="SOPHIA20"
                  className="font-mono mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-3 text-sm uppercase focus:border-[#1E1417] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="disc-type" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
                  Type
                </label>
                <select
                  id="disc-type"
                  value={dType}
                  onChange={(e) => setDType(e.target.value as 'percentage' | 'fixed')}
                  className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                >
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed Amount (QAR)</option>
                </select>
              </div>
              <div>
                <label htmlFor="disc-val" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
                  Value
                </label>
                <input
                  id="disc-val"
                  type="number"
                  min={1}
                  required
                  value={dValue}
                  onChange={(e) => setDValue(e.target.value)}
                  className="tabular-nums mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="h-10 w-full bg-[#1E1417] text-xs font-medium tracking-[0.14em] text-white uppercase hover:bg-[#3A272D]"
              >
                Add Discount
              </button>
            </form>

            <div className="overflow-x-auto border border-[#ECCFD7] bg-[#FFF7F9] lg:col-span-8">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="bg-[#F8DCE4] text-[11px] tracking-[0.12em] text-[#665156] uppercase">
                  <tr>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Offer</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECCFD7]">
                  {discounts.map((d) => (
                    <tr key={d.code} className="hover:bg-[#FCEEF2]">
                      <td className="font-mono px-4 py-3 font-medium">{d.code}</td>
                      <td className="tabular-nums px-4 py-3">
                        {d.type === 'percentage' ? `${d.value}% Off` : `${formatCurrency(d.value)} Off`}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => onToggleDiscount(d.code)}
                          className={`border px-2.5 py-1 text-xs font-medium ${
                            d.active
                              ? 'border-[#254E3A] text-[#254E3A]'
                              : 'border-[#8C233B] text-[#8C233B]'
                          }`}
                        >
                          {d.active ? 'Active' : 'Paused'}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteDiscount(d.code)}
                          className="border border-[#ECCFD7] px-3 py-1 text-xs text-[#8C233B] hover:border-[#8C233B]"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'delivery' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-3 border border-[#ECCFD7] bg-[#FFF7F9] p-5">
              <div className="mr-auto">
                <p className="text-[11px] font-medium tracking-[0.14em] text-[#665156] uppercase">
                  Regional Delivery Schedules
                </p>
                <p className="mt-1 text-sm text-[#1E1417]">
                  Designate delivery charge amounts across all Qatar locations or UAE Emirates.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDeliveryDraft(deliverySettings);
                  setQatarModalOpen(true);
                }}
                className="inline-flex h-10 items-center gap-2 bg-[#1E1417] px-5 text-xs font-medium tracking-[0.12em] text-white uppercase whitespace-nowrap hover:bg-[#3A272D]"
              >
                <MapPin className="h-3.5 w-3.5" />
                Qatar Locations Delivery Charge
              </button>
              <button
                type="button"
                onClick={() => {
                  setDeliveryDraft(deliverySettings);
                  setUaeModalOpen(true);
                }}
                className="inline-flex h-10 items-center gap-2 border border-[#1E1417] bg-[#FCEEF2] px-5 text-xs font-medium tracking-[0.12em] text-[#1E1417] uppercase whitespace-nowrap hover:bg-[#1E1417] hover:text-white"
              >
                <MapPin className="h-3.5 w-3.5" />
                UAE Delivery Charge
              </button>
              <button
                type="button"
                onClick={() => {
                  setDeliveryDraft(deliverySettings);
                  setNewLocRegion('qatar');
                  setNewLocName('');
                  setNewLocCharge('15');
                  setAddLocationModalOpen(true);
                }}
                className="inline-flex h-10 items-center gap-2 border border-[#1E1417] bg-[#FFF7F9] px-5 text-xs font-medium tracking-[0.12em] text-[#1E1417] uppercase whitespace-nowrap hover:bg-[#1E1417] hover:text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Location
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await onSaveDeliverySettings({ ...deliveryDraft, freeDeliveryEnabled: false });
              }}
              className="max-w-xl space-y-5 border border-[#ECCFD7] bg-[#FFF7F9] p-6"
            >
              <h2 className="border-b border-[#ECCFD7] pb-3 font-serif text-2xl font-normal">
                Default Delivery Charge Configuration
              </h2>
              <p className="text-sm text-[#665156]">
                Configure the default international delivery charge. Orders to Qatar, the UAE, and
                custom locations automatically compute and add their regional delivery rate into the
                order total.
              </p>
              <div>
                <label
                  htmlFor="admin-delivery-charge"
                  className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                >
                  Standard Delivery Charge (QAR)
                </label>
                <input
                  id="admin-delivery-charge"
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  value={deliveryDraft.deliveryCharge}
                  onChange={(e) =>
                    setDeliveryDraft({
                      ...deliveryDraft,
                      deliveryCharge: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="tabular-nums mt-1.5 h-11 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                />
              </div>

              <div className="border-t border-[#ECCFD7] pt-4 text-xs text-[#665156]">
                Checkout preview:{' '}
                <span className="font-medium text-[#1E1417]">
                  Flat {formatCurrency(deliveryDraft.deliveryCharge)} default · Qatar from{' '}
                  {formatCurrency(deliveryDraft.qatarLocationCharges?.Doha ?? 10)} · UAE from{' '}
                  {formatCurrency(deliveryDraft.uaeDeliveryCharge)} (auto-included in order total)
                </span>
              </div>

              <button
                type="submit"
                className="h-11 bg-[#1E1417] px-7 text-xs font-medium tracking-[0.14em] text-white uppercase hover:bg-[#3A272D]"
              >
                Save Delivery Charge
              </button>
            </form>

            {Object.keys(deliverySettings.customLocationCharges || {}).length > 0 && (
              <div className="max-w-xl space-y-4 border border-[#ECCFD7] bg-[#FFF7F9] p-6">
                <h2 className="border-b border-[#ECCFD7] pb-3 font-serif text-2xl font-normal">
                  Additional Delivery Destinations
                </h2>
                <div className="space-y-2.5">
                  {Object.entries(deliverySettings.customLocationCharges || {}).map(
                    ([loc, charge]) => (
                      <div
                        key={loc}
                        className="flex items-center justify-between gap-3 border border-[#ECCFD7] bg-[#FCEEF2] px-3.5 py-2.5"
                      >
                        <div>
                          <span className="text-sm font-medium text-[#1E1417]">{loc}</span>
                          <span className="ml-2 text-xs text-[#665156]">
                            {formatCurrency(charge)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            const nextCustom = { ...(deliverySettings.customLocationCharges || {}) };
                            delete nextCustom[loc];
                            await onSaveDeliverySettings({
                              ...deliverySettings,
                              customLocationCharges: nextCustom,
                            });
                          }}
                          aria-label={`Remove ${loc}`}
                          className="inline-flex h-8 w-8 items-center justify-center text-[#8C233B] hover:bg-[#FFF7F9]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'cms' && (
          <>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await onSaveCms(cmsDraft);
            }}
            className="max-w-2xl space-y-4 border border-[#ECCFD7] bg-[#FFF7F9] p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECCFD7] pb-3">
              <h2 className="font-serif text-2xl font-normal">
                Live Storefront Content Editor
              </h2>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={openFlagshipModal}
                  className="inline-flex h-9 items-center gap-1.5 border border-[#1E1417] bg-[#FCEEF2] px-3.5 text-xs font-medium tracking-[0.1em] text-[#1E1417] uppercase hover:bg-[#1E1417] hover:text-white"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  Edit Flagship Store
                </button>
                <button
                  type="button"
                  onClick={openDisplayPhotosModal}
                  className="inline-flex h-9 items-center gap-1.5 border border-[#1E1417] bg-[#FCEEF2] px-3.5 text-xs font-medium tracking-[0.1em] text-[#1E1417] uppercase hover:bg-[#1E1417] hover:text-white"
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  Change Display Photos
                </button>
              </div>
            </div>
            <div>
              <label htmlFor="cms-ann" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
                Announcement Bar
              </label>
              <input
                id="cms-ann"
                value={cmsDraft.announcement}
                onChange={(e) => setCmsDraft({ ...cmsDraft, announcement: e.target.value })}
                className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="cms-eye" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
                Hero Eyebrow
              </label>
              <input
                id="cms-eye"
                value={cmsDraft.heroEyebrow}
                onChange={(e) => setCmsDraft({ ...cmsDraft, heroEyebrow: e.target.value })}
                className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="cms-title" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
                Hero Headline
              </label>
              <input
                id="cms-title"
                value={cmsDraft.heroTitle}
                onChange={(e) => setCmsDraft({ ...cmsDraft, heroTitle: e.target.value })}
                className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="cms-sub" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
                Hero Subtitle
              </label>
              <textarea
                id="cms-sub"
                rows={3}
                value={cmsDraft.heroSubtitle}
                onChange={(e) => setCmsDraft({ ...cmsDraft, heroSubtitle: e.target.value })}
                className="mt-1.5 w-full border border-[#ECCFD7] bg-[#FCEEF2] p-3 text-sm focus:border-[#1E1417] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="cms-promo-t" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
                Promotional Section Headline
              </label>
              <input
                id="cms-promo-t"
                value={cmsDraft.promoTitle}
                onChange={(e) => setCmsDraft({ ...cmsDraft, promoTitle: e.target.value })}
                className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="cms-promo-b" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
                Promotional Section Copy
              </label>
              <textarea
                id="cms-promo-b"
                rows={3}
                value={cmsDraft.promoBody}
                onChange={(e) => setCmsDraft({ ...cmsDraft, promoBody: e.target.value })}
                className="mt-1.5 w-full border border-[#ECCFD7] bg-[#FCEEF2] p-3 text-sm focus:border-[#1E1417] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="cms-cod-note" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
                Cash on Delivery Note (Shown beside Cash on Delivery button)
              </label>
              <input
                id="cms-cod-note"
                maxLength={280}
                value={cmsDraft.codNote ?? ''}
                onChange={(e) => setCmsDraft({ ...cmsDraft, codNote: e.target.value })}
                placeholder="e.g. Please prepare exact cash upon courier arrival."
                className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
              />
              <p className="mt-1 text-xs text-[#665156]">
                Displayed as &ldquo;Note: ...&rdquo; next to the Cash on Delivery button at checkout. Leave blank to hide.
              </p>
            </div>
            <button
              type="submit"
              className="h-11 bg-[#1E1417] px-7 text-xs font-medium tracking-[0.14em] text-white uppercase hover:bg-[#3A272D]"
            >
              Publish Storefront Changes
            </button>
          </form>

          <div className="mt-6 max-w-2xl space-y-4 border border-[#ECCFD7] bg-[#FFF7F9] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECCFD7] pb-3">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[#1E1417]" />
                <h2 className="font-serif text-2xl font-normal">
                  Admin Security &amp; Login Credentials
                </h2>
              </div>
              <span
                className={`text-[11px] font-medium tracking-[0.12em] uppercase ${
                  adminSecurityEnabled ? 'text-[#254E3A]' : 'text-[#8C233B]'
                }`}
              >
                {adminSecurityEnabled ? 'Password Enabled' : 'No Password Set'}
              </span>
            </div>

            {!adminSecurityEnabled ? (
              <div className="space-y-4">
                <p className="text-sm text-[#665156]">
                  Admin currently opens directly without requiring an email or password. Set an
                  admin email and password below whenever you want to lock the console.
                </p>
                <button
                  type="button"
                  onClick={openSecurityModal}
                  className="inline-flex h-10 items-center gap-2 bg-[#1E1417] px-6 text-xs font-medium tracking-[0.12em] text-white uppercase hover:bg-[#3A272D]"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Set Admin Email &amp; Password
                </button>
              </div>
            ) : (
              <>
                <p className="text-sm text-[#665156]">
                  Active admin email:{' '}
                  <span className="font-medium text-[#1E1417]">
                    {adminEmail || configuredAdminEmail || 'sophiastyle@gmail.com'}
                  </span>
                </p>
                {hasEnvPassword ? (
                  <div className="border border-[#ECCFD7] bg-[#FCEEF2] p-4 text-xs leading-relaxed text-[#665156]">
                    Admin login email and password are managed by your{' '}
                    <span className="font-medium text-[#1E1417]">ADMIN_EMAIL</span> and{' '}
                    <span className="font-medium text-[#1E1417]">ADMIN_PASSWORD</span> secrets in{' '}
                    <span className="font-medium text-[#1E1417]">Settings &rarr; Secrets</span>.
                    Update those secrets to change your login credentials.
                  </div>
                ) : (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!onUpdateAdminCredentials) return;
                      setCredError('');
                      if (credNewPw && credNewPw.length < 8) {
                        setCredError('New password must be at least 8 characters long.');
                        return;
                      }
                      setCredSaving(true);
                      try {
                        const res = await onUpdateAdminCredentials({
                          currentPassword: credCurrentPw,
                          newEmail: credEmail.trim(),
                          newPassword: credNewPw,
                        });
                        if (!res.ok) {
                          setCredError(res.error || 'Could not update credentials.');
                        } else {
                          setCredCurrentPw('');
                          setCredNewPw('');
                        }
                      } finally {
                        setCredSaving(false);
                      }
                    }}
                    className="space-y-4"
                  >
                    <div>
                      <label
                        htmlFor="admin-cred-email"
                        className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                      >
                        Admin Email
                      </label>
                      <input
                        id="admin-cred-email"
                        type="email"
                        required
                        value={credEmail}
                        onChange={(e) => setCredEmail(e.target.value)}
                        className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="admin-cred-current"
                          className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                        >
                          Current Password
                        </label>
                        <input
                          id="admin-cred-current"
                          type="password"
                          required
                          value={credCurrentPw}
                          onChange={(e) => setCredCurrentPw(e.target.value)}
                          className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="admin-cred-new"
                          className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                        >
                          New Password (optional)
                        </label>
                        <input
                          id="admin-cred-new"
                          type="password"
                          minLength={8}
                          value={credNewPw}
                          onChange={(e) => setCredNewPw(e.target.value)}
                          placeholder="Minimum 8 characters"
                          className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                        />
                      </div>
                    </div>
                    {credError && (
                      <p className="text-xs text-[#8C233B]" role="alert">
                        {credError}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="submit"
                        disabled={credSaving}
                        className="h-10 border border-[#1E1417] bg-[#1E1417] px-6 text-xs font-medium tracking-[0.12em] text-white uppercase hover:bg-[#3A272D] disabled:opacity-60"
                      >
                        {credSaving ? 'Saving...' : 'Update Admin Login'}
                      </button>
                      {onResetAdminCredentials && !confirmResetCred && (
                        <button
                          type="button"
                          onClick={() => setConfirmResetCred(true)}
                          className="h-10 border border-[#8C233B] bg-[#FFF7F9] px-5 text-xs font-medium tracking-[0.12em] text-[#8C233B] uppercase hover:bg-[#8C233B] hover:text-white"
                        >
                          Remove Password
                        </button>
                      )}
                      {onResetAdminCredentials && confirmResetCred && (
                        <div className="flex flex-wrap items-center gap-2 border border-[#8C233B]/40 bg-[#FCEEF2] px-3 py-2">
                          <span className="text-xs text-[#8C233B]">
                            Remove password and allow direct admin entry?
                          </span>
                          <button
                            type="button"
                            onClick={async () => {
                              setCredSaving(true);
                              const res = await onResetAdminCredentials();
                              setCredSaving(false);
                              setConfirmResetCred(false);
                              if (!res.ok) {
                                setCredError(res.error || 'Could not remove admin password.');
                              }
                            }}
                            className="bg-[#8C233B] px-3 py-1.5 text-[11px] font-medium tracking-[0.1em] text-white uppercase hover:bg-[#6E1A2D]"
                          >
                            Confirm Remove
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmResetCred(false)}
                            className="border border-[#ECCFD7] bg-white px-3 py-1.5 text-[11px] font-medium tracking-[0.1em] text-[#1E1417] uppercase"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  </form>
                )}
              </>
            )}
          </div>
          </>
        )}
      </div>

      {/* Add / Edit Product Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingProduct ? 'Edit Product' : 'Add Product'}
          onClick={() => setModalOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto border border-[#ECCFD7] bg-[#FCEEF2] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#ECCFD7] pb-3">
              <h2 className="font-serif text-2xl font-normal">
                {editingProduct ? 'Edit Product' : 'Add New Product'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close product modal"
                className="inline-flex h-9 w-9 items-center justify-center"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleProductSubmit} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="ap-title" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
                  Product Title *
                </label>
                <input
                  id="ap-title"
                  required
                  value={pTitle}
                  onChange={(e) => setPTitle(e.target.value)}
                  className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm"
                />
              </div>

              <div>
                <label htmlFor="ap-price" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
                  Price (QAR) *
                </label>
                <input
                  id="ap-price"
                  type="number"
                  min={1}
                  required
                  value={pPrice}
                  onChange={(e) => setPPrice(e.target.value)}
                  className="tabular-nums mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm"
                />
              </div>

              <div>
                <label htmlFor="ap-sale" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
                  Sale Price (QAR optional)
                </label>
                <input
                  id="ap-sale"
                  type="number"
                  min={1}
                  value={pSalePrice}
                  onChange={(e) => setPSalePrice(e.target.value)}
                  className="tabular-nums mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm"
                />
              </div>

              <div>
                <label htmlFor="ap-stock" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
                  Stock *
                </label>
                <input
                  id="ap-stock"
                  type="number"
                  min={0}
                  required
                  value={pStock}
                  onChange={(e) => setPStock(e.target.value)}
                  className="tabular-nums mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm"
                />
              </div>

              <div>
                <label htmlFor="ap-sil" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
                  Silhouette
                </label>
                <select
                  id="ap-sil"
                  value={pSilhouette}
                  onChange={(e) => setPSilhouette(e.target.value as GarmentSilhouette)}
                  className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm"
                >
                  {GARMENT_SILHOUETTES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="ap-cats" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
                  Categories (Women, Men, New Arrivals, Sale)
                </label>
                <input
                  id="ap-cats"
                  required
                  value={pCategories}
                  onChange={(e) => setPCategories(e.target.value)}
                  className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="ap-sizes" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
                  Sizes
                </label>
                <div className="mt-1.5 flex items-center gap-2">
                  <input
                    id="ap-sizes"
                    required
                    value={pSizes}
                    onChange={(e) => setPSizes(e.target.value)}
                    className="h-10 flex-1 border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const list = pSizes
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean);
                      if (!list.includes('F/S')) {
                        setPSizes([...list, 'F/S'].join(', '));
                      }
                    }}
                    className="h-10 shrink-0 border border-[#1E1417] bg-[#FCEEF2] px-3 text-xs font-medium tracking-[0.08em] text-[#1E1417] uppercase hover:bg-[#1E1417] hover:text-white"
                  >
                    + F/S
                  </button>
                </div>
              </div>

              <div className="sm:col-span-2 border border-[#ECCFD7] bg-[#FFF7F9] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
                    Colors &amp; Swatches *
                  </span>
                  <span className="text-[11px] text-[#665156]">
                    Garment preview automatically shifts when customers pick a color
                  </span>
                </div>

                {/* Preset swatch quick-toggles */}
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(COLOR_SWATCH_HEX).map(([presetName, presetHex]) => {
                    const active = pColorList.includes(presetName);
                    return (
                      <button
                        key={presetName}
                        type="button"
                        onClick={() => {
                          setPColorList((prev) =>
                            active
                              ? prev.length > 1
                                ? prev.filter((c) => c !== presetName)
                                : prev
                              : [...prev, presetName]
                          );
                        }}
                        className={`inline-flex items-center gap-1.5 border px-2.5 py-1 text-xs transition-colors ${
                          active
                            ? 'border-[#1E1417] bg-[#1E1417] text-white'
                            : 'border-[#ECCFD7] bg-[#FCEEF2] text-[#1E1417] hover:border-[#1E1417]'
                        }`}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full border border-black/20"
                          style={{ backgroundColor: presetHex }}
                          aria-hidden="true"
                        />
                        {presetName}
                      </button>
                    );
                  })}
                </div>

                {/* Add custom color row + Add Color button */}
                <div className="flex flex-wrap items-end gap-2 border-t border-[#ECCFD7] pt-3">
                  <div>
                    <label
                      htmlFor="ap-new-color-hex"
                      className="block text-[10px] font-medium tracking-[0.1em] text-[#665156] uppercase"
                    >
                      Swatch
                    </label>
                    <input
                      id="ap-new-color-hex"
                      type="color"
                      value={newColorHex}
                      onChange={(e) => setNewColorHex(e.target.value)}
                      className="mt-1 h-9 w-11 cursor-pointer border border-[#ECCFD7] bg-[#FCEEF2] p-0.5"
                    />
                  </div>
                  <div className="min-w-[140px] flex-1">
                    <label
                      htmlFor="ap-new-color-name"
                      className="block text-[10px] font-medium tracking-[0.1em] text-[#665156] uppercase"
                    >
                      Color Name
                    </label>
                    <input
                      id="ap-new-color-name"
                      type="text"
                      value={newColorName}
                      onChange={(e) => setNewColorName(e.target.value)}
                      placeholder="e.g. Rose Blush, Sage"
                      className="mt-1 h-9 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-2.5 text-xs focus:border-[#1E1417] focus:outline-none"
                    />
                  </div>
                  <div className="min-w-[180px] flex-1">
                    <label
                      htmlFor="ap-new-color-img"
                      className="block text-[10px] font-medium tracking-[0.1em] text-[#665156] uppercase"
                    >
                      Color Photo (optional)
                    </label>
                    <div className="mt-1 flex items-center gap-1.5">
                      {newColorImg && (
                        <img
                          src={newColorImg}
                          alt="New color photo preview"
                          referrerPolicy="no-referrer"
                          className="h-9 w-8 shrink-0 border border-[#ECCFD7] bg-white object-cover"
                        />
                      )}
                      <input
                        id="ap-new-color-img"
                        type="text"
                        value={newColorImg}
                        onChange={(e) => setNewColorImg(e.target.value)}
                        placeholder="Paste URL or open file"
                        className="h-9 min-w-[110px] flex-1 border border-[#ECCFD7] bg-[#FCEEF2] px-2.5 text-xs focus:border-[#1E1417] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => newColorFileInputRef.current?.click()}
                        aria-label="Open file for new color photo"
                        className="inline-flex h-9 shrink-0 items-center gap-1 border border-[#1E1417] bg-[#FCEEF2] px-2.5 text-[11px] font-medium tracking-[0.08em] text-[#1E1417] uppercase whitespace-nowrap hover:bg-[#1E1417] hover:text-white"
                      >
                        <Upload className="h-3 w-3" />
                        Open File
                      </button>
                      <input
                        ref={newColorFileInputRef}
                        id="ap-new-color-file"
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        aria-label="Upload file for new color photo"
                        onChange={(e) => handleImageFileSelect(e, (url) => setNewColorImg(url))}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddProductColor}
                    className="inline-flex h-9 items-center gap-1.5 bg-[#1E1417] px-3.5 text-xs font-medium tracking-[0.1em] text-white uppercase hover:bg-[#3A272D]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Color
                  </button>
                </div>

                {/* Selected Colors List */}
                <div className="space-y-2 border-t border-[#ECCFD7] pt-2.5">
                  {pColorList.map((col, idx) => {
                    const colHex = resolveColorHex(col, pColorHexes);
                    const colorFileId = `ap-color-file-${idx}-${col.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
                    const colorPhoto = pColorImages[col] || '';
                    return (
                      <div
                        key={col}
                        className="flex flex-wrap items-center gap-2 border border-[#ECCFD7] bg-[#FCEEF2] px-2.5 py-1.5"
                      >
                        <input
                          type="color"
                          aria-label={`Hex color for ${col}`}
                          value={colHex}
                          onChange={(e) =>
                            setPColorHexes((prev) => ({ ...prev, [col]: e.target.value }))
                          }
                          className="h-6 w-7 cursor-pointer border border-[#ECCFD7] bg-transparent p-0"
                        />
                        <span className="min-w-[84px] text-xs font-medium text-[#1E1417]">
                          {col}
                        </span>
                        {colorPhoto && (
                          <img
                            src={colorPhoto}
                            alt={`${col} swatch preview`}
                            referrerPolicy="no-referrer"
                            className="h-8 w-7 shrink-0 border border-[#ECCFD7] bg-white object-cover"
                          />
                        )}
                        <input
                          type="text"
                          aria-label={`Photo URL for ${col}`}
                          value={colorPhoto}
                          onChange={(e) =>
                            setPColorImages((prev) => ({ ...prev, [col]: e.target.value }))
                          }
                          placeholder="Auto-tinted from main image (or open file / paste URL)"
                          className="h-8 min-w-[140px] flex-1 border border-[#ECCFD7] bg-[#FFF7F9] px-2 text-xs focus:border-[#1E1417] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => document.getElementById(colorFileId)?.click()}
                          aria-label={`Open file for ${col} photo`}
                          className="inline-flex h-8 shrink-0 items-center gap-1 border border-[#1E1417] bg-[#FFF7F9] px-2.5 text-[10px] font-medium tracking-[0.08em] text-[#1E1417] uppercase whitespace-nowrap hover:bg-[#1E1417] hover:text-white"
                        >
                          <Upload className="h-3 w-3" />
                          Open File
                        </button>
                        <input
                          id={colorFileId}
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          aria-label={`Upload file for ${col} photo`}
                          onChange={(e) =>
                            handleImageFileSelect(e, (url) =>
                              setPColorImages((prev) => ({ ...prev, [col]: url }))
                            )
                          }
                        />
                        {pColorList.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setPColorList((prev) => prev.filter((item) => item !== col))
                            }
                            aria-label={`Remove color ${col}`}
                            className="inline-flex h-7 w-7 items-center justify-center text-[#8C233B] hover:bg-[#FFF7F9]"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="ap-img" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
                  Product Picture / Image URL
                </label>
                <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
                  {pImageUrl ? (
                    <img
                      src={pImageUrl}
                      alt="Product picture preview"
                      referrerPolicy="no-referrer"
                      className="h-12 w-10 shrink-0 border border-[#ECCFD7] bg-[#FFF7F9] object-cover"
                    />
                  ) : (
                    <div className="flex h-12 w-10 shrink-0 items-center justify-center border border-[#ECCFD7] bg-[#FFF7F9] text-[#665156]">
                      <ImageIcon className="h-4 w-4" />
                    </div>
                  )}
                  <input
                    id="ap-img"
                    value={pImageUrl}
                    onChange={(e) => setPImageUrl(e.target.value)}
                    placeholder="Paste image URL or click Open File..."
                    className="h-10 min-w-[180px] flex-1 border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => mainImgFileInputRef.current?.click()}
                    className="inline-flex h-10 shrink-0 items-center gap-1.5 border border-[#1E1417] bg-[#FCEEF2] px-4 text-xs font-medium tracking-[0.1em] text-[#1E1417] uppercase whitespace-nowrap hover:bg-[#1E1417] hover:text-white"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Open File
                  </button>
                  <input
                    ref={mainImgFileInputRef}
                    id="ap-img-file"
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    aria-label="Open file to upload product picture"
                    onChange={(e) => handleImageFileSelect(e, (url) => setPImageUrl(url))}
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="ap-desc" className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase">
                  Description *
                </label>
                <textarea
                  id="ap-desc"
                  required
                  rows={3}
                  value={pDescription}
                  onChange={(e) => setPDescription(e.target.value)}
                  className="mt-1.5 w-full border border-[#ECCFD7] bg-[#FFF7F9] p-3 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="h-11 w-full bg-[#1E1417] text-xs font-medium tracking-[0.14em] text-white uppercase hover:bg-[#3A272D]"
                >
                  {editingProduct ? 'Save Product Changes' : 'Publish Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Qatar Locations Delivery Charge Modal */}
      {qatarModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Qatar Locations Delivery Charge"
          onClick={() => setQatarModalOpen(false)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-2xl flex-col border border-[#ECCFD7] bg-[#FCEEF2] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between border-b border-[#ECCFD7] pb-3">
              <div>
                <h2 className="font-serif text-2xl font-normal">
                  Qatar Delivery Charge — All Locations
                </h2>
                <p className="text-xs text-[#665156]">
                  Designate the delivery fee (QAR) for every municipality and zone in Qatar.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQatarModalOpen(false)}
                aria-label="Close Qatar delivery charge modal"
                className="inline-flex h-9 w-9 items-center justify-center"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 flex shrink-0 flex-wrap items-end gap-2 border border-[#ECCFD7] bg-[#FFF7F9] p-3">
              <div className="flex-1 min-w-[160px]">
                <label
                  htmlFor="qatar-bulk-rate"
                  className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                >
                  Apply Uniform Rate to All Qatar Locations (QAR)
                </label>
                <input
                  id="qatar-bulk-rate"
                  type="number"
                  min={0}
                  step="0.5"
                  value={qatarBulkRate}
                  onChange={(e) => setQatarBulkRate(e.target.value)}
                  className="tabular-nums mt-1 h-9 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-3 text-sm"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  const rate = Math.max(0, Number(qatarBulkRate) || 0);
                  const nextMap: Record<string, number> = {};
                  for (const loc of QATAR_LOCATIONS) {
                    nextMap[loc] = rate;
                  }
                  setDeliveryDraft((prev) => ({
                    ...prev,
                    qatarLocationCharges: nextMap,
                  }));
                }}
                className="h-9 border border-[#1E1417] bg-[#FCEEF2] px-4 text-xs font-medium tracking-[0.12em] text-[#1E1417] uppercase hover:bg-[#1E1417] hover:text-white"
              >
                Apply to All
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await onSaveDeliverySettings(deliveryDraft);
                setQatarModalOpen(false);
              }}
              className="mt-4 flex min-h-0 flex-1 flex-col"
            >
              <div className="grid grid-cols-1 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
                {Array.from(
                  new Set([
                    ...QATAR_LOCATIONS,
                    ...Object.keys(deliveryDraft.qatarLocationCharges || {}),
                  ])
                ).map((loc) => {
                  const isCustomQatar = !(QATAR_LOCATIONS as readonly string[]).includes(loc);
                  return (
                    <div
                      key={loc}
                      className="flex items-center justify-between gap-2 border border-[#ECCFD7] bg-[#FFF7F9] px-3 py-2"
                    >
                      <label
                        htmlFor={`qatar-loc-${loc}`}
                        className="text-xs font-medium text-[#1E1417]"
                      >
                        {loc}
                      </label>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs text-[#665156]">QAR</span>
                        <input
                          id={`qatar-loc-${loc}`}
                          type="number"
                          min={0}
                          step="0.5"
                          required
                          value={deliveryDraft.qatarLocationCharges?.[loc] ?? 0}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            setDeliveryDraft((prev) => ({
                              ...prev,
                              qatarLocationCharges: {
                                ...prev.qatarLocationCharges,
                                [loc]: val,
                              },
                            }));
                          }}
                          className="tabular-nums h-9 w-20 border border-[#ECCFD7] bg-[#FCEEF2] px-2.5 text-right text-sm focus:border-[#1E1417] focus:outline-none"
                        />
                        {isCustomQatar && (
                          <button
                            type="button"
                            onClick={() => {
                              setDeliveryDraft((prev) => {
                                const nextMap = { ...prev.qatarLocationCharges };
                                delete nextMap[loc];
                                return { ...prev, qatarLocationCharges: nextMap };
                              });
                            }}
                            aria-label={`Remove ${loc}`}
                            className="inline-flex h-7 w-7 items-center justify-center text-[#8C233B] hover:bg-[#FCEEF2]"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 flex shrink-0 justify-end gap-3 border-t border-[#ECCFD7] pt-4">
                <button
                  type="button"
                  onClick={() => setQatarModalOpen(false)}
                  className="h-10 border border-[#ECCFD7] bg-[#FFF7F9] px-5 text-xs font-medium tracking-[0.12em] uppercase hover:border-[#1E1417]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-10 bg-[#1E1417] px-6 text-xs font-medium tracking-[0.14em] text-white uppercase hover:bg-[#3A272D]"
                >
                  Save Qatar Delivery Charges
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* UAE Delivery Charge Modal */}
      {uaeModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="UAE Delivery Charge"
          onClick={() => setUaeModalOpen(false)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-lg flex-col border border-[#ECCFD7] bg-[#FCEEF2] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between border-b border-[#ECCFD7] pb-3">
              <div>
                <h2 className="font-serif text-2xl font-normal">UAE Delivery Charge</h2>
                <p className="text-xs text-[#665156]">
                  Designate the UAE base fee and individual rates across all 7 Emirates.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUaeModalOpen(false)}
                aria-label="Close UAE delivery charge modal"
                className="inline-flex h-9 w-9 items-center justify-center"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await onSaveDeliverySettings(deliveryDraft);
                setUaeModalOpen(false);
              }}
              className="mt-4 flex min-h-0 flex-1 flex-col"
            >
              <div className="space-y-4 overflow-y-auto pr-1">
                <div className="border border-[#ECCFD7] bg-[#FFF7F9] p-4">
                  <label
                    htmlFor="uae-base-charge"
                    className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                  >
                    Default UAE Delivery Charge (QAR)
                  </label>
                  <input
                    id="uae-base-charge"
                    type="number"
                    min={0}
                    step="0.5"
                    required
                    value={deliveryDraft.uaeDeliveryCharge}
                    onChange={(e) =>
                      setDeliveryDraft((prev) => ({
                        ...prev,
                        uaeDeliveryCharge: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="tabular-nums mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                  />
                </div>

                <div className="space-y-2.5">
                  {Array.from(
                    new Set([
                      ...UAE_LOCATIONS,
                      ...Object.keys(deliveryDraft.uaeLocationCharges || {}),
                    ])
                  ).map((emirate) => {
                    const isCustomUae = !(UAE_LOCATIONS as readonly string[]).includes(emirate);
                    return (
                      <div
                        key={emirate}
                        className="flex items-center justify-between gap-3 border border-[#ECCFD7] bg-[#FFF7F9] px-3.5 py-2.5"
                      >
                        <label
                          htmlFor={`uae-loc-${emirate}`}
                          className="text-xs font-medium text-[#1E1417]"
                        >
                          {emirate}
                        </label>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs text-[#665156]">QAR</span>
                          <input
                            id={`uae-loc-${emirate}`}
                            type="number"
                            min={0}
                            step="0.5"
                            required
                            value={deliveryDraft.uaeLocationCharges?.[emirate] ?? 0}
                            onChange={(e) => {
                              const val = Math.max(0, Number(e.target.value) || 0);
                              setDeliveryDraft((prev) => ({
                                ...prev,
                                uaeLocationCharges: {
                                  ...prev.uaeLocationCharges,
                                  [emirate]: val,
                                },
                              }));
                            }}
                            className="tabular-nums h-9 w-24 border border-[#ECCFD7] bg-[#FCEEF2] px-2.5 text-right text-sm focus:border-[#1E1417] focus:outline-none"
                          />
                          {isCustomUae && (
                            <button
                              type="button"
                              onClick={() => {
                                setDeliveryDraft((prev) => {
                                  const nextMap = { ...prev.uaeLocationCharges };
                                  delete nextMap[emirate];
                                  return { ...prev, uaeLocationCharges: nextMap };
                                });
                              }}
                              aria-label={`Remove ${emirate}`}
                              className="inline-flex h-7 w-7 items-center justify-center text-[#8C233B] hover:bg-[#FCEEF2]"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4 flex shrink-0 justify-end gap-3 border-t border-[#ECCFD7] pt-4">
                <button
                  type="button"
                  onClick={() => setUaeModalOpen(false)}
                  className="h-10 border border-[#ECCFD7] bg-[#FFF7F9] px-5 text-xs font-medium tracking-[0.12em] uppercase hover:border-[#1E1417]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-10 bg-[#1E1417] px-6 text-xs font-medium tracking-[0.14em] text-white uppercase hover:bg-[#3A272D]"
                >
                  Save UAE Delivery Charges
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Delivery Location Modal */}
      {addLocationModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Add Delivery Location"
          onClick={() => setAddLocationModalOpen(false)}
        >
          <div
            className="w-full max-w-md border border-[#ECCFD7] bg-[#FCEEF2] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#ECCFD7] pb-3">
              <div>
                <h2 className="font-serif text-2xl font-normal">Add Delivery Location</h2>
                <p className="text-xs text-[#665156]">
                  Add a new delivery zone or destination and designate its rate in QAR.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddLocationModalOpen(false)}
                aria-label="Close add location modal"
                className="inline-flex h-9 w-9 items-center justify-center"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const cleanName = newLocName.trim();
                if (!cleanName) return;
                const parsedCharge = Math.max(0, Number(newLocCharge) || 0);
                const baseSettings = deliverySettings;
                let nextSettings: DeliverySettings;
                if (newLocRegion === 'qatar') {
                  nextSettings = {
                    ...baseSettings,
                    qatarLocationCharges: {
                      ...baseSettings.qatarLocationCharges,
                      [cleanName]: parsedCharge,
                    },
                  };
                } else if (newLocRegion === 'uae') {
                  nextSettings = {
                    ...baseSettings,
                    uaeLocationCharges: {
                      ...baseSettings.uaeLocationCharges,
                      [cleanName]: parsedCharge,
                    },
                  };
                } else {
                  nextSettings = {
                    ...baseSettings,
                    customLocationCharges: {
                      ...(baseSettings.customLocationCharges || {}),
                      [cleanName]: parsedCharge,
                    },
                  };
                }
                await onSaveDeliverySettings(nextSettings);
                setAddLocationModalOpen(false);
                setNewLocName('');
              }}
              className="mt-5 space-y-4"
            >
              <div>
                <label
                  htmlFor="add-loc-region"
                  className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                >
                  Region *
                </label>
                <select
                  id="add-loc-region"
                  value={newLocRegion}
                  onChange={(e) =>
                    setNewLocRegion(e.target.value as 'qatar' | 'uae' | 'custom')
                  }
                  className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                >
                  <option value="qatar">Qatar</option>
                  <option value="uae">United Arab Emirates</option>
                  <option value="custom">Other Country / Destination</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="add-loc-name"
                  className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                >
                  Location Name *
                </label>
                <input
                  id="add-loc-name"
                  type="text"
                  required
                  value={newLocName}
                  onChange={(e) => setNewLocName(e.target.value)}
                  placeholder={
                    newLocRegion === 'qatar'
                      ? 'e.g. Msheireb Downtown'
                      : newLocRegion === 'uae'
                        ? 'e.g. Al Ain'
                        : 'e.g. Bahrain'
                  }
                  className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="add-loc-charge"
                  className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                >
                  Delivery Charge (QAR) *
                </label>
                <input
                  id="add-loc-charge"
                  type="number"
                  min={0}
                  step="0.5"
                  required
                  value={newLocCharge}
                  onChange={(e) => setNewLocCharge(e.target.value)}
                  className="tabular-nums mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 border-t border-[#ECCFD7] pt-4">
                <button
                  type="button"
                  onClick={() => setAddLocationModalOpen(false)}
                  className="h-10 border border-[#ECCFD7] bg-[#FFF7F9] px-5 text-xs font-medium tracking-[0.12em] uppercase hover:border-[#1E1417]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-10 bg-[#1E1417] px-6 text-xs font-medium tracking-[0.14em] text-white uppercase hover:bg-[#3A272D]"
                >
                  Save Location
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Return Item Modal */}
      {returnModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Record Return Item"
          onClick={() => setReturnModalOpen(false)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-xl flex-col border border-[#ECCFD7] bg-[#FCEEF2] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between border-b border-[#ECCFD7] pb-3">
              <div>
                <h2 className="font-serif text-2xl font-normal">Record Return Item</h2>
                <p className="text-xs text-[#665156]">
                  Log a customer return, assign a refund amount in QAR, and optionally restore stock.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReturnModalOpen(false)}
                aria-label="Close return item modal"
                className="inline-flex h-9 w-9 items-center justify-center"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await onCreateReturn({
                  orderId: rOrderId.trim(),
                  customerName: rCustomerName.trim(),
                  customerEmail: rCustomerEmail.trim(),
                  productId: rProductId,
                  productTitle: rProductTitle.trim(),
                  color: rColor.trim() || 'Default',
                  size: rSize.trim() || 'One Size',
                  qty: Math.max(1, Number(rQty) || 1),
                  reason: rReason.trim(),
                  status: rStatus,
                  refundAmount: Math.max(0, Number(rRefundAmount) || 0),
                  notes: rNotes.trim() || undefined,
                  restock: rRestock,
                });
                if (ok) {
                  setReturnModalOpen(false);
                }
              }}
              className="mt-4 flex min-h-0 flex-1 flex-col"
            >
              <div className="grid grid-cols-1 gap-4 overflow-y-auto pr-1 sm:grid-cols-2">
                {orders.length > 0 && (
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="ret-prefill-order"
                      className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                    >
                      Quick-Fill from Order
                    </label>
                    <select
                      id="ret-prefill-order"
                      value={orders.some((o) => o.id === rOrderId) ? rOrderId : ''}
                      onChange={(e) => {
                        const selected = orders.find((o) => o.id === e.target.value);
                        if (!selected) return;
                        setROrderId(selected.id);
                        setRCustomerName(selected.customerName);
                        setRCustomerEmail(selected.customerEmail);
                        const it = selected.items[0];
                        if (it) {
                          setRProductId(it.productId);
                          setRProductTitle(it.title);
                          setRColor(it.color);
                          setRSize(it.size);
                          setRQty('1');
                          setRRefundAmount(String(it.price));
                        }
                      }}
                      className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                    >
                      <option value="">Manual entry / custom order</option>
                      {orders.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.id} — {o.customerName} ({formatCurrency(o.total)})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="ret-order-id"
                    className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                  >
                    Order ID *
                  </label>
                  <input
                    id="ret-order-id"
                    required
                    value={rOrderId}
                    onChange={(e) => setROrderId(e.target.value.toUpperCase())}
                    placeholder="SPH-10482"
                    className="font-mono mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ret-status"
                    className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                  >
                    Return Status
                  </label>
                  <select
                    id="ret-status"
                    value={rStatus}
                    onChange={(e) => setRStatus(e.target.value as ReturnStatus)}
                    className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                  >
                    {RETURN_STATUS_FLOW.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="ret-cust-name"
                    className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                  >
                    Customer Name *
                  </label>
                  <input
                    id="ret-cust-name"
                    required
                    value={rCustomerName}
                    onChange={(e) => setRCustomerName(e.target.value)}
                    placeholder="Claire Vance"
                    className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ret-cust-email"
                    className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                  >
                    Customer Email
                  </label>
                  <input
                    id="ret-cust-email"
                    type="email"
                    value={rCustomerEmail}
                    onChange={(e) => setRCustomerEmail(e.target.value)}
                    placeholder="customer@example.com"
                    className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="ret-product-select"
                    className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                  >
                    Product *
                  </label>
                  <select
                    id="ret-product-select"
                    value={rProductId}
                    onChange={(e) => {
                      const prod = products.find((p) => p.id === e.target.value);
                      setRProductId(e.target.value);
                      if (prod) {
                        setRProductTitle(prod.title);
                        setRColor(prod.colors[0] || 'Obsidian');
                        setRSize(prod.sizes[0] || 'S');
                        const unit = prod.salePrice ?? prod.price;
                        setRRefundAmount(String(unit * Math.max(1, Number(rQty) || 1)));
                      }
                    }}
                    className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                  >
                    <option value="">Custom item title below</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} ({formatCurrency(p.salePrice ?? p.price)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="ret-item-title"
                    className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                  >
                    Returned Item Title *
                  </label>
                  <input
                    id="ret-item-title"
                    required
                    value={rProductTitle}
                    onChange={(e) => setRProductTitle(e.target.value)}
                    className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ret-color"
                    className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                  >
                    Color
                  </label>
                  <input
                    id="ret-color"
                    value={rColor}
                    onChange={(e) => setRColor(e.target.value)}
                    placeholder="Warm Stone"
                    className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ret-size"
                    className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                  >
                    Size
                  </label>
                  <input
                    id="ret-size"
                    value={rSize}
                    onChange={(e) => setRSize(e.target.value)}
                    placeholder="S"
                    className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ret-qty"
                    className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                  >
                    Quantity Returned *
                  </label>
                  <input
                    id="ret-qty"
                    type="number"
                    min={1}
                    required
                    value={rQty}
                    onChange={(e) => setRQty(e.target.value)}
                    className="tabular-nums mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ret-refund"
                    className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                  >
                    Refund Amount (QAR) *
                  </label>
                  <input
                    id="ret-refund"
                    type="number"
                    min={0}
                    step="0.5"
                    required
                    value={rRefundAmount}
                    onChange={(e) => setRRefundAmount(e.target.value)}
                    className="tabular-nums mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="ret-reason"
                    className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                  >
                    Return Reason *
                  </label>
                  <input
                    id="ret-reason"
                    required
                    value={rReason}
                    onChange={(e) => setRReason(e.target.value)}
                    placeholder="Size exchange / Defective / Changed mind"
                    className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="ret-notes"
                    className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                  >
                    Inspection Notes (Optional)
                  </label>
                  <textarea
                    id="ret-notes"
                    rows={2}
                    value={rNotes}
                    onChange={(e) => setRNotes(e.target.value)}
                    placeholder="Tags intact, inspected at Doha warehouse..."
                    className="mt-1.5 w-full border border-[#ECCFD7] bg-[#FFF7F9] p-2.5 text-sm focus:border-[#1E1417] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2 border border-[#ECCFD7] bg-[#FFF7F9] p-3">
                  <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[#1E1417]">
                    <input
                      type="checkbox"
                      checked={rRestock}
                      onChange={(e) => setRRestock(e.target.checked)}
                      className="h-4 w-4 accent-[#1E1417]"
                    />
                    Restore returned quantity back into product inventory immediately
                  </label>
                </div>
              </div>

              <div className="mt-4 flex shrink-0 justify-end gap-3 border-t border-[#ECCFD7] pt-4">
                <button
                  type="button"
                  onClick={() => setReturnModalOpen(false)}
                  className="h-10 border border-[#ECCFD7] bg-[#FFF7F9] px-5 text-xs font-medium tracking-[0.12em] uppercase hover:border-[#1E1417]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-10 bg-[#1E1417] px-6 text-xs font-medium tracking-[0.14em] text-white uppercase hover:bg-[#3A272D]"
                >
                  Save Return Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Change All Display Photos Modal */}
      {photosModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Change Display Photos"
          onClick={() => setPhotosModalOpen(false)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-4xl flex-col border border-[#ECCFD7] bg-[#FCEEF2] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#ECCFD7] pb-3">
              <div>
                <h2 className="font-serif text-2xl font-normal">Site Display Photos</h2>
                <p className="text-xs text-[#665156]">
                  Upload photos from your device or paste image URLs to update every storefront and
                  catalog display photo across the website.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPhotosDraft(structuredClone(DEFAULT_DISPLAY_PHOTOS))}
                  className="border border-[#ECCFD7] bg-[#FFF7F9] px-3 py-1.5 text-[11px] font-medium tracking-[0.1em] uppercase hover:border-[#1E1417]"
                >
                  Reset Storefront Defaults
                </button>
                <button
                  type="button"
                  onClick={() => setPhotosModalOpen(false)}
                  aria-label="Close display photos modal"
                  className="inline-flex h-9 w-9 items-center justify-center"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await onSaveDisplayPhotos(photosDraft, productPhotosDraft);
                if (ok) {
                  setPhotosModalOpen(false);
                }
              }}
              className="mt-4 flex min-h-0 flex-1 flex-col"
            >
              <div className="space-y-6 overflow-y-auto pr-1">
                <div>
                  <h3 className="mb-3 text-xs font-semibold tracking-[0.14em] text-[#665156] uppercase">
                    Storefront &amp; Brand Banners ({STOREFRONT_PHOTO_SLOTS.length})
                  </h3>
                  <div className="space-y-2.5">
                    {STOREFRONT_PHOTO_SLOTS.map((slot) => (
                      <div
                        key={slot.key}
                        className="flex flex-wrap items-center gap-3 border border-[#ECCFD7] bg-[#FFF7F9] p-3"
                      >
                        <img
                          src={photosDraft[slot.key] || DEFAULT_DISPLAY_PHOTOS[slot.key]}
                          alt={slot.label}
                          referrerPolicy="no-referrer"
                          className="h-14 w-14 shrink-0 border border-[#ECCFD7] bg-white object-cover"
                        />
                        <div className="min-w-[180px] flex-1">
                          <label
                            htmlFor={`photo-slot-${slot.key}`}
                            className="block text-xs font-medium text-[#1E1417]"
                          >
                            {slot.label}
                          </label>
                          <p className="text-[11px] text-[#665156]">{slot.location}</p>
                          <input
                            id={`photo-slot-${slot.key}`}
                            type="text"
                            value={photosDraft[slot.key]}
                            onChange={(e) =>
                              setPhotosDraft((prev) => ({
                                ...prev,
                                [slot.key]: e.target.value,
                              }))
                            }
                            placeholder="Paste image URL or upload file..."
                            className="mt-1.5 h-8 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-2.5 text-xs focus:border-[#1E1417] focus:outline-none"
                          />
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 border border-[#1E1417] bg-[#FCEEF2] px-3 text-[11px] font-medium tracking-[0.08em] text-[#1E1417] uppercase hover:bg-[#1E1417] hover:text-white">
                            <Upload className="h-3.5 w-3.5" />
                            Upload
                            <input
                              type="file"
                              accept="image/*"
                              className="sr-only"
                              aria-label={`Upload photo for ${slot.label}`}
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                const dataUrl = await readImageFileAsDataUrl(file);
                                if (dataUrl) {
                                  setPhotosDraft((prev) => ({
                                    ...prev,
                                    [slot.key]: dataUrl,
                                  }));
                                }
                                e.target.value = '';
                              }}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setPhotosDraft((prev) => ({
                                ...prev,
                                [slot.key]: DEFAULT_DISPLAY_PHOTOS[slot.key],
                              }))
                            }
                            className="h-8 border border-[#ECCFD7] bg-white px-2.5 text-[11px] text-[#665156] hover:border-[#1E1417] hover:text-[#1E1417]"
                          >
                            Reset
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="mb-3 text-xs font-semibold tracking-[0.14em] text-[#665156] uppercase">
                    Product Catalog Display Photos ({products.length})
                  </h3>
                  <div className="space-y-2.5">
                    {products.map((prod) => (
                      <div
                        key={prod.id}
                        className="flex flex-wrap items-center gap-3 border border-[#ECCFD7] bg-[#FFF7F9] p-3"
                      >
                        <img
                          src={productPhotosDraft[prod.id] || prod.imageUrl}
                          alt={prod.title}
                          referrerPolicy="no-referrer"
                          className="h-14 w-14 shrink-0 border border-[#ECCFD7] bg-white object-cover"
                        />
                        <div className="min-w-[180px] flex-1">
                          <label
                            htmlFor={`photo-prod-${prod.id}`}
                            className="block text-xs font-medium text-[#1E1417]"
                          >
                            {prod.title}
                          </label>
                          <p className="font-mono text-[11px] text-[#665156]">
                            {prod.sku} · {prod.categories.join(', ')}
                          </p>
                          <input
                            id={`photo-prod-${prod.id}`}
                            type="text"
                            value={productPhotosDraft[prod.id] ?? prod.imageUrl}
                            onChange={(e) =>
                              setProductPhotosDraft((prev) => ({
                                ...prev,
                                [prod.id]: e.target.value,
                              }))
                            }
                            placeholder="Paste product image URL or upload..."
                            className="mt-1.5 h-8 w-full border border-[#ECCFD7] bg-[#FCEEF2] px-2.5 text-xs focus:border-[#1E1417] focus:outline-none"
                          />
                        </div>
                        <label className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 border border-[#1E1417] bg-[#FCEEF2] px-3 text-[11px] font-medium tracking-[0.08em] text-[#1E1417] uppercase hover:bg-[#1E1417] hover:text-white">
                          <Upload className="h-3.5 w-3.5" />
                          Upload
                          <input
                            type="file"
                            accept="image/*"
                            className="sr-only"
                            aria-label={`Upload photo for ${prod.title}`}
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              const dataUrl = await readImageFileAsDataUrl(file);
                              if (dataUrl) {
                                setProductPhotosDraft((prev) => ({
                                  ...prev,
                                  [prod.id]: dataUrl,
                                }));
                              }
                              e.target.value = '';
                            }}
                          />
                        </label>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex shrink-0 justify-end gap-3 border-t border-[#ECCFD7] pt-4">
                <button
                  type="button"
                  onClick={() => setPhotosModalOpen(false)}
                  className="h-10 border border-[#ECCFD7] bg-[#FFF7F9] px-5 text-xs font-medium tracking-[0.12em] uppercase hover:border-[#1E1417]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-10 bg-[#1E1417] px-6 text-xs font-medium tracking-[0.14em] text-white uppercase hover:bg-[#3A272D]"
                >
                  Save All Display Photos
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Flagship Store Modal */}
      {flagshipModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Flagship Store"
          onClick={() => setFlagshipModalOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto border border-[#ECCFD7] bg-[#FCEEF2] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#ECCFD7] pb-3">
              <div>
                <h2 className="font-serif text-2xl font-normal">Edit Flagship Store</h2>
                <p className="text-xs text-[#665156]">
                  Update storefront location, hours, and direct concierge contact shown on Contact Us.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFlagshipModalOpen(false)}
                aria-label="Close flagship store modal"
                className="inline-flex h-9 w-9 items-center justify-center"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await onSaveCms({
                  ...cms,
                  flagshipStore: {
                    name: flagshipDraft.name.trim() || DEFAULT_FLAGSHIP_STORE.name,
                    address: flagshipDraft.address.trim() || DEFAULT_FLAGSHIP_STORE.address,
                    hours: flagshipDraft.hours.trim() || DEFAULT_FLAGSHIP_STORE.hours,
                    email: flagshipDraft.email.trim() || DEFAULT_FLAGSHIP_STORE.email,
                    phone: flagshipDraft.phone.trim() || DEFAULT_FLAGSHIP_STORE.phone,
                  },
                });
                setFlagshipModalOpen(false);
              }}
              className="mt-4 space-y-4"
            >
              <div>
                <label
                  htmlFor="flagship-name"
                  className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                >
                  Flagship Store Name *
                </label>
                <input
                  id="flagship-name"
                  required
                  maxLength={120}
                  value={flagshipDraft.name}
                  onChange={(e) => setFlagshipDraft({ ...flagshipDraft, name: e.target.value })}
                  placeholder="SoHo Flagship"
                  className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="flagship-address"
                  className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                >
                  Store Address *
                </label>
                <input
                  id="flagship-address"
                  required
                  maxLength={240}
                  value={flagshipDraft.address}
                  onChange={(e) => setFlagshipDraft({ ...flagshipDraft, address: e.target.value })}
                  placeholder="142 Greene Street, New York, NY 10012"
                  className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="flagship-hours"
                  className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                >
                  Store Hours *
                </label>
                <textarea
                  id="flagship-hours"
                  required
                  rows={3}
                  maxLength={240}
                  value={flagshipDraft.hours}
                  onChange={(e) => setFlagshipDraft({ ...flagshipDraft, hours: e.target.value })}
                  placeholder={'Monday – Saturday: 10:00 – 19:00\nSunday: 12:00 – 17:00'}
                  className="mt-1.5 w-full border border-[#ECCFD7] bg-[#FFF7F9] p-3 text-sm focus:border-[#1E1417] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="flagship-email"
                    className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                  >
                    Direct Concierge Email *
                  </label>
                  <input
                    id="flagship-email"
                    type="email"
                    required
                    maxLength={120}
                    value={flagshipDraft.email}
                    onChange={(e) => setFlagshipDraft({ ...flagshipDraft, email: e.target.value })}
                    placeholder="concierge@sophia-store.com"
                    className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="flagship-phone"
                    className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                  >
                    Direct Concierge Phone *
                  </label>
                  <input
                    id="flagship-phone"
                    required
                    maxLength={80}
                    value={flagshipDraft.phone}
                    onChange={(e) => setFlagshipDraft({ ...flagshipDraft, phone: e.target.value })}
                    placeholder="+1 (212) 555-0194"
                    className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#ECCFD7] pt-4">
                <button
                  type="button"
                  onClick={() => setFlagshipDraft(DEFAULT_FLAGSHIP_STORE)}
                  className="h-10 border border-[#ECCFD7] bg-[#FFF7F9] px-4 text-xs font-medium tracking-[0.1em] text-[#665156] uppercase hover:border-[#1E1417] hover:text-[#1E1417]"
                >
                  Reset Default
                </button>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setFlagshipModalOpen(false)}
                    className="h-10 border border-[#ECCFD7] bg-[#FFF7F9] px-5 text-xs font-medium tracking-[0.12em] uppercase hover:border-[#1E1417]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="h-10 bg-[#1E1417] px-6 text-xs font-medium tracking-[0.14em] text-white uppercase hover:bg-[#3A272D]"
                  >
                    Save Flagship Store
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Security Modal */}
      {securityModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Admin Security"
          onClick={() => setSecurityModalOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto border border-[#ECCFD7] bg-[#FCEEF2] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#ECCFD7] pb-3">
              <div>
                <h2 className="font-serif text-2xl font-normal">
                  {adminSecurityEnabled ? 'Admin Security Settings' : 'Set Admin Security'}
                </h2>
                <p className="text-xs text-[#665156]">
                  {adminSecurityEnabled
                    ? 'Update your admin login email and password, or remove password protection.'
                    : 'Set an admin email and password to require sign-in before entering Admin.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSecurityModalOpen(false)}
                aria-label="Close admin security modal"
                className="inline-flex h-9 w-9 items-center justify-center"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {!adminSecurityEnabled ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!onEnableAdminSecurity) return;
                  setCredError('');
                  if (!credEmail.trim()) {
                    setCredError('Please enter an admin email address.');
                    return;
                  }
                  if (credNewPw.length < 8) {
                    setCredError('Password must be at least 8 characters long.');
                    return;
                  }
                  if (credNewPw !== credConfirmPw) {
                    setCredError('Passwords do not match.');
                    return;
                  }
                  setCredSaving(true);
                  try {
                    const res = await onEnableAdminSecurity(credEmail.trim(), credNewPw);
                    if (!res.ok) {
                      setCredError(res.error || 'Could not enable admin security.');
                    } else {
                      setCredNewPw('');
                      setCredConfirmPw('');
                      setSecurityModalOpen(false);
                    }
                  } finally {
                    setCredSaving(false);
                  }
                }}
                className="mt-4 space-y-4"
              >
                <div>
                  <label
                    htmlFor="security-setup-email"
                    className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                  >
                    Admin Email *
                  </label>
                  <input
                    id="security-setup-email"
                    type="email"
                    required
                    value={credEmail}
                    onChange={(e) => setCredEmail(e.target.value)}
                    placeholder="sophiastyle@gmail.com"
                    className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="security-setup-password"
                    className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                  >
                    Admin Password *
                  </label>
                  <input
                    id="security-setup-password"
                    type="password"
                    required
                    minLength={8}
                    value={credNewPw}
                    onChange={(e) => setCredNewPw(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="security-setup-confirm"
                    className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                  >
                    Confirm Password *
                  </label>
                  <input
                    id="security-setup-confirm"
                    type="password"
                    required
                    minLength={8}
                    value={credConfirmPw}
                    onChange={(e) => setCredConfirmPw(e.target.value)}
                    placeholder="Re-enter password"
                    className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                  />
                </div>
                {credError && (
                  <p className="text-xs text-[#8C233B]" role="alert">
                    {credError}
                  </p>
                )}
                <div className="flex justify-end gap-3 border-t border-[#ECCFD7] pt-4">
                  <button
                    type="button"
                    onClick={() => setSecurityModalOpen(false)}
                    className="h-10 border border-[#ECCFD7] bg-[#FFF7F9] px-5 text-xs font-medium tracking-[0.12em] uppercase hover:border-[#1E1417]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={credSaving}
                    className="h-10 bg-[#1E1417] px-6 text-xs font-medium tracking-[0.14em] text-white uppercase hover:bg-[#3A272D] disabled:opacity-60"
                  >
                    {credSaving ? 'Saving...' : 'Save Email & Password'}
                  </button>
                </div>
              </form>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!onUpdateAdminCredentials) return;
                  setCredError('');
                  if (credNewPw && credNewPw.length < 8) {
                    setCredError('New password must be at least 8 characters long.');
                    return;
                  }
                  setCredSaving(true);
                  try {
                    const res = await onUpdateAdminCredentials({
                      currentPassword: credCurrentPw,
                      newEmail: credEmail.trim(),
                      newPassword: credNewPw,
                    });
                    if (!res.ok) {
                      setCredError(res.error || 'Could not update credentials.');
                    } else {
                      setCredCurrentPw('');
                      setCredNewPw('');
                      setSecurityModalOpen(false);
                    }
                  } finally {
                    setCredSaving(false);
                  }
                }}
                className="mt-4 space-y-4"
              >
                <div>
                  <label
                    htmlFor="security-edit-email"
                    className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                  >
                    Admin Email *
                  </label>
                  <input
                    id="security-edit-email"
                    type="email"
                    required
                    value={credEmail}
                    onChange={(e) => setCredEmail(e.target.value)}
                    className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="security-edit-current"
                    className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                  >
                    Current Password *
                  </label>
                  <input
                    id="security-edit-current"
                    type="password"
                    required
                    value={credCurrentPw}
                    onChange={(e) => setCredCurrentPw(e.target.value)}
                    className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="security-edit-new"
                    className="block text-[11px] font-medium tracking-[0.12em] text-[#665156] uppercase"
                  >
                    New Password (optional)
                  </label>
                  <input
                    id="security-edit-new"
                    type="password"
                    minLength={8}
                    value={credNewPw}
                    onChange={(e) => setCredNewPw(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="mt-1.5 h-10 w-full border border-[#ECCFD7] bg-[#FFF7F9] px-3 text-sm focus:border-[#1E1417] focus:outline-none"
                  />
                </div>
                {credError && (
                  <p className="text-xs text-[#8C233B]" role="alert">
                    {credError}
                  </p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#ECCFD7] pt-4">
                  {onResetAdminCredentials && !confirmResetCred ? (
                    <button
                      type="button"
                      onClick={() => setConfirmResetCred(true)}
                      className="h-10 border border-[#8C233B] bg-[#FFF7F9] px-4 text-xs font-medium tracking-[0.1em] text-[#8C233B] uppercase hover:bg-[#8C233B] hover:text-white"
                    >
                      Remove Password
                    </button>
                  ) : onResetAdminCredentials && confirmResetCred ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          setCredSaving(true);
                          const res = await onResetAdminCredentials();
                          setCredSaving(false);
                          setConfirmResetCred(false);
                          if (res.ok) {
                            setSecurityModalOpen(false);
                          } else {
                            setCredError(res.error || 'Could not remove admin password.');
                          }
                        }}
                        className="h-9 bg-[#8C233B] px-3 text-[11px] font-medium tracking-[0.1em] text-white uppercase hover:bg-[#6E1A2D]"
                      >
                        Confirm Remove
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmResetCred(false)}
                        className="h-9 border border-[#ECCFD7] bg-white px-3 text-[11px] font-medium tracking-[0.1em] text-[#1E1417] uppercase"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <span />
                  )}
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => setSecurityModalOpen(false)}
                      className="h-10 border border-[#ECCFD7] bg-[#FFF7F9] px-5 text-xs font-medium tracking-[0.12em] uppercase hover:border-[#1E1417]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={credSaving}
                      className="h-10 bg-[#1E1417] px-6 text-xs font-medium tracking-[0.14em] text-white uppercase hover:bg-[#3A272D] disabled:opacity-60"
                    >
                      {credSaving ? 'Saving...' : 'Update Credentials'}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
