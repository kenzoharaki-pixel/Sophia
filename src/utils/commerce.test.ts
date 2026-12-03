import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCartTotals,
  computeAdminMetrics,
  computeColorPresentation,
  computeDailyGrossRevenue,
  computeDailyRevenueBreakdown,
  computeReturnMetrics,
  filterAndSortProducts,
  filterReturnRecords,
  formatCurrency,
  formatPaymentMethodLabel,
  getProductSizeOptions,
  resolveColorHex,
  resolveFlagshipStore,
  resolveOrderPaymentStatus,
  resolveSiteDisplayPhotos,
  validateCheckoutForm,
  validateDiscountCode,
} from './commerce';
import {
  computePolygonMatte,
  pointInPolygon,
  recolorImageDataBuffer,
  resolveAssetKey,
} from './colorRecolor';
import {
  DEFAULT_DISCOUNTS,
  DEFAULT_DISPLAY_PHOTOS,
  DEFAULT_FLAGSHIP_STORE,
  DEFAULT_ORDERS,
  DEFAULT_PRODUCTS,
  DEFAULT_RETURNS,
  DEFAULT_USERS,
} from '../data/seedData';

test('formatCurrency omits trailing .00 for whole QAR amounts and preserves fils', () => {
  assert.equal(formatCurrency(480), 'QAR 480');
  assert.equal(formatCurrency(175.5), 'QAR 175.50');
});

test('filterAndSortProducts filters by category, size, color, price, and sorts ascending', () => {
  const results = filterAndSortProducts(DEFAULT_PRODUCTS, {
    category: 'Women',
    search: '',
    size: 'S',
    color: '',
    maxPrice: 300,
    sort: 'price-asc',
  });
  assert.ok(results.length >= 2);
  assert.ok(results.every((p) => p.categories.includes('Women') && p.sizes.includes('S')));
  for (let i = 1; i < results.length; i++) {
    const prev = results[i - 1].salePrice ?? results[i - 1].price;
    const curr = results[i].salePrice ?? results[i].price;
    assert.ok(prev <= curr);
  }
});

test('filterAndSortProducts filters by cap, socks, and shoes silhouettes', () => {
  for (const silhouette of ['cap', 'socks', 'shoes'] as const) {
    const matched = filterAndSortProducts(DEFAULT_PRODUCTS, {
      category: 'All',
      search: '',
      size: '',
      color: '',
      silhouette,
      maxPrice: 600,
      sort: 'featured',
    });
    assert.ok(matched.length >= 1, `Expected at least one product for silhouette ${silhouette}`);
    assert.ok(matched.every((p) => p.silhouette === silhouette));
  }
});

test('getProductSizeOptions appends F/S without duplication and supports F/S filtering', () => {
  assert.deepEqual(getProductSizeOptions(['XS', 'S', 'M']), ['XS', 'S', 'M', 'F/S']);
  assert.deepEqual(getProductSizeOptions(['S', 'F/S', 'M']), ['S', 'F/S', 'M']);
  assert.deepEqual(getProductSizeOptions(['One Size']), ['One Size', 'F/S']);

  const fsMatches = filterAndSortProducts(DEFAULT_PRODUCTS, {
    category: 'All',
    search: '',
    size: 'F/S',
    color: '',
    maxPrice: 600,
    sort: 'featured',
  });
  assert.equal(fsMatches.length, DEFAULT_PRODUCTS.length);
});

