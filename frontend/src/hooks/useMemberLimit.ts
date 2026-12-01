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

  const loadMemberLimit = useCallback(async () => {
    if (user) {
      try {
        const data = await apiService.getMemberLimit();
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
    await loadMemberLimit();
    setIsRetryingMemberLimit(false);
  }, [loadMemberLimit]);

  useEffect(() => {
    void loadMemberLimit();
  }, [loadMemberLimit]);

  useEffect(() => {
    const handleMemberUpdate = () => {
      void loadMemberLimit();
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
