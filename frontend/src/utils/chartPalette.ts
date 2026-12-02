/** Escala mono-brand para séries únicas (geo, congregações, linha). */
export const CHART_PALETTE = [
  '#5346f0', // accent-500
  '#090725', // primary
  '#6b6b8f', // brand-500
  '#4639d6', // accent-600
  '#1a1655', // brand-800
  '#0d9488', // teal de apoio
  '#33305a', // brand-700
  '#0d0a3a', // brand-900
] as const;

/**
 * Escala categórica com maior separação de matiz (Demografia / donuts).
 * Mantém accent como âncora; demais tons saturados o bastante para ler lado a lado.
 */
export const CHART_CATEGORY_PALETTE = [
  '#5346f0', // accent violet
  '#0d9488', // teal
  '#db2777', // magenta
  '#d97706', // amber
  '#2563eb', // blue
  '#059669', // emerald
  '#7c3aed', // purple
  '#6b6b8f', // muted (não informado / residual)
] as const;

export const CHART_STROKE = CHART_PALETTE[0];

export function chartColorAt(index: number): string {
  return CHART_PALETTE[index % CHART_PALETTE.length];
}

export function chartCategoryAt(index: number): string {
  return CHART_CATEGORY_PALETTE[index % CHART_CATEGORY_PALETTE.length];
}

function parseHex(hex: string): [number, number, number] | null {
  const normalized = hex.replace('#', '');
  if (normalized.length !== 6) return null;
  return [
    parseInt(normalized.slice(0, 2), 16),
    parseInt(normalized.slice(2, 4), 16),
    parseInt(normalized.slice(4, 6), 16),
  ];
}

function toHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.min(255, Math.max(0, Math.round(n)));
  return `#${[clamp(r), clamp(g), clamp(b)].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
  else if (max === gn) h = ((bn - rn) / d + 2) / 6;
  else h = ((rn - gn) / d + 4) / 6;
  return [h, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) {
    const v = l * 255;
    return [v, v, v];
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
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    hue2rgb(p, q, h + 1 / 3) * 255,
    hue2rgb(p, q, h) * 255,
    hue2rgb(p, q, h - 1 / 3) * 255,
  ];
}

/**
 * Empurra a cor para um tom neon: mais saturação + luminosidade elétrica
 * (faixa ~0.55–0.65), sem lavar para branco.
 */
export function toNeonHex(hex: string, intensity = 0.65): string {
  const rgb = parseHex(hex);
  if (!rgb) return hex;
  const t = Math.min(1, Math.max(0, intensity));
  let [h, s, l] = rgbToHsl(rgb[0], rgb[1], rgb[2]);

  // Cores quase acromáticas (primary navy): ancora no accent hue
  if (s < 0.12) {
    h = 245 / 360; // violeta da marca
    s = 0.55;
  }

  s = Math.min(1, s + (1 - s) * (0.5 + t * 0.4));
  const neonL = 0.6;
  l = l + (neonL - l) * (0.4 + t * 0.45);
  l = Math.min(0.66, Math.max(0.42, l));

  const [nr, ng, nb] = hslToRgb(h, s, l);
  return toHex(nr, ng, nb);
}

/** Gradiente horizontal CSS — cor base → neon. */
export function barFillGradient(color: string = CHART_STROKE): string {
  return `linear-gradient(90deg, ${color} 0%, ${toNeonHex(color, 0.45)} 45%, ${toNeonHex(color, 0.85)} 100%)`;
}

/** Gradiente vertical CSS (barras verticais). */
export function barFillGradientVertical(color: string = CHART_STROKE): string {
  return `linear-gradient(180deg, ${toNeonHex(color, 0.8)} 0%, ${toNeonHex(color, 0.4)} 45%, ${color} 100%)`;
}

/** Dot/legenda com o mesmo idioma de gradiente. */
export function legendDotGradient(color: string = CHART_STROKE): string {
  return `radial-gradient(circle at 32% 28%, ${toNeonHex(color, 0.9)} 0%, ${toNeonHex(color, 0.35)} 55%, ${color} 100%)`;
}

/** Stops SVG para fatia de donut (radial do centro para fora). */
export function donutGradientStops(color: string = CHART_STROKE): {
  inner: string;
  mid: string;
  outer: string;
} {
  return {
    inner: color,
    mid: toNeonHex(color, 0.4),
    outer: toNeonHex(color, 0.85),
  };
}

export function withAlpha(hex: string, alpha: number): string {
  const normalized = hex.replace('#', '');
  if (normalized.length !== 6) return hex;
  const r = parseInt(normalized.slice(0, 2), 16);
  const g = parseInt(normalized.slice(2, 4), 16);
  const b = parseInt(normalized.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