test('calculateCartTotals auto-computes delivery charge in total regardless of order subtotal', () => {
  const cart = [{ productId: 'p2', color: 'Ivory', size: 'M', qty: 1 }]; // QAR 240
  const noCode = calculateCartTotals(cart, DEFAULT_PRODUCTS, null, DEFAULT_DISCOUNTS);
  assert.equal(noCode.subtotal, 240);
  assert.equal(noCode.shipping, 18);
  assert.equal(noCode.total, 258);
  assert.equal(noCode.amountUntilFreeShipping, 0);

  const withCode = calculateCartTotals(cart, DEFAULT_PRODUCTS, 'SOPHIA15', DEFAULT_DISCOUNTS);
  assert.equal(withCode.discountAmt, 36);
  assert.equal(withCode.shipping, 18);
  assert.equal(withCode.total, 222);

  const largeCart = [{ productId: 'p1', color: 'Warm Stone', size: 'S', qty: 1 }]; // QAR 480
  const largeTotals = calculateCartTotals(
    largeCart,
    DEFAULT_PRODUCTS,
    null,
    DEFAULT_DISCOUNTS
  );
  assert.equal(largeTotals.shipping, 18);
  assert.equal(largeTotals.total, 498);

  const emptyTotals = calculateCartTotals([], DEFAULT_PRODUCTS, null, DEFAULT_DISCOUNTS);
  assert.equal(emptyTotals.shipping, 0);
  assert.equal(emptyTotals.total, 0);
});

test('calculateCartTotals respects admin custom deliveryCharge and regional location rates', () => {
  const cart = [{ productId: 'p13', color: 'Warm Stone', size: 'One Size', qty: 1 }]; // QAR 95 cap
  const customDefault = calculateCartTotals(cart, DEFAULT_PRODUCTS, null, DEFAULT_DISCOUNTS, {
    deliveryCharge: 25,
    freeDeliveryEnabled: true,
    freeDeliveryThreshold: 150,
    qatarLocationCharges: { Doha: 12, 'Al Khor': 24 },
    uaeDeliveryCharge: 32,
    uaeLocationCharges: { Dubai: 26, 'Abu Dhabi': 30 },
  });
  assert.equal(customDefault.shipping, 25);
  assert.equal(customDefault.total, 120);

  const qatarOrder = calculateCartTotals(
    cart,
    DEFAULT_PRODUCTS,
    null,
    DEFAULT_DISCOUNTS,
    {
      deliveryCharge: 25,
      freeDeliveryEnabled: false,
      freeDeliveryThreshold: 150,
      qatarLocationCharges: { Doha: 12, 'Al Khor': 24 },
      uaeDeliveryCharge: 32,
      uaeLocationCharges: { Dubai: 26, 'Abu Dhabi': 30 },
    },
    { country: 'Qatar', location: 'Al Khor' }
  );
  assert.equal(qatarOrder.shipping, 24);
  assert.equal(qatarOrder.total, 119);

  const uaeOrder = calculateCartTotals(
    cart,
    DEFAULT_PRODUCTS,
    null,
    DEFAULT_DISCOUNTS,
    {
      deliveryCharge: 25,
      freeDeliveryEnabled: false,
      freeDeliveryThreshold: 150,
      qatarLocationCharges: { Doha: 12, 'Al Khor': 24, 'Msheireb Downtown': 14 },
      uaeDeliveryCharge: 32,
      uaeLocationCharges: { Dubai: 26, 'Abu Dhabi': 30 },
      customLocationCharges: { Bahrain: 45 },
    },
    { country: 'United Arab Emirates', location: 'Dubai' }
  );
  assert.equal(uaeOrder.shipping, 26);
  assert.equal(uaeOrder.total, 121);

  const customQatarLocation = calculateCartTotals(
    cart,
    DEFAULT_PRODUCTS,
    null,
    DEFAULT_DISCOUNTS,
    {
      deliveryCharge: 25,
      freeDeliveryEnabled: false,
      freeDeliveryThreshold: 150,
      qatarLocationCharges: { Doha: 12, 'Msheireb Downtown': 14 },
      uaeDeliveryCharge: 32,
      uaeLocationCharges: { Dubai: 26 },
      customLocationCharges: { Bahrain: 45 },
    },
    { country: 'Qatar', location: 'Msheireb Downtown' }
  );
  assert.equal(customQatarLocation.shipping, 14);
  assert.equal(customQatarLocation.total, 109);

  const customCountryOrder = calculateCartTotals(
    cart,
    DEFAULT_PRODUCTS,
    null,
    DEFAULT_DISCOUNTS,
    {
      deliveryCharge: 25,
      freeDeliveryEnabled: false,
      freeDeliveryThreshold: 150,
      qatarLocationCharges: { Doha: 12 },
      uaeDeliveryCharge: 32,
      uaeLocationCharges: { Dubai: 26 },
      customLocationCharges: { Bahrain: 45 },
    },
    { country: 'Bahrain' }
  );
  assert.equal(customCountryOrder.shipping, 45);
  assert.equal(customCountryOrder.total, 140);

  const largeCart = [{ productId: 'p1', color: 'Warm Stone', size: 'S', qty: 1 }]; // QAR 480 coat
  const alwaysCharge = calculateCartTotals(largeCart, DEFAULT_PRODUCTS, null, DEFAULT_DISCOUNTS, {
    deliveryCharge: 30,
    freeDeliveryEnabled: true,
    freeDeliveryThreshold: 250,
    qatarLocationCharges: { Doha: 12 },
    uaeDeliveryCharge: 32,
    uaeLocationCharges: { Dubai: 26 },
  });
  assert.equal(alwaysCharge.shipping, 30);
  assert.equal(alwaysCharge.total, 510);
});

