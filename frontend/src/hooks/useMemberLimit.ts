'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import {
  useMemberLimitContext,
  type MemberLimitInfo,
} from '@/context/MemberLimitContext';
import apiService from '@/services/api';

export type { MemberLimitInfo };

/**
 * Consome o estado compartilhado do MemberLimitProvider (1 listener global de
 * `memberUpdated`, sem rajadas paralelas). Mantém fallback local caso o hook
 * seja usado fora do MainLayout.
 */
export function useMemberLimit() {
  const ctx = useMemberLimitContext();
  const { user } = useAuth();
  const [fallbackLimit, setFallbackLimit] = useState<MemberLimitInfo | null>(null);
  const [fallbackFailed, setFallbackFailed] = useState(false);
  const [fallbackLoading, setFallbackLoading] = useState(!ctx);
  const [fallbackRetrying, setFallbackRetrying] = useState(false);

  const loadFallback = useCallback(
    async (options?: { force?: boolean }) => {
      if (ctx) return;
      if (!user) {
        setFallbackLimit(null);
        setFallbackFailed(false);
        setFallbackLoading(false);
        return;
      }
      try {
        const data = await apiService.getMemberLimit({ force: options?.force });
        setFallbackLimit(data);
        setFallbackFailed(false);
      } catch {
        setFallbackLimit(null);
        setFallbackFailed(true);
      } finally {
        setFallbackLoading(false);
      }
    },
    [ctx, user]
  );

  const retryFallback = useCallback(async () => {
    setFallbackRetrying(true);
    await loadFallback({ force: true });
    setFallbackRetrying(false);
  }, [loadFallback]);

  useEffect(() => {
    if (ctx) return;
    void loadFallback();
  }, [ctx, loadFallback]);

  useEffect(() => {
    if (ctx) return;
    const handleMemberUpdate = () => {
      void loadFallback({ force: true });
    };
    window.addEventListener('memberUpdated', handleMemberUpdate);
    return () => window.removeEventListener('memberUpdated', handleMemberUpdate);
  }, [ctx, loadFallback]);

  if (ctx) {
    return ctx;
  }

  return {
    memberLimit: fallbackLimit,
    memberLimitLoadFailed: fallbackFailed,
    isLoadingMemberLimit: fallbackLoading,
    isRetryingMemberLimit: fallbackRetrying,
    retryMemberLimit: retryFallback,
    refreshMemberLimit: loadFallback,
  };
}
