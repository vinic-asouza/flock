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
  message?: string;
}

export interface MemberLimitContextValue {
  memberLimit: MemberLimitInfo | null;
  memberLimitLoadFailed: boolean;
  isLoadingMemberLimit: boolean;
  isRetryingMemberLimit: boolean;
  retryMemberLimit: () => Promise<void>;
  refreshMemberLimit: (options?: { force?: boolean }) => Promise<void>;
}

const MemberLimitContext = createContext<MemberLimitContextValue | null>(null);

export function MemberLimitProvider({ children }: { children: ReactNode }) {
  const { user, activeChurchId } = useAuth();
  const [memberLimit, setMemberLimit] = useState<MemberLimitInfo | null>(null);
  const [memberLimitLoadFailed, setMemberLimitLoadFailed] = useState(false);
  const [isLoadingMemberLimit, setIsLoadingMemberLimit] = useState(true);
  const [isRetryingMemberLimit, setIsRetryingMemberLimit] = useState(false);

  const loadMemberLimit = useCallback(
    async (options?: { force?: boolean }) => {
      if (!user) {
        setMemberLimit(null);
        setMemberLimitLoadFailed(false);
        setIsLoadingMemberLimit(false);
        return;
      }

      try {
        const data = await apiService.getMemberLimit({ force: options?.force });
        setMemberLimit(data);
        setMemberLimitLoadFailed(false);
      } catch {
        setMemberLimit(null);
        setMemberLimitLoadFailed(true);
      } finally {
        setIsLoadingMemberLimit(false);
      }
    },
    [user]
  );

  const retryMemberLimit = useCallback(async () => {
    setIsRetryingMemberLimit(true);
    await loadMemberLimit({ force: true });
    setIsRetryingMemberLimit(false);
  }, [loadMemberLimit]);

  useEffect(() => {
    setIsLoadingMemberLimit(true);
    void loadMemberLimit();
  }, [loadMemberLimit, activeChurchId, user?.plan_type]);

  useEffect(() => {
    const handleMemberUpdate = () => {
      void loadMemberLimit({ force: true });
    };
    window.addEventListener('memberUpdated', handleMemberUpdate);
    return () => window.removeEventListener('memberUpdated', handleMemberUpdate);
  }, [loadMemberLimit]);

  const value = useMemo<MemberLimitContextValue>(
    () => ({
      memberLimit,
      memberLimitLoadFailed,
      isLoadingMemberLimit,
      isRetryingMemberLimit,
      retryMemberLimit,
      refreshMemberLimit: loadMemberLimit,
    }),
    [
      memberLimit,
      memberLimitLoadFailed,
      isLoadingMemberLimit,
      isRetryingMemberLimit,
      retryMemberLimit,
      loadMemberLimit,
    ]
  );

  return (
    <MemberLimitContext.Provider value={value}>
      {children}
    </MemberLimitContext.Provider>
  );
}

export function useMemberLimitContext(): MemberLimitContextValue | null {
  return useContext(MemberLimitContext);
}