test('validateDiscountCode matches case-insensitively and ignores inactive codes', () => {
  const discounts = [
    ...DEFAULT_DISCOUNTS,
    { code: 'EXPIRED10', type: 'percentage' as const, value: 10, active: false },
  ];
  assert.equal(validateDiscountCode('sophia15', discounts)?.value, 15);
  assert.equal(validateDiscountCode('EXPIRED10', discounts), null);
});

test('validateCheckoutForm rejects invalid fields and validates Cash on Delivery', () => {
  const bad = validateCheckoutForm({
    name: '',
    email: 'invalid',
    phone: '123',
    street: '',
    city: '',
    zip: '',
    country: 'United States',
    paymentMethod: 'cod',
  });
  assert.ok(bad.name && bad.email && bad.phone && bad.street && bad.city && bad.zip);

  const goodCod = validateCheckoutForm({
    name: 'Elena Rostova',
    email: 'elena@example.com',
    phone: '+1 555 019 2834',
    street: '142 Greene St',
    city: 'New York',
    zip: '10012',
    country: 'United States',
    paymentMethod: 'cod',
  });
  assert.deepEqual(goodCod, {});
  assert.equal(
    formatPaymentMethodLabel({ paymentMethod: 'cod', paymentLast4: 'COD' }),
    'Cash on Delivery'
  );
  assert.equal(
    formatPaymentMethodLabel({ paymentMethod: 'card', paymentLast4: '4242' }),
    'Card ending in 4242'
  );
  assert.equal(
    resolveOrderPaymentStatus({ paymentStatus: 'Paid', paymentMethod: 'cod', status: 'Placed' }),
    'Paid'
  );
  assert.equal(
    resolveOrderPaymentStatus({ paymentStatus: 'Unpaid', paymentMethod: 'card', status: 'Delivered' }),
    'Unpaid'
  );
  assert.equal(
    resolveOrderPaymentStatus({ paymentMethod: 'cod', status: 'Placed' }),
    'Unpaid'
  );
  assert.equal(
    resolveOrderPaymentStatus({ paymentMethod: 'cod', status: 'Delivered' }),
    'Paid'
  );
  assert.equal(
    resolveOrderPaymentStatus({ paymentMethod: 'card', status: 'Shipped' }),
    'Paid'
  );
});

