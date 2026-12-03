import type { GarmentSilhouette } from '../types/store';

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface HslColor {
  h: number; // 0..360
  s: number; // 0..1
  l: number; // 0..1
}

export type Point2D = readonly [number, number];

export type StudioAssetKey =
  | 'wool_coat'
  | 'silk_shirt'
  | 'cashmere_dress'
  | 'mens_blazer'
  | 'mens_overshirt'
  | 'leather_tote'
  | 'cashmere_cap'
  | 'merino_socks'
  | 'calfskin_shoes'
  | 'hero_sophia_campaign';

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x >= edge1 ? 1 : 0;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function parseHexRgb(hex: string): RgbColor {
  let clean = (hex || '#1A1A18').replace('#', '').trim();
  if (clean.length === 3) {
    clean = clean
      .split('')
      .map((c) => c + c)
      .join('');
  }
  const num = parseInt(clean, 16);
  if (!Number.isFinite(num) || clean.length !== 6) {
    return { r: 26, g: 26, b: 24 };
  }
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHsl(r: number, g: number, b: number): HslColor {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) {
    return { h: 0, s: 0, l };
  }
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  switch (max) {
    case rn:
      h = (gn - bn) / d + (gn < bn ? 6 : 0);
      break;
    case gn:
      h = (bn - rn) / d + 2;
      break;
    default:
      h = (rn - gn) / d + 4;
      break;
  }
  h *= 60;
  return { h, s, l };
}

export function hslToRgb(h: number, s: number, l: number): RgbColor {
  const hn = (((h % 360) + 360) % 360) / 360;
  const sn = clamp(s, 0, 1);
  const ln = clamp(l, 0, 1);

  if (sn === 0) {
    const v = Math.round(ln * 255);
    return { r: v, g: v, b: v };
  }

  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };

  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;
  return {
    r: Math.round(hue2rgb(p, q, hn + 1 / 3) * 255),
    g: Math.round(hue2rgb(p, q, hn) * 255),
    b: Math.round(hue2rgb(p, q, hn - 1 / 3) * 255),
  };
}

