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

/** Gradiente horizontal CSS a partir de uma cor de série. */
export function barFillGradient(color: string = CHART_STROKE): string {
  return `linear-gradient(90deg, ${color} 0%, ${withAlpha(color, 0.72)} 100%)`;
}

/** Gradiente vertical CSS (barras verticais). */
export function barFillGradientVertical(color: string = CHART_STROKE): string {
  return `linear-gradient(180deg, ${withAlpha(color, 0.75)} 0%, ${color} 100%)`;
}

export function withAlpha(hex: string, alpha: number): string {
  const normalized = hex.replace('#', '');
  if (normalized.length !== 6) return hex;
  const r = parseInt(normalized.slice(0, 2), 16);
  const g = parseInt(normalized.slice(2, 4), 16);
  const b = parseInt(normalized.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