test('computeAdminMetrics calculates gross revenue and low stock alerts accurately', () => {
  const metrics = computeAdminMetrics(DEFAULT_PRODUCTS, DEFAULT_ORDERS, DEFAULT_USERS);
  assert.equal(metrics.grossRevenue, 480);
  assert.equal(metrics.totalOrders, 1);
  assert.equal(metrics.lowStockCount, 2); // p8 (stock 4) and p11 (stock 3)

  const sampleOrders = [
    ...DEFAULT_ORDERS,
    { ...DEFAULT_ORDERS[0], id: 'SPH-20001', date: '2026-12-01', total: 258, status: 'Placed' as const },
    { ...DEFAULT_ORDERS[0], id: 'SPH-20002', date: '2026-12-01', total: 140, status: 'Processing' as const },
    { ...DEFAULT_ORDERS[0], id: 'SPH-20003', date: '2026-12-01', total: 999, status: 'Cancelled' as const },
  ];
  const daily = computeDailyGrossRevenue(sampleOrders, '2026-12-01');
  assert.equal(daily.date, '2026-12-01');
  assert.equal(daily.grossRevenue, 398);
  assert.equal(daily.orderCount, 2);

  const breakdown = computeDailyRevenueBreakdown(sampleOrders);
  assert.equal(breakdown.length, 2);
  assert.equal(breakdown[0].date, '2026-12-01');
  assert.equal(breakdown[0].grossRevenue, 398);
  assert.equal(breakdown[1].date, '2026-11-20');
  assert.equal(breakdown[1].grossRevenue, 480);
});

test('resolveColorHex and computeColorPresentation compute color changes dynamically', () => {
  assert.equal(resolveColorHex('Bordeaux'), '#7F2B2B');
  assert.equal(resolveColorHex('Rose', { Rose: '#B83358' }), '#B83358');

  const primary = computeColorPresentation('#CBBBA6', true);
  assert.equal(primary.isShifted, false);
  assert.equal(primary.filter, 'none');

  const dark = computeColorPresentation('#1A1A18', false);
  assert.equal(dark.isShifted, true);
  assert.equal(dark.shadeBlendMode, 'multiply');

  const light = computeColorPresentation('#F2F0EB', false);
  assert.equal(light.isShifted, true);
  assert.equal(light.shadeBlendMode, 'screen');

  const chromatic = computeColorPresentation('#B83358', false);
  assert.equal(chromatic.isShifted, true);
  assert.ok(chromatic.colorLayerOpacity > 0.5);
});

test('computeReturnMetrics and filterReturnRecords summarize and search return records accurately', () => {
  const metrics = computeReturnMetrics(DEFAULT_RETURNS);
  assert.equal(metrics.totalReturns, 2);
  assert.equal(metrics.pendingReturns, 1);
  assert.equal(metrics.refundedAmount, 65);
  assert.equal(metrics.restockedCount, 1);

  const byOrder = filterReturnRecords(DEFAULT_RETURNS, 'SPH-10482', 'All');
  assert.equal(byOrder.length, 1);
  assert.equal(byOrder[0].id, 'RET-20411');

  const byStatus = filterReturnRecords(DEFAULT_RETURNS, '', 'Refunded');
  assert.equal(byStatus.length, 1);
  assert.equal(byStatus[0].id, 'RET-20398');
});

test('resolveSiteDisplayPhotos merges custom storefront display photos over defaults', () => {
  const defaults = resolveSiteDisplayPhotos(undefined);
  assert.deepEqual(defaults, DEFAULT_DISPLAY_PHOTOS);

  const custom = resolveSiteDisplayPhotos({
    displayPhotos: {
      ...DEFAULT_DISPLAY_PHOTOS,
      heroPhoto: 'https://example.com/custom-hero.jpg',
      promoPhoto: '   ',
    },
  });
  assert.equal(custom.heroPhoto, 'https://example.com/custom-hero.jpg');
  assert.equal(custom.promoPhoto, DEFAULT_DISPLAY_PHOTOS.promoPhoto);
});

test('resolveFlagshipStore merges custom flagship details over defaults', () => {
  const defaults = resolveFlagshipStore(undefined);
  assert.deepEqual(defaults, DEFAULT_FLAGSHIP_STORE);

  const custom = resolveFlagshipStore({
    flagshipStore: {
      ...DEFAULT_FLAGSHIP_STORE,
      name: 'Doha Msheireb Flagship',
      address: 'Sikkat Al Wadi, Msheireb Downtown, Doha',
      hours: '   ',
    },
  });
  assert.equal(custom.name, 'Doha Msheireb Flagship');
  assert.equal(custom.address, 'Sikkat Al Wadi, Msheireb Downtown, Doha');
  assert.equal(custom.hours, DEFAULT_FLAGSHIP_STORE.hours);
});