export function perceivedLuminance(r: number, g: number, b: number): number {
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

export function rgbDistanceNorm(a: RgbColor, b: RgbColor): number {
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt(dr * dr + dg * dg + db * db) / 441.67295593;
}

export function chromaticityDiff(a: RgbColor, b: RgbColor): number {
  const sumA = a.r + a.g + a.b + 12;
  const sumB = b.r + b.g + b.b + 12;
  const dr = a.r / sumA - b.r / sumB;
  const dg = a.g / sumA - b.g / sumB;
  const db = a.b / sumA - b.b / sumB;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

export function hueDistanceDeg(h1: number, h2: number): number {
  const diff = Math.abs(h1 - h2) % 360;
  return diff > 180 ? 360 - diff : diff;
}

export function pointInPolygon(nx: number, ny: number, poly: readonly Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const intersect =
      yi > ny !== yj > ny && nx < ((xj - xi) * (ny - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distanceToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const apx = px - ax;
  const apy = py - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq <= 1e-12) {
    return Math.hypot(apx, apy);
  }
  const t = clamp((apx * abx + apy * aby) / lenSq, 0, 1);
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  return Math.hypot(px - cx, py - cy);
}

export function computePolygonMatte(
  nx: number,
  ny: number,
  poly: readonly Point2D[],
  feather = 0.01
): number {
  const inside = pointInPolygon(nx, ny, poly);
  let minDist = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const d = distanceToSegment(nx, ny, poly[j][0], poly[j][1], poly[i][0], poly[i][1]);
    if (d < minDist) minDist = d;
  }
  if (!inside) {
    return minDist >= feather ? 0 : smoothstep(feather, 0, minDist) * 0.5;
  }
  if (feather <= 0) return 1;
  return minDist >= feather ? 1 : 0.5 + 0.5 * smoothstep(0, feather, minDist);
}

export function resolveAssetKey(imageSrc?: string): StudioAssetKey | null {
  if (!imageSrc) return null;
  const lower = imageSrc.toLowerCase();
  if (lower.includes('wool_coat')) return 'wool_coat';
  if (lower.includes('silk_shirt')) return 'silk_shirt';
  if (lower.includes('cashmere_dress')) return 'cashmere_dress';
  if (lower.includes('mens_blazer')) return 'mens_blazer';
  if (lower.includes('mens_overshirt')) return 'mens_overshirt';
  if (lower.includes('leather_tote')) return 'leather_tote';
  if (lower.includes('cashmere_cap')) return 'cashmere_cap';
  if (lower.includes('merino_socks')) return 'merino_socks';
  if (lower.includes('calfskin_shoes')) return 'calfskin_shoes';
  if (lower.includes('hero_sophia_campaign')) return 'hero_sophia_campaign';
  return null;
}

// Verified normalized garment contours matching our bundled studio editorial photography
const ASSET_POLYGONS = {
  cashmereCap: [
    [0.43, 0.328],
    [0.518, 0.34],
    [0.58, 0.358],
    [0.625, 0.378],
    [0.662, 0.405],
    [0.688, 0.445],
    [0.698, 0.486],
    [0.71, 0.526],
    [0.778, 0.556],
    [0.836, 0.588],
    [0.84, 0.608],
    [0.785, 0.622],
    [0.655, 0.638],
    [0.542, 0.646],
    [0.456, 0.634],
    [0.392, 0.6],
    [0.36, 0.576],
    [0.295, 0.582],
    [0.225, 0.575],
    [0.214, 0.525],
    [0.228, 0.442],
    [0.272, 0.386],
    [0.34, 0.348],
    [0.41, 0.33],
  ] as const satisfies readonly Point2D[],

  merinoTopSock: [
    [0.212, 0.542],
    [0.244, 0.504],
    [0.344, 0.47],
    [0.472, 0.43],
    [0.588, 0.374],
    [0.684, 0.39],
    [0.79, 0.405],
    [0.802, 0.436],
    [0.793, 0.502],
    [0.764, 0.546],
    [0.678, 0.605],
    [0.608, 0.63],
    [0.445, 0.619],
    [0.254, 0.599],
    [0.214, 0.576],
  ] as const satisfies readonly Point2D[],

  silkShirtTop: [
    [0.432, 0.212],
    [0.464, 0.204],
    [0.486, 0.236],
    [0.532, 0.242],
    [0.556, 0.22],
    [0.584, 0.248],
    [0.606, 0.29],
    [0.608, 0.33],
    [0.616, 0.37],
    [0.626, 0.41],
    [0.628, 0.45],
    [0.638, 0.49],
    [0.638, 0.522],
    [0.6, 0.524],
    [0.588, 0.432],
    [0.525, 0.434],
    [0.434, 0.432],
    [0.428, 0.436],
    [0.448, 0.54],
    [0.394, 0.546],
    [0.376, 0.51],
    [0.366, 0.45],
    [0.364, 0.37],
    [0.363, 0.288],
    [0.38, 0.246],
    [0.412, 0.222],
  ] as const satisfies readonly Point2D[],

  silkShirtTrousers: [
    [0.432, 0.414],
    [0.592, 0.425],
    [0.616, 0.525],
    [0.635, 0.65],
    [0.646, 0.785],
    [0.632, 0.908],
    [0.556, 0.922],
    [0.528, 0.92],
    [0.522, 0.935],
    [0.435, 0.935],
    [0.404, 0.72],
    [0.402, 0.555],
  ] as const satisfies readonly Point2D[],

  woolCoat: [
    [0.486, 0.178],
    [0.548, 0.186],
    [0.608, 0.184],
    [0.662, 0.206],
    [0.684, 0.268],
    [0.678, 0.41],
    [0.656, 0.53],
    [0.682, 0.748],
    [0.592, 0.77],
    [0.456, 0.77],
    [0.366, 0.752],
    [0.366, 0.54],
    [0.354, 0.508],
    [0.38, 0.365],
    [0.41, 0.232],
  ] as const satisfies readonly Point2D[],

  cashmereDress: [
    [0.458, 0.228],
    [0.544, 0.226],
    [0.588, 0.236],
    [0.632, 0.254],
    [0.652, 0.33],
    [0.652, 0.516],
    [0.612, 0.518],
    [0.606, 0.618],
    [0.594, 0.798],
    [0.398, 0.798],
    [0.392, 0.608],
    [0.39, 0.518],
    [0.352, 0.515],
    [0.362, 0.33],
    [0.382, 0.252],
    [0.416, 0.236],
  ] as const satisfies readonly Point2D[],

  mensBlazerJacket: [
    [0.448, 0.19],
    [0.552, 0.19],
    [0.654, 0.236],
    [0.684, 0.345],
    [0.686, 0.522],
    [0.635, 0.52],
    [0.612, 0.556],
    [0.548, 0.554],
    [0.522, 0.488],
    [0.472, 0.488],
    [0.448, 0.556],
    [0.388, 0.556],
    [0.372, 0.522],
    [0.324, 0.525],
    [0.326, 0.34],
    [0.356, 0.24],
  ] as const satisfies readonly Point2D[],

  mensBlazerKnit: [
    [0.458, 0.21],
    [0.546, 0.204],
    [0.556, 0.268],
    [0.528, 0.492],
    [0.468, 0.492],
    [0.456, 0.285],
  ] as const satisfies readonly Point2D[],

  mensOvershirtTop: [
    [0.464, 0.184],
    [0.578, 0.184],
    [0.672, 0.236],
    [0.715, 0.375],
    [0.684, 0.49],
    [0.62, 0.492],
    [0.54, 0.516],
    [0.482, 0.518],
    [0.402, 0.518],
    [0.368, 0.506],
    [0.326, 0.498],
    [0.344, 0.36],
    [0.364, 0.245],
  ] as const satisfies readonly Point2D[],

  mensOvershirtChinos: [
    [0.388, 0.492],
    [0.622, 0.488],
    [0.638, 0.655],
    [0.64, 0.892],
    [0.562, 0.894],
    [0.558, 0.72],
    [0.515, 0.585],
    [0.498, 0.69],
    [0.494, 0.885],
    [0.422, 0.885],
    [0.415, 0.69],
    [0.39, 0.555],
  ] as const satisfies readonly Point2D[],

  leatherTote: [
    [0.282, 0.418],
    [0.74, 0.405],
    [0.795, 0.708],
    [0.772, 0.726],
    [0.402, 0.788],
    [0.352, 0.782],
    [0.242, 0.758],
    [0.23, 0.742],
  ] as const satisfies readonly Point2D[],

  calfskinLoafers: [
    [0.145, 0.46],
    [0.175, 0.412],
    [0.235, 0.412],
    [0.328, 0.462],
    [0.33, 0.415],
    [0.35, 0.384],
    [0.415, 0.386],
    [0.525, 0.436],
    [0.57, 0.412],
    [0.61, 0.415],
    [0.715, 0.485],
    [0.875, 0.562],
    [0.922, 0.608],
    [0.922, 0.626],
    [0.855, 0.636],
    [0.745, 0.638],
    [0.758, 0.668],
    [0.735, 0.685],
    [0.62, 0.69],
    [0.42, 0.665],
    [0.255, 0.628],
    [0.195, 0.618],
    [0.155, 0.595],
    [0.142, 0.545],
  ] as const satisfies readonly Point2D[],

  heroWrapCoat: [
    [0.465, 0.285],
    [0.555, 0.288],
    [0.612, 0.365],
    [0.664, 0.535],
    [0.642, 0.632],
    [0.615, 0.702],
    [0.592, 0.704],
    [0.58, 0.922],
    [0.415, 0.922],
    [0.398, 0.902],
    [0.372, 0.682],
    [0.382, 0.485],
    [0.4, 0.345],
  ] as const satisfies readonly Point2D[],
};

export function isLikelySkinPixel(
  r: number,
  g: number,
  b: number,
  nx: number,
  ny: number,
  silhouette: GarmentSilhouette,
  srcIsSkinToned: boolean
): boolean {
  const hasModelHead = !['tote', 'cap', 'socks', 'shoes'].includes(silhouette);
  if (hasModelHead && ny < 0.19 && nx > 0.34 && nx < 0.66) {
    return true;
  }
  if (srcIsSkinToned) {
    return false;
  }
  if (r > 95 && g > 48 && b > 28 && r > g && g > b && r - b > 22) {
    const rg = r - g;
    const gb = g - b;
    const { s } = rgbToHsl(r, g, b);
    const inHandZone = hasModelHead && ny > 0.44 && ny < 0.66 && (nx < 0.41 || nx > 0.59);
    if (inHandZone && rg > gb * 1.4 && s >= 0.14 && s <= 0.68) {
      return true;
    }
    if (rg > gb * 1.85 && s >= 0.16 && s <= 0.65) {
      return true;
    }
  }
  return false;
}

export interface BackgroundPalette {
  topBg: RgbColor;
  bottomBg: RgbColor;
  borderSwatches: RgbColor[];
  wallSwatches: RgbColor[];
  topLum: number;
  bottomLum: number;
  wallSat: number;
  wallWarmth: number;
  shirtPillarLum: number;
}

function sampleRegionMean(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  x0Frac: number,
  x1Frac: number,
  y0Frac: number,
  y1Frac: number
): RgbColor | null {
  const x0 = Math.max(0, Math.floor(width * x0Frac));
  const x1 = Math.min(width, Math.ceil(width * x1Frac));
  const y0 = Math.max(0, Math.floor(height * y0Frac));
  const y1 = Math.min(height, Math.ceil(height * y1Frac));
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let count = 0;
  const stepX = Math.max(1, Math.floor((x1 - x0) / 8));
  const stepY = Math.max(1, Math.floor((y1 - y0) / 8));
  for (let y = y0; y < y1; y += stepY) {
    for (let x = x0; x < x1; x += stepX) {
      const idx = (y * width + x) * 4;
      if (data[idx + 3] < 20) continue;
      rSum += data[idx];
      gSum += data[idx + 1];
      bSum += data[idx + 2];
      count++;
    }
  }
  if (count === 0) return null;
  return {
    r: Math.round(rSum / count),
    g: Math.round(gSum / count),
    b: Math.round(bSum / count),
  };
}

export function estimateStudioBackground(
  data: Uint8ClampedArray,
  width: number,
  height: number
): BackgroundPalette {
  const zones: Array<[number, number, number, number]> = [
    [0.02, 0.14, 0.03, 0.18],
    [0.86, 0.98, 0.03, 0.18],
    [0.02, 0.1, 0.28, 0.55],
    [0.9, 0.98, 0.28, 0.55],
    [0.02, 0.12, 0.58, 0.78],
    [0.88, 0.98, 0.58, 0.78],
    [0.02, 0.16, 0.84, 0.98],
    [0.84, 0.98, 0.84, 0.98],
    [0.2, 0.34, 0.04, 0.16],
    [0.66, 0.8, 0.04, 0.16],
  ];

  const zoneColors = zones.map(([x0, x1, y0, y1]) =>
    sampleRegionMean(data, width, height, x0, x1, y0, y1)
  );
  const borderSwatches = zoneColors.slice(0, 8).filter((c): c is RgbColor => c !== null);

  const fallback = { r: 218, g: 214, b: 208 };
  const upperCandidates = [
    zoneColors[8],
    zoneColors[9],
    zoneColors[0],
    zoneColors[1],
    zoneColors[2],
    zoneColors[3],
  ].filter((c): c is RgbColor => c !== null);

  const cleanWalls = upperCandidates.filter((c) => {
    const lum = perceivedLuminance(c.r, c.g, c.b);
    const { s } = rgbToHsl(c.r, c.g, c.b);
    return lum >= 0.5 && s <= 0.24;
  });
  const wallSwatches =
    cleanWalls.length > 0
      ? cleanWalls
      : upperCandidates.length > 0
        ? [
            upperCandidates.reduce((best, c) =>
              perceivedLuminance(c.r, c.g, c.b) > perceivedLuminance(best.r, best.g, best.b)
                ? c
                : best
            ),
          ]
        : [fallback];

  const botSwatches = [zoneColors[6], zoneColors[7]].filter((c): c is RgbColor => c !== null);

  const avg = (list: RgbColor[]): RgbColor => {
    if (list.length === 0) return fallback;
    const sum = list.reduce(
      (acc, c) => ({ r: acc.r + c.r, g: acc.g + c.g, b: acc.b + c.b }),
      { r: 0, g: 0, b: 0 }
    );
    return {
      r: Math.round(sum.r / list.length),
      g: Math.round(sum.g / list.length),
      b: Math.round(sum.b / list.length),
    };
  };

  const topBg = avg(wallSwatches);
  const bottomBg = avg(botSwatches.length > 0 ? botSwatches : [topBg]);

  let wallSatSum = 0;
  let wallWarmthSum = 0;
  for (const w of wallSwatches) {
    wallSatSum += rgbToHsl(w.r, w.g, w.b).s;
    wallWarmthSum += w.r - w.b;
  }
  const wallSat = wallSatSum / wallSwatches.length;
  const wallWarmth = wallWarmthSum / wallSwatches.length;

  const pillarL = sampleRegionMean(data, width, height, 0.27, 0.34, 0.21, 0.34);
  const pillarR = sampleRegionMean(data, width, height, 0.66, 0.78, 0.22, 0.42);
  const pillarLums = [pillarL, pillarR]
    .filter((c): c is RgbColor => c !== null)
    .map((c) => perceivedLuminance(c.r, c.g, c.b));
  const shirtPillarLum =
    pillarLums.length > 0
      ? Math.min(...pillarLums)
      : perceivedLuminance(topBg.r, topBg.g, topBg.b);

  return {
    topBg,
    bottomBg,
    borderSwatches: borderSwatches.length > 0 ? borderSwatches : [topBg],
    wallSwatches,
    topLum: perceivedLuminance(topBg.r, topBg.g, topBg.b),
    bottomLum: perceivedLuminance(bottomBg.r, bottomBg.g, bottomBg.b),
    wallSat,
    wallWarmth,
    shirtPillarLum,
  };
}

function minDistanceToSwatches(
  px: RgbColor,
  swatches: RgbColor[]
): {
  rgbDist: number;
  chromaDist: number;
} {
  let minRgb = 1;
  let minChroma = 1;
  for (const b of swatches) {
    const rd = rgbDistanceNorm(px, b);
    const cd = chromaticityDiff(px, b);
    if (rd < minRgb) minRgb = rd;
    if (cd < minChroma) minChroma = cd;
  }
  return { rgbDist: minRgb, chromaDist: minChroma };
}

function computeAssetProfileWeight(
  assetKey: StudioAssetKey,
  silhouette: GarmentSilhouette,
  px: RgbColor,
  nx: number,
  ny: number,
  bg: BackgroundPalette
): number {
  const pxLum = perceivedLuminance(px.r, px.g, px.b);
  const pxHsl = rgbToHsl(px.r, px.g, px.b);
  const { rgbDist: minWallRgbDist } = minDistanceToSwatches(px, bg.wallSwatches);

  switch (assetKey) {
    case 'cashmere_cap': {
      const matte = computePolygonMatte(nx, ny, ASSET_POLYGONS.cashmereCap, 0.0035);
      if (matte <= 0.01) return 0;
      if (nx < 0.365 && ny > 0.568 && pxLum < 0.25) return 0;
      return matte;
    }

    case 'merino_socks': {
      const matte = computePolygonMatte(nx, ny, ASSET_POLYGONS.merinoTopSock, 0.0035);
      if (matte <= 0.01) return 0;
      // Upper folded interior ribs (ny < 0.57) can shadow to ~0.28 while keeping bottom espresso stack protected below
      const lowThresh = ny < 0.56 ? 0.25 : 0.33;
      const highThresh = ny < 0.56 ? 0.34 : 0.42;
      const sockSep = smoothstep(lowThresh, highThresh, pxLum);
      return clamp(matte * sockSep, 0, 1);
    }

    case 'silk_shirt': {
      if (silhouette === 'trousers') {
        const matte = computePolygonMatte(nx, ny, ASSET_POLYGONS.silkShirtTrousers, 0.004);
        if (matte <= 0.01) return 0;
        if (pxLum > 0.56) return 0;
        if (ny < 0.62 && (nx < 0.46 || nx > 0.598) && px.r > px.g * 1.12 && px.r - px.b > 28) {
          return 0;
        }
        if (ny > 0.9 && px.r > px.b * 1.24 && pxLum < 0.24) return 0;
        return matte;
      }

      const matte = computePolygonMatte(nx, ny, ASSET_POLYGONS.silkShirtTop, 0.0025);
      if (matte <= 0.01) return 0;
      // Protect V-neck throat skin & fingers spatially so sunlit collar lapels & left sleeve folds paint 100%
      if (ny < 0.275 && nx > 0.482 && nx < 0.538 && px.r - px.b > 28 && px.r - px.g > 13 && pxLum < 0.84) {
        return 0;
      }
      if (ny > 0.515 && nx < 0.455 && px.r - px.b > 26 && px.r - px.g > 12) return 0;
      if (ny > 0.51 && nx > 0.595 && px.r - px.b > 26 && px.r - px.g > 12) return 0;
      // Protect hair behind collars & dark chest lock
      if (ny < 0.248 && nx < 0.445 && pxLum < 0.62) return 0;
      if (ny < 0.27 && nx > 0.528 && pxLum < 0.54) return 0;
      if (ny < 0.395 && nx > 0.422 && nx < 0.452 && pxLum < 0.46) return 0;
      const trouserSep = smoothstep(0.38, 0.52, pxLum);
      return clamp(matte * trouserSep, 0, 1);
    }

    case 'wool_coat': {
      const matte = computePolygonMatte(nx, ny, ASSET_POLYGONS.woolCoat, 0.004);
      if (matte <= 0.01) return 0;
      // Protect bare throat & shaded neck skin completely without any speckle
      if (ny < 0.224 && nx > 0.486 && nx < 0.546) return 0;
      // Protect outer hands ONLY below cuff line (ny > 0.525) where skin shows pink hue
      if (ny > 0.525 && ny < 0.595 && (nx < 0.392 || nx > 0.562)) {
        if (px.r - px.g > (px.g - px.b) * 1.32 && px.r - px.b > 26 && pxLum > 0.46) return 0;
      }
      // Exclude neutral black trousers/boots (low warmth r-b) while preserving deep camel coat seams & creases
      if (pxLum < 0.16 && px.r - px.b < 22) return 0;
      if (ny > 0.742 && px.r - px.b < 24) return 0;
      const warmthSep = smoothstep(18, 30, px.r - px.b);
      const wallSep = smoothstep(0.025, 0.065, minWallRgbDist);
      return clamp(matte * Math.max(warmthSep, wallSep * 0.85), 0, 1);
    }

    case 'cashmere_dress': {
      const matte = computePolygonMatte(nx, ny, ASSET_POLYGONS.cashmereDress, 0.004);
      if (matte <= 0.01) return 0;
      // Protect only true bright throat skin above mock neckline (never dark espresso shoulder ribs)
      if (ny < 0.238 && pxLum > 0.32 && px.r - px.b > 34) return 0;
      // Smooth dark-to-wall knit cutoff eliminates dark brown anti-aliased edge hairline on Ivory conversion
      const darkKnitGate = 1 - smoothstep(0.6, 0.74, pxLum);
      return clamp(matte * darkKnitGate, 0, 1);
    }

    case 'mens_blazer': {
      if (silhouette === 'knit') {
        const matte = computePolygonMatte(nx, ny, ASSET_POLYGONS.mensBlazerKnit, 0.004);
        if (matte <= 0.01) return 0;
        const knitGate = smoothstep(0.16, 0.21, pxLum) * (1 - smoothstep(0.42, 0.52, pxLum));
        return clamp(matte * knitGate, 0, 1);
      }

      const matte = computePolygonMatte(nx, ny, ASSET_POLYGONS.mensBlazerJacket, 0.004);
      if (matte <= 0.01) return 0;
      if (pointInPolygon(nx, ny, ASSET_POLYGONS.mensBlazerKnit) && pxLum > 0.19) return 0;
      if (ny > 0.5 && nx > 0.615 && pxLum > 0.28) return 0;
      const darkWoolGate = 1 - smoothstep(0.24, 0.36, pxLum);
      return clamp(matte * darkWoolGate, 0, 1);
    }

    case 'mens_overshirt': {
      if (silhouette === 'trousers') {
        const matte = computePolygonMatte(nx, ny, ASSET_POLYGONS.mensOvershirtChinos, 0.004);
        if (matte <= 0.01) return 0;
        const chinoGate = smoothstep(0.56, 0.66, pxLum);
        return clamp(matte * chinoGate, 0, 1);
      }

      const matte = computePolygonMatte(nx, ny, ASSET_POLYGONS.mensOvershirtTop, 0.004);
      if (matte <= 0.01) return 0;
      if (nx > 0.455 && nx < 0.535 && ny > 0.21 && ny < 0.515 && pxLum > 0.63 && pxHsl.s < 0.14) {
        return 0;
      }
      if (ny < 0.23 && nx > 0.46 && nx < 0.555 && px.r > px.g * 1.08 && px.r - px.b > 22) return 0;
      const wallSep = smoothstep(0.035, 0.1, minWallRgbDist);
      const oliveGate = 1 - smoothstep(0.58, 0.72, pxLum);
      return clamp(matte * wallSep * oliveGate, 0, 1);
    }

    case 'leather_tote': {
      const matte = computePolygonMatte(nx, ny, ASSET_POLYGONS.leatherTote, 0.0035);
      if (matte <= 0.01) return 0;
      if (ny < 0.475 && nx > 0.45 && nx < 0.69 && px.r > px.g * 1.12 && pxLum > 0.42) {
        return 0;
      }
      const leatherGate = 1 - smoothstep(0.62, 0.74, pxLum);
      return clamp(matte * leatherGate, 0, 1);
    }

    case 'calfskin_shoes': {
      const matte = computePolygonMatte(nx, ny, ASSET_POLYGONS.calfskinLoafers, 0.0035);
      if (matte <= 0.01) return 0;
      if (ny < 0.515 && px.r > px.b * 1.48 && pxLum > 0.28) return 0;
      const leatherGate = 1 - smoothstep(0.55, 0.68, pxLum);
      return clamp(matte * leatherGate, 0, 1);
    }

    case 'hero_sophia_campaign': {
      const matte = computePolygonMatte(nx, ny, ASSET_POLYGONS.heroWrapCoat, 0.004);
      if (matte <= 0.01) return 0;
      if (nx > 0.47 && nx < 0.555 && ny > 0.285 && ny < 0.44 && pxLum > 0.68 && pxHsl.s < 0.16) {
        return 0;
      }
      if (nx < 0.412 && ny > 0.735 && ny < 0.855 && px.r - px.g > 15 && px.r - px.b > 28) {
        return 0;
      }
      const fabricGate = smoothstep(0.04, 0.11, minWallRgbDist);
      return clamp(matte * fabricGate, 0, 1);
    }
  }
}

function calibrateCenterGarmentColor(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  nominalSrcRgb: RgbColor,
  nominalSrcHsl: HslColor,
  bg: BackgroundPalette,
  silhouette: GarmentSilhouette
): { rgb: RgbColor; hsl: HslColor } {
  if (nominalSrcHsl.l > 0.82 || nominalSrcHsl.l < 0.32) {
    return { rgb: nominalSrcRgb, hsl: nominalSrcHsl };
  }

  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let wSum = 0;

  const y0 = Math.floor(
    height * (silhouette === 'cap' ? 0.34 : silhouette === 'trousers' ? 0.48 : 0.25)
  );
  const y1 = Math.floor(
    height *
      (silhouette === 'cap'
        ? 0.52
        : silhouette === 'coat' || silhouette === 'scarf'
          ? 0.7
          : 0.65)
  );
  const x0 = Math.floor(width * (silhouette === 'cap' ? 0.32 : 0.36));
  const x1 = Math.floor(width * (silhouette === 'cap' ? 0.66 : 0.64));

  for (let y = y0; y < y1; y += 2) {
    const ny = y / height;
    for (let x = x0; x < x1; x += 2) {
      const nx = x / width;
      const idx = (y * width + x) * 4;
      if (data[idx + 3] < 20) continue;
      const px = { r: data[idx], g: data[idx + 1], b: data[idx + 2] };
      if (isLikelySkinPixel(px.r, px.g, px.b, nx, ny, silhouette, false)) continue;

      const { rgbDist, chromaDist } = minDistanceToSwatches(px, bg.wallSwatches);
      const pxHsl = rgbToHsl(px.r, px.g, px.b);
      const excessSat = Math.max(0, pxHsl.s - bg.wallSat);
      if (rgbDist < 0.06 && chromaDist < 0.02 && excessSat < 0.06) continue;

      const pxLum = perceivedLuminance(px.r, px.g, px.b);
      if (pxLum < 0.2 && nominalSrcHsl.l > 0.45) continue;
      if (pxLum > 0.85 && nominalSrcHsl.l < 0.76) continue;

      const hueScore =
        nominalSrcHsl.s > 0.12 && pxHsl.s > 0.08
          ? Math.max(0.25, 1 - hueDistanceDeg(pxHsl.h, nominalSrcHsl.h) / 110)
          : 0.7;
      const weight =
        clamp(rgbDist * 2 + chromaDist * 5 + excessSat * 3.5, 0.2, 2.8) * hueScore;

      rSum += px.r * weight;
      gSum += px.g * weight;
      bSum += px.b * weight;
      wSum += weight;
    }
  }

  if (wSum < 15) {
    return { rgb: nominalSrcRgb, hsl: nominalSrcHsl };
  }

  const rgb = {
    r: Math.round(rSum / wSum),
    g: Math.round(gSum / wSum),
    b: Math.round(bSum / wSum),
  };
  return { rgb, hsl: rgbToHsl(rgb.r, rgb.g, rgb.b) };
}

export function computeGarmentPixelWeight(
  px: RgbColor,
  nx: number,
  ny: number,
  srcRgb: RgbColor,
  srcHsl: HslColor,
  bg: BackgroundPalette,
  silhouette: GarmentSilhouette,
  srcIsSkinToned: boolean
): number {
  if (isLikelySkinPixel(px.r, px.g, px.b, nx, ny, silhouette, srcIsSkinToned)) {
    return 0;
  }

  const pxLum = perceivedLuminance(px.r, px.g, px.b);
  const pxHsl = rgbToHsl(px.r, px.g, px.b);
  const { rgbDist: minWallRgbDist, chromaDist: minWallChromaDist } = minDistanceToSwatches(
    px,
    bg.wallSwatches
  );
  const { rgbDist: minAnyBgRgbDist } = minDistanceToSwatches(px, bg.borderSwatches);

  const horizWeight = smoothstep(0.08, 0.22, nx) * (1 - smoothstep(0.78, 0.92, nx));
  if (horizWeight <= 0.01) return 0;

  // Light source garment (Ivory / White / Cream) on custom/external photos
  if (srcHsl.l > 0.82) {
    if (silhouette === 'shirt') {
      const shirtBox =
        smoothstep(0.35, 0.38, nx) *
        (1 - smoothstep(0.61, 0.64, nx)) *
        smoothstep(0.2, 0.23, ny) *
        (1 - smoothstep(0.45, 0.48, ny));
      if (shirtBox <= 0.01) return 0;
      const refPillar = clamp(bg.shirtPillarLum, 0.72, 0.81);
      const shirtLumGate = smoothstep(
        Math.max(0.81, refPillar + 0.01),
        Math.max(0.845, refPillar + 0.045),
        pxLum
      );
      return clamp(shirtBox * shirtLumGate, 0, 1);
    }

    if (silhouette === 'socks') {
      const sockBox =
        smoothstep(0.24, 0.29, nx) *
        (1 - smoothstep(0.72, 0.78, nx)) *
        smoothstep(0.36, 0.4, ny) *
        (1 - smoothstep(0.56, 0.62, ny));
      if (sockBox <= 0.01) return 0;
      return clamp(sockBox * smoothstep(0.42, 0.56, pxLum), 0, 1);
    }

    const lumGate = smoothstep(0.72, 0.82, pxLum);
    if (lumGate <= 0.01) return 0;
    const bgSep =
      pxLum > bg.topLum + 0.045 ? 1 : smoothstep(0.06, 0.15, minWallRgbDist);
    const topGuard = silhouette === 'trousers' ? smoothstep(0.44, 0.52, ny) : 1;
    return clamp(lumGate * bgSep * horizWeight * topGuard, 0, 1);
  }

  // Dark source garment (Obsidian / Espresso / Slate / Deep Bordeaux)
  if (srcHsl.l < 0.36) {
    const maxGarmentLum = Math.min(0.62, Math.max(0.42, bg.topLum - 0.06));
    const lumGate = 1 - smoothstep(Math.max(0.34, srcHsl.l + 0.18), maxGarmentLum, pxLum);
    const bgGate = smoothstep(0.065, 0.17, minWallRgbDist);
    let hueGate = 1;
    if (srcHsl.s > 0.25 && pxHsl.s > 0.12) {
      const hd = hueDistanceDeg(pxHsl.h, srcHsl.h);
      hueGate = 1 - smoothstep(46, 100, hd);
    }
    const knitGuard =
      silhouette === 'knit'
        ? smoothstep(0.34, 0.45, nx) *
          (1 - smoothstep(0.55, 0.66, nx)) *
          (1 - smoothstep(0.48, 0.6, ny))
        : 1;
    const trouserGuard = silhouette === 'trousers' ? smoothstep(0.4, 0.49, ny) : 1;
    return clamp(lumGate * bgGate * hueGate * horizWeight * knitGuard * trouserGuard, 0, 1);
  }

  // Medium / Warm / Chromatic source garment
  const hueWeight = Math.min(pxHsl.s, srcHsl.s) * 2.0;
  const hueDiff =
    hueWeight > 0.04 ? (hueDistanceDeg(pxHsl.h, srcHsl.h) / 180) * hueWeight : 0;
  const satDiff = Math.abs(pxHsl.s - srcHsl.s) * 0.48;
  const lumDiff = Math.abs(pxLum - srcHsl.l) * 0.24;
  const colorDist = Math.sqrt(hueDiff * hueDiff + satDiff * satDiff + lumDiff * lumDiff);

  const srcGate = 1 - smoothstep(0.28, 0.5, colorDist);

  const excessSat = Math.max(0, pxHsl.s - bg.wallSat);
  const excessWarmth = Math.max(0, px.r - px.b - bg.wallWarmth);
  const satGate = smoothstep(0.07, 0.16, excessSat);
  const warmthGate = smoothstep(14, 30, excessWarmth);
  const rgbBgGate = smoothstep(0.055, 0.14, minWallRgbDist);
  const chromaBgGate = smoothstep(0.016, 0.038, minWallChromaDist);

  let bgGate: number;
  if (silhouette === 'cap') {
    const capStageBounds =
      smoothstep(0.21, 0.26, nx) *
      (1 - smoothstep(0.8, 0.85, nx)) *
      smoothstep(0.32, 0.36, ny) *
      (1 - smoothstep(0.6, 0.65, ny));
    const darkerThanWall = smoothstep(0.035, 0.115, bg.topLum - pxLum);
    const capWallSep = Math.max(rgbBgGate, darkerThanWall * 0.92, satGate * warmthGate);
    bgGate = capStageBounds * capWallSep;
  } else {
    bgGate = Math.max(
      Math.min(rgbBgGate, chromaBgGate * 0.72 + rgbBgGate * 0.28),
      satGate * warmthGate
    );
    if (silhouette !== 'tote' && silhouette !== 'shoes') {
      bgGate *= smoothstep(0.03, 0.09, Math.max(minAnyBgRgbDist, excessSat * 0.8));
    }
  }

  const darkPantsGuard = srcHsl.l > 0.42 ? smoothstep(0.16, 0.28, pxLum) : 1;
  const scarfSubjectGuard =
    silhouette === 'scarf'
      ? smoothstep(0.33, 0.41, nx) *
        (1 - smoothstep(0.6, 0.68, nx)) *
        smoothstep(0.22, 0.28, ny)
      : 1;

  return clamp(
    srcGate * bgGate * darkPantsGuard * horizWeight * scarfSubjectGuard,
    0,
    1
  );
}

export function recolorTargetPixel(
  orig: RgbColor,
  targetHsl: HslColor,
  garmentMedLum: number,
  weight: number
): RgbColor {
  if (weight <= 0.005) return orig;

  const pxLum = perceivedLuminance(orig.r, orig.g, orig.b);
  const ratio = clamp(pxLum / Math.max(0.06, garmentMedLum), 0.25, 2.2);
  const deltaRatio = clamp(ratio - 1, -0.7, 0.95);

  let mappedL: number;
  if (targetHsl.l < 0.2) {
    // Preserve crisp fabric seams, knit ribs, and leather highlights on dark Obsidian shades
    mappedL = clamp(targetHsl.l + deltaRatio * 0.2, 0.035, 0.38);
  } else if (targetHsl.l > 0.78) {
    // Keep sculpted ivory shadows and cream depth without blowing out texture
    mappedL = clamp(targetHsl.l - 0.03 + deltaRatio * 0.24, 0.48, 0.96);
  } else {
    mappedL = clamp(targetHsl.l * (0.42 + 0.58 * ratio), 0.04, 0.92);
  }

  const effectiveS = clamp(
    targetHsl.s * (1 - 0.35 * Math.abs(mappedL - targetHsl.l)),
    0,
    1
  );
  const rec = hslToRgb(targetHsl.h, effectiveS, mappedL);

  return {
    r: Math.round(orig.r * (1 - weight) + rec.r * weight),
    g: Math.round(orig.g * (1 - weight) + rec.g * weight),
    b: Math.round(orig.b * (1 - weight) + rec.b * weight),
  };
}

function smoothTransitionFringes(weights: Float32Array, width: number, height: number): Float32Array {
  const out = new Float32Array(weights);
  // Only feather sub-solid transition fringe pixels so 1.0 garment interiors never get brown/grey edge halos
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      const center = weights[idx];
      if (center >= 0.96 || center <= 0.02) continue;
      const avg =
        (center * 2 +
          weights[idx - 1] +
          weights[idx + 1] +
          weights[idx - width] +
          weights[idx + width]) /
        6;
      out[idx] = avg;
    }
  }
  return out;
}

