/**
 * PostgREST/Supabase returns PGRST103 when .range() starts past the last row.
 * List endpoints should treat that as an empty page (200), not 500.
 */
export function isRangeNotSatisfiable(error: {
  code?: string;
  message?: string;
} | null | undefined): boolean {
  if (!error) return false;
  if (error.code === 'PGRST103') return true;
  return /requested range not satisfiable/i.test(String(error.message || ''));
}

export function emptyPagePagination(page: number, limit: number, total = 0) {
  const safeTotal = Math.max(0, total);
  const totalPages = safeTotal === 0 ? 0 : Math.ceil(safeTotal / limit);
  return {
    page,
    limit,
    total: safeTotal,
    totalPages,
    hasNextPage: false,
    hasPrevPage: page > 1,
    nextPage: null as number | null,
    prevPage: page > 1 ? page - 1 : null,
  };
}