test('resolveColorHex resolves broad standard palette names without custom overrides', () => {
  assert.equal(resolveColorHex('Navy'), '#1E2C47');
  assert.equal(resolveColorHex('Pink'), '#E38CA3');
  assert.equal(resolveColorHex('Emerald'), '#1F6348');
});

test('recolorImageDataBuffer recolors studio garment pixels while preserving background and face skin', () => {
  const width = 40;
  const height = 40;
  const buildStudioSample = (garmentRgb: [number, number, number]) => {
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        // Studio background wall (light stone grey)
        let r = 216;
        let g = 212;
        let b = 205;
        // Face region top center
        if (y >= 2 && y <= 6 && x >= 17 && x <= 23) {
          r = 215;
          g = 165;
          b = 140;
        } else if (y >= 10 && y <= 32 && x >= 12 && x <= 28) {
          // Centered garment area
          [r, g, b] = garmentRgb;
        }
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = 255;
      }
    }
    return data;
  };

  // 1. Dark espresso dress -> Ivory
  const espressoBuf = buildStudioSample([45, 33, 25]);
  recolorImageDataBuffer(espressoBuf, width, height, '#413228', '#F2F0EB', 'dress');
  const dressIdx = (20 * width + 20) * 4;
  assert.ok(espressoBuf[dressIdx] > 180, `Expected Ivory dress R > 180, got ${espressoBuf[dressIdx]}`);
  const wallIdx = (4 * width + 4) * 4;
  assert.equal(espressoBuf[wallIdx], 216);

  // 2. Obsidian blazer -> Bordeaux
  const blazerBuf = buildStudioSample([26, 26, 24]);
  recolorImageDataBuffer(blazerBuf, width, height, '#1A1A18', '#7F2B2B', 'blazer');
  assert.ok(
    blazerBuf[dressIdx] > blazerBuf[dressIdx + 1] + 25,
    `Expected red-shifted Bordeaux blazer, got [${blazerBuf[dressIdx]}, ${blazerBuf[dressIdx + 1]}, ${blazerBuf[dressIdx + 2]}]`
  );
  // Face skin untouched
  const faceIdx = (4 * width + 20) * 4;
  assert.equal(blazerBuf[faceIdx], 215);
  assert.equal(blazerBuf[faceIdx + 1], 165);

  // 3. Warm Stone coat -> Obsidian (against neutral stone walls & bright sunlit camel sleeve)
  const coatBuf = buildStudioSample([172, 138, 104]);
  recolorImageDataBuffer(coatBuf, width, height, '#CBBBA6', '#1A1A18', 'coat');
  assert.ok(coatBuf[dressIdx] < 60, `Expected dark Obsidian coat R < 60, got ${coatBuf[dressIdx]}`);
  assert.equal(coatBuf[wallIdx], 216);

  // 4. Ivory Silk Shirt -> Obsidian against grey center stone pillar (195,189,178) & bright far-left window (232,228,219)
  const shirtBuf = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      let r = x < 8 ? 232 : 195;
      let g = x < 8 ? 228 : 189;
      let b = x < 8 ? 219 : 178;
      // Shirt occupies [0.40..0.58, 0.24..0.44]
      if (x >= 16 && x <= 23 && y >= 10 && y <= 17) {
        r = 235;
        g = 232;
        b = 227;
      }
      shirtBuf[idx] = r;
      shirtBuf[idx + 1] = g;
      shirtBuf[idx + 2] = b;
      shirtBuf[idx + 3] = 255;
    }
  }
  recolorImageDataBuffer(shirtBuf, width, height, '#F2F0EB', '#1A1A18', 'shirt');
  const shirtPixel = (13 * width + 20) * 4;
  const pillarPixel = (10 * width + 29) * 4;
  assert.ok(shirtBuf[shirtPixel] < 75, `Expected dark Obsidian silk shirt R < 75, got ${shirtBuf[shirtPixel]}`);
  assert.equal(shirtBuf[pillarPixel], 195, 'Expected stone studio pillar behind shirt to remain untouched');

  // 5. Warm Stone Cap -> Espresso even with dark wood doorframe [108,83,62] in top-left corner
  const capBuf = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      let r = 186;
      let g = 170;
      let b = 156;
      if (x <= 5 && y <= 7) {
        r = 108;
        g = 83;
        b = 62;
      } else if (y >= 24) {
        r = 212;
        g = 194;
        b = 176;
      } else if (x >= 12 && x <= 28 && y >= 13 && y <= 20) {
        r = 152;
        g = 128;
        b = 105;
      }
      capBuf[idx] = r;
      capBuf[idx + 1] = g;
      capBuf[idx + 2] = b;
      capBuf[idx + 3] = 255;
    }
  }
  recolorImageDataBuffer(capBuf, width, height, '#CBBBA6', '#413228', 'cap');
  const capCenter = (16 * width + 20) * 4;
  assert.ok(capBuf[capCenter] < 105, `Expected darkened Espresso cap R < 105, got ${capBuf[capCenter]}`);
  const doorFrameIdx = (2 * width + 2) * 4;
  assert.equal(capBuf[doorFrameIdx], 108, 'Expected top-left doorframe to stay untouched');

  // 6. Sunlit espresso dress sleeve highlight [118,92,72] -> Ivory
  const sunlitDressBuf = buildStudioSample([118, 92, 72]);
  recolorImageDataBuffer(sunlitDressBuf, width, height, '#413228', '#F2F0EB', 'dress');
  assert.ok(
    sunlitDressBuf[dressIdx] > 180,
    `Expected sunlit espresso sleeve to recolor to bright Ivory (> 180), got ${sunlitDressBuf[dressIdx]}`
  );
});

