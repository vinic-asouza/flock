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

/** Mistura hex com branco (0 = cor original, 1 = branco). */
export function lightenHex(hex: string, amount: number): string {
  const normalized = hex.replace('#', '');
  if (normalized.length !== 6) return hex;
  const t = Math.min(1, Math.max(0, amount));
  const r = parseInt(normalized.slice(0, 2), 16);
  const g = parseInt(normalized.slice(2, 4), 16);
  const b = parseInt(normalized.slice(4, 6), 16);
  const mix = (c: number) => Math.round(c + (255 - c) * t);
  return `#${[mix(r), mix(g), mix(b)].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** Mistura hex com preto (0 = original, 1 = preto). */
export function darkenHex(hex: string, amount: number): string {
  const normalized = hex.replace('#', '');
  if (normalized.length !== 6) return hex;
  const t = Math.min(1, Math.max(0, amount));
  const r = parseInt(normalized.slice(0, 2), 16);
  const g = parseInt(normalized.slice(2, 4), 16);
  const b = parseInt(normalized.slice(4, 6), 16);
  const mix = (c: number) => Math.round(c * (1 - t));
  return `#${[mix(r), mix(g), mix(b)].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** Gradiente horizontal CSS — claro → cor → leve fade (neon-soft). */
export function barFillGradient(color: string = CHART_STROKE): string {
  return `linear-gradient(90deg, ${lightenHex(color, 0.42)} 0%, ${color} 48%, ${lightenHex(color, 0.12)} 100%)`;
}

/** Gradiente vertical CSS (barras verticais). */
export function barFillGradientVertical(color: string = CHART_STROKE): string {
  return `linear-gradient(180deg, ${lightenHex(color, 0.38)} 0%, ${color} 55%, ${darkenHex(color, 0.12)} 100%)`;
}

/** Dot/legenda com o mesmo idioma de gradiente. */
export function legendDotGradient(color: string = CHART_STROKE): string {
  return `radial-gradient(circle at 30% 28%, ${lightenHex(color, 0.45)} 0%, ${color} 55%, ${darkenHex(color, 0.08)} 100%)`;
}

/** Stops SVG para fatia de donut (radial do centro para fora). */
export function donutGradientStops(color: string = CHART_STROKE): {
  inner: string;
  mid: string;
  outer: string;
} {
  return {
    inner: lightenHex(color, 0.48),
    mid: color,
    outer: darkenHex(color, 0.1),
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
