'use client';

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useAuth } from '@/context/AuthContext';
import apiService from '@/services/api';

export const PENDING_REGISTRATIONS_UPDATED_EVENT = 'pendingRegistrationsUpdated';

export interface PendingRegistrationsContextValue {
  /** Quantidade de cadastros aguardando aprovação (0 para quem não pode aprovar). */
  count: number;
  refresh: () => Promise<void>;
}

const PendingRegistrationsContext = createContext<PendingRegistrationsContextValue | null>(null);

/** Contador de cadastros pendentes (badge do menu e botão em /members). Só Admin/Editor. */
export function PendingRegistrationsProvider({ children }: { children: ReactNode }) {
  const { user, activeChurchId, canEdit } = useAuth();
  const [count, setCount] = useState(0);

  const refresh = useCallback(async () => {
    if (!user || canEdit !== true) {
      setCount(0);
      return;
    }
    try {
      setCount(await apiService.getPendingRegistrationsCount());
    } catch {
      // Silencioso: o badge é informativo; mantém o último valor.
    }
  }, [user, canEdit]);

  useEffect(() => {
    void refresh();
  }, [refresh, activeChurchId]);

  useEffect(() => {
    const handler = () => {
      void refresh();
    };
    window.addEventListener(PENDING_REGISTRATIONS_UPDATED_EVENT, handler);
    window.addEventListener('focus', handler);
    return () => {
      window.removeEventListener(PENDING_REGISTRATIONS_UPDATED_EVENT, handler);
      window.removeEventListener('focus', handler);
    };
  }, [refresh]);

  const value = useMemo(() => ({ count, refresh }), [count, refresh]);

  return (
    <PendingRegistrationsContext.Provider value={value}>
      {children}
    </PendingRegistrationsContext.Provider>
  );
}

export function usePendingRegistrations(): PendingRegistrationsContextValue {
  return useContext(PendingRegistrationsContext) ?? { count: 0, refresh: async () => {} };
}
