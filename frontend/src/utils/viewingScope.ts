const VIEWING_CONGREGATION_KEY = 'flock_viewing_congregation_id';

export function saveViewingCongregationId(id: string | null | undefined): void {
  if (typeof window === 'undefined') return;
  const trimmed = typeof id === 'string' ? id.trim() : '';
  if (trimmed) {
    sessionStorage.setItem(VIEWING_CONGREGATION_KEY, trimmed);
  } else {
    sessionStorage.removeItem(VIEWING_CONGREGATION_KEY);
  }
}

export function loadViewingCongregationId(): string | null {
  if (typeof window === 'undefined') return null;
  const value = sessionStorage.getItem(VIEWING_CONGREGATION_KEY);
  const trimmed = value?.trim();
  return trimmed || null;
}