export function recolorImageDataBuffer(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  sourceHex: string,
  targetHex: string,
  silhouette: GarmentSilhouette = 'coat',
  imageSrc?: string
): void {
  const nominalSrcRgb = parseHexRgb(sourceHex);
  const nominalSrcHsl = rgbToHsl(nominalSrcRgb.r, nominalSrcRgb.g, nominalSrcRgb.b);
  const targetRgb = parseHexRgb(targetHex);
  const targetHsl = rgbToHsl(targetRgb.r, targetRgb.g, targetRgb.b);
  const bg = estimateStudioBackground(data, width, height);
  const assetKey = resolveAssetKey(imageSrc);

  const calibrated = assetKey
    ? { rgb: nominalSrcRgb, hsl: nominalSrcHsl }
    : calibrateCenterGarmentColor(
        data,
        width,
        height,
        nominalSrcRgb,
        nominalSrcHsl,
        bg,
        silhouette
      );
  const srcRgb = calibrated.rgb;
  const srcHsl = calibrated.hsl;

  const totalPixels = width * height;
  const rawWeights = new Float32Array(totalPixels);

  for (let y = 0; y < height; y++) {
    const ny = y / height;
    for (let x = 0; x < width; x++) {
      const nx = x / width;
      const pIdx = y * width + x;
      const idx = pIdx * 4;
      if (data[idx + 3] < 20) continue;

      const px = { r: data[idx], g: data[idx + 1], b: data[idx + 2] };
      rawWeights[pIdx] = assetKey
        ? computeAssetProfileWeight(assetKey, silhouette, px, nx, ny, bg)
        : computeGarmentPixelWeight(px, nx, ny, srcRgb, srcHsl, bg, silhouette, false);
    }
  }

  const weights = assetKey ? rawWeights : smoothTransitionFringes(rawWeights, width, height);

  let lumSum = 0;
  let weightSum = 0;
  for (let pIdx = 0; pIdx < totalPixels; pIdx++) {
    const w = weights[pIdx];
    if (w > 0.35) {
      const idx = pIdx * 4;
      lumSum += perceivedLuminance(data[idx], data[idx + 1], data[idx + 2]) * w;
      weightSum += w;
    }
  }

  const garmentMedLum = weightSum > 0 ? lumSum / weightSum : Math.max(0.1, srcHsl.l);

  for (let pIdx = 0; pIdx < totalPixels; pIdx++) {
    const w = weights[pIdx];
    if (w <= 0.005) continue;
    const idx = pIdx * 4;
    const rec = recolorTargetPixel(
      { r: data[idx], g: data[idx + 1], b: data[idx + 2] },
      targetHsl,
      garmentMedLum,
      w
    );
    data[idx] = rec.r;
    data[idx + 1] = rec.g;
    data[idx + 2] = rec.b;
  }
}