test('polygon matte helpers and studio asset profiles recolor cap brim, diagonal socks, uneven silk folds, and tote bevel cleanly', () => {
  const square = [
    [0.2, 0.2],
    [0.8, 0.2],
    [0.8, 0.8],
    [0.2, 0.8],
  ] as const;
  assert.equal(pointInPolygon(0.5, 0.5, square), true);
  assert.equal(pointInPolygon(0.1, 0.5, square), false);
  assert.equal(computePolygonMatte(0.5, 0.5, square, 0.01), 1);
  assert.equal(computePolygonMatte(0.05, 0.05, square, 0.01), 0);

  assert.equal(resolveAssetKey('/assets/product_cashmere_cap_1795722823928-Abc12.jpg'), 'cashmere_cap');
  assert.equal(resolveAssetKey('https://cdn.example.com/custom-coat.jpg'), null);

  const w = 100;
  const h = 100;

  // 1. Cap profile: both dome (0.43,0.40) and sunlit brim (0.68,0.59) recolor to Espresso while wall (0.50,0.18) stays intact
  const capData = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    capData[i * 4] = 191;
    capData[i * 4 + 1] = 169;
    capData[i * 4 + 2] = 152;
    capData[i * 4 + 3] = 255;
  }
  recolorImageDataBuffer(
    capData,
    w,
    h,
    '#CBBBA6',
    '#413228',
    'cap',
    '/src/assets/images/product_cashmere_cap_1795722823928.jpg'
  );
  const domeIdx = (40 * w + 43) * 4;
  const brimIdx = (59 * w + 68) * 4;
  const wallAboveCapIdx = (18 * w + 50) * 4;
  assert.ok(capData[domeIdx] < 105, `Expected cap dome Espresso R < 105, got ${capData[domeIdx]}`);
  assert.ok(capData[brimIdx] < 105, `Expected cap brim Espresso R < 105, got ${capData[brimIdx]}`);
  assert.equal(capData[wallAboveCapIdx], 191, 'Expected bokeh wall above cap to remain untouched');

  // 2. Socks profile: diagonal top sock toe (0.25,0.55) & cuff (0.72,0.45) turn Obsidian, bottom espresso sock (0.45,0.68) untouched
  const sockData = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const isBottomSock = y >= 64;
      sockData[idx] = isBottomSock ? 58 : 225;
      sockData[idx + 1] = isBottomSock ? 44 : 218;
      sockData[idx + 2] = isBottomSock ? 36 : 206;
      sockData[idx + 3] = 255;
    }
  }
  recolorImageDataBuffer(
    sockData,
    w,
    h,
    '#F2F0EB',
    '#1A1A18',
    'socks',
    '/src/assets/images/product_merino_socks_1795722824257.jpg'
  );
  const toeIdx = (55 * w + 25) * 4;
  const cuffIdx = (45 * w + 72) * 4;
  const bottomSockIdx = (68 * w + 45) * 4;
  assert.ok(sockData[toeIdx] < 65, `Expected sock toe Obsidian R < 65, got ${sockData[toeIdx]}`);
  assert.ok(sockData[cuffIdx] < 65, `Expected sock cuff Obsidian R < 65, got ${sockData[cuffIdx]}`);
  assert.equal(sockData[bottomSockIdx], 58, 'Expected bottom espresso sock to remain untouched');

  // 3. Silk Shirt profile: shadowed silk fold (L=0.73) on chest (0.48,0.34) recolors cleanly without cow spots
  const silkData = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    silkData[i * 4] = 192;
    silkData[i * 4 + 1] = 186;
    silkData[i * 4 + 2] = 178;
    silkData[i * 4 + 3] = 255;
  }
  recolorImageDataBuffer(
    silkData,
    w,
    h,
    '#F2F0EB',
    '#1A1A18',
    'shirt',
    '/src/assets/images/product_silk_shirt_1795717717287.jpg'
  );
  const shadowChestIdx = (34 * w + 48) * 4;
  const cuffBottomIdx = (50 * w + 42) * 4;
  const trousersBelowIdx = (70 * w + 50) * 4;
  assert.ok(silkData[shadowChestIdx] < 65, `Expected shadowed chest silk Obsidian R < 65, got ${silkData[shadowChestIdx]}`);
  assert.ok(silkData[cuffBottomIdx] < 65, `Expected silk sleeve cuff Obsidian R < 65, got ${silkData[cuffBottomIdx]}`);
  assert.equal(silkData[trousersBelowIdx], 192, 'Expected trousers region below blouse to remain untouched');

  // 4. Leather Tote profile: sunlit beveled edge (L=0.58) recolors to Bordeaux while gold hardware (0.48,0.44) stays warm gold
  const toteData = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (x >= 46 && x <= 49 && y >= 43 && y <= 45) {
        // Gold ring
        toteData[idx] = 205;
        toteData[idx + 1] = 172;
        toteData[idx + 2] = 110;
      } else {
        // Sunlit beveled leather highlight
        toteData[idx] = 152;
        toteData[idx + 1] = 144;
        toteData[idx + 2] = 135;
      }
      toteData[idx + 3] = 255;
    }
  }
  recolorImageDataBuffer(
    toteData,
    w,
    h,
    '#413228',
    '#7F2B2B',
    'tote',
    '/src/assets/images/product_leather_tote_1795717718954.jpg'
  );
  const bevelIdx = (60 * w + 28) * 4;
  const goldRingIdx = (44 * w + 48) * 4;
  assert.ok(
    toteData[bevelIdx] > toteData[bevelIdx + 1] + 25,
    `Expected sunlit leather bevel Bordeaux red shift, got [${toteData[bevelIdx]}, ${toteData[bevelIdx + 1]}, ${toteData[bevelIdx + 2]}]`
  );
  assert.equal(toteData[goldRingIdx], 205, 'Expected brass handle D-ring to remain untouched');
});
