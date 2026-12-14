'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { PageLoadingState } from '@/components/ui/PageLoadingState';

/** Safety net if soft navigation never lands (failed route / aborted push). */
const NAVIGATION_TIMEOUT_MS = 8_000;

type NavigationFeedbackContextValue = {
  /** Soft-navigate with immediate content-area loading feedback. */
  navigate: (href: string, label?: string) => void;
  isNavigating: boolean;
};

const NavigationFeedbackContext = createContext<NavigationFeedbackContextValue | null>(null);

export function NavigationFeedbackProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const [label, setLabel] = useState('Carregando…');
  const [, startTransition] = useTransition();
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearPending = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    setPendingHref(null);
  }, []);

  useEffect(() => {
    clearPending();
  }, [pathname, clearPending]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const navigate = useCallback(
    (href: string, nextLabel = 'Carregando…') => {
      if (!href || href === pathname) return;
      setLabel(nextLabel);
      setPendingHref(href);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(() => {
        setPendingHref(null);
        timeoutRef.current = null;
      }, NAVIGATION_TIMEOUT_MS);
      startTransition(() => {
        router.push(href);
      });
    },
    [pathname, router],
  );

  const value = useMemo(
    () => ({
      navigate,
      isNavigating: pendingHref !== null,
    }),
    [navigate, pendingHref],
  );

  return (
    <NavigationFeedbackContext.Provider value={value}>
      {value.isNavigating ? <PageLoadingState label={label} /> : children}
    </NavigationFeedbackContext.Provider>
  );
}

export function useNavigationFeedback() {
  const ctx = useContext(NavigationFeedbackContext);
  if (!ctx) {
    throw new Error('useNavigationFeedback must be used within NavigationFeedbackProvider');
  }
  return ctx;
}
