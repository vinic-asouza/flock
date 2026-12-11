'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import apiService from '@/services/api';

export interface MemberLimitInfo {
  currentCount: number;
  /** `null` quando o plano é ilimitado (Infinity serializado no JSON). */
  limit: number | null;
  remaining: number | null;
  planType?: string | null;
  subscriptionStatus?: string | null;
  percentage: number;
  canAdd: boolean;
  isPastDue?: boolean;
}

export function useMemberLimit() {
  const { user } = useAuth();
  const [memberLimit, setMemberLimit] = useState<MemberLimitInfo | null>(null);
  const [memberLimitLoadFailed, setMemberLimitLoadFailed] = useState(false);
  const [isRetryingMemberLimit, setIsRetryingMemberLimit] = useState(false);

  const loadMemberLimit = useCallback(async (options?: { force?: boolean }) => {
    if (user) {
      try {
        if (options?.force) {
          apiService.clearMemberLimitCache();
        }
        const data = await apiService.getMemberLimit({ force: options?.force });
        setMemberLimit(data);
        setMemberLimitLoadFailed(false);
      } catch {
        setMemberLimit(null);
        setMemberLimitLoadFailed(true);
      }
    } else {
      setMemberLimit(null);
      setMemberLimitLoadFailed(false);
    }
  }, [user]);

  const retryMemberLimit = useCallback(async () => {
    setIsRetryingMemberLimit(true);
    await loadMemberLimit({ force: true });
    setIsRetryingMemberLimit(false);
  }, [loadMemberLimit]);

  useEffect(() => {
    void loadMemberLimit();
  }, [loadMemberLimit]);

  useEffect(() => {
    const handleMemberUpdate = () => {
      void loadMemberLimit({ force: true });
    };
    window.addEventListener('memberUpdated', handleMemberUpdate);
    return () => window.removeEventListener('memberUpdated', handleMemberUpdate);
  }, [loadMemberLimit]);

  return {
    memberLimit,
    memberLimitLoadFailed,
    isRetryingMemberLimit,
    retryMemberLimit,
  };
}