const RECOLOR_CACHE = new Map<string, string>();
const MAX_CACHE_ENTRIES = 120;

export function generateRecoloredImageUrl(
  imageSrc: string,
  sourceHex: string,
  targetHex: string,
  silhouette: GarmentSilhouette = 'coat',
  maxDim = 640
): Promise<string | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(null);
  }
  const cacheKey = `${imageSrc}|${sourceHex.toUpperCase()}|${targetHex.toUpperCase()}|${silhouette}|${maxDim}`;
  const cached = RECOLOR_CACHE.get(cacheKey);
  if (cached) {
    return Promise.resolve(cached);
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w0 = img.naturalWidth || img.width;
        const h0 = img.naturalHeight || img.height;
        if (!w0 || !h0) {
          resolve(null);
          return;
        }
        const scale = Math.min(1, maxDim / Math.max(w0, h0));
        const width = Math.max(1, Math.round(w0 * scale));
        const height = Math.max(1, Math.round(h0 * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(null);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        const imageData = ctx.getImageData(0, 0, width, height);
        recolorImageDataBuffer(
          imageData.data,
          width,
          height,
          sourceHex,
          targetHex,
          silhouette,
          imageSrc
        );
        ctx.putImageData(imageData, 0, 0);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
        if (RECOLOR_CACHE.size >= MAX_CACHE_ENTRIES) {
          const oldestKey = RECOLOR_CACHE.keys().next().value;
          if (oldestKey) RECOLOR_CACHE.delete(oldestKey);
        }
        RECOLOR_CACHE.set(cacheKey, dataUrl);
        resolve(dataUrl);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = imageSrc;
  });
}
