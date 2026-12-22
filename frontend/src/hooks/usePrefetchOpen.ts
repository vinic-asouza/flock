'use client';

import { useCallback, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { formatApiError } from '@/services/api';

export type UsePrefetchOpenResult<T> = {
  /** True while prefetch runs (show Spinner on the trigger). */
  opening: boolean;
  /** Modal should be open. */
  isOpen: boolean;
  /** Data from the last successful prefetch (null when closed / cleared). */
  data: T | null;
  /** Key of the trigger currently prefetching (optional multi-trigger UX). */
  openingKey: string | null;
  /**
   * Prefetch then open. Optional `key` identifies which trigger shows the spinner
   * when several buttons can open the same modal family.
   */
  openWith: (prefetch: () => Promise<T>, key?: string) => Promise<void>;
  close: () => void;
  setData: (next: T | null) => void;
};

/**
 * Open a content-loading modal only after prefetch succeeds.
 * On error: toast, stay closed, clear opening state.
 */
export function usePrefetchOpen<T>(): UsePrefetchOpenResult<T> {
  const [opening, setOpening] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [data, setData] = useState<T | null>(null);
  const [openingKey, setOpeningKey] = useState<string | null>(null);
  const openingRef = useRef(false);

  const close = useCallback(() => {
    setIsOpen(false);
    setData(null);
    openingRef.current = false;
    setOpening(false);
    setOpeningKey(null);
  }, []);

  const openWith = useCallback(async (prefetch: () => Promise<T>, key?: string) => {
    if (openingRef.current) return;
    openingRef.current = true;
    setOpening(true);
    setOpeningKey(key ?? null);
    try {
      const result = await prefetch();
      setData(result);
      setIsOpen(true);
      // Keep openingKey while open so multi-trigger parents know which modal.
    } catch (err: unknown) {
      toast.error(formatApiError(err) || 'Erro ao carregar');
      setOpeningKey(null);
    } finally {
      openingRef.current = false;
      setOpening(false);
    }
  }, []);

  return { opening, isOpen, data, openingKey, openWith, close, setData };
}
