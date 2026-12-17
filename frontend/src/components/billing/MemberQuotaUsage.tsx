'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { RefreshCw, Users } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { useAuth } from '@/context/AuthContext';
import { useMemberLimit } from '@/hooks/useMemberLimit';

export type MemberQuotaVariant = 'panel' | 'settings';

interface MemberLimitData {
  currentCount: number;
  limit: number | null;
  percentage: number;
}

interface MemberQuotaUsageProps {
  /** Quem pode ver CTA de upgrade (owner/admin). */
  canManagePlan: boolean;
  variant?: MemberQuotaVariant;
  /** Na aba Plano: abre fluxo de troca de plano em vez de navegar. */
  onUpgradeClick?: () => void;
  className?: string;
}

function isFiniteLimit(limit: number | null | undefined): limit is number {
  return typeof limit === 'number' && Number.isFinite(limit) && limit > 0;
}

const KNOWN_PLAN_LIMITS: Record<string, number> = {
  '100': 100,
  '200': 200,
  '500': 500,
  '800': 800,
};

const NEAR_LIMIT_COPY =
  'Você está perto do limite do plano. Atualize para continuar crescendo.';
const AT_LIMIT_COPY =
  'Limite do plano atingido. Não é possível adicionar novos membros (cadastro, importação, conversão da integração ou links públicos) até liberar vagas ou atualizar o plano.';

export function MemberQuotaUsage({
  canManagePlan,
  variant = 'panel',
  onUpgradeClick,
  className = '',
}: MemberQuotaUsageProps) {
  const { isAuthenticated, user } = useAuth();
  const planType = user?.plan_type;
  const {
    memberLimit,
    memberLimitLoadFailed: loadFailed,
    isLoadingMemberLimit: loading,
    isRetryingMemberLimit: retrying,
    retryMemberLimit,
  } = useMemberLimit();

  const data = useMemo<MemberLimitData | null>(() => {
    if (!isAuthenticated || !memberLimit) return null;
    const rawLimit =
      memberLimit.limit == null || memberLimit.limit === Infinity
        ? null
        : memberLimit.limit;
    const known = planType ? KNOWN_PLAN_LIMITS[planType] : undefined;
    const limit = known && rawLimit !== known ? known : rawLimit;
    const percentage =
      limit && limit > 0
        ? Math.min(100, Math.round((memberLimit.currentCount / limit) * 100))
        : typeof memberLimit.percentage === 'number'
          ? memberLimit.percentage
          : 0;
    return {
      currentCount: memberLimit.currentCount,
      limit,
      percentage,
    };
  }, [isAuthenticated, memberLimit, planType]);

  const handleRetry = () => {
    void retryMemberLimit();
  };

  const upgradeControl = canManagePlan ? (
    onUpgradeClick ? (
      <button
        type="button"
        onClick={onUpgradeClick}
        className="underline font-medium hover:opacity-80 min-h-11 sm:min-h-0 touch-manipulation"
      >
        Atualizar plano
      </button>
    ) : (
      <Link
        href="/settings?tab=payment"
        className="underline font-medium hover:opacity-80 min-h-11 sm:min-h-0 inline-flex items-center touch-manipulation"
      >
        Atualizar plano
      </Link>
    )
  ) : null;

  if (!isAuthenticated) {
    return null;
  }

  if (loading && !data && !loadFailed) {
    return (
      <div
        data-quota-variant={variant}
        className={`rounded-xl border border-primary/10 bg-white px-4 py-3 animate-pulse ${className}`}
        aria-hidden
      >
        <div className="h-4 w-48 bg-primary/10 rounded" />
      </div>
    );
  }

  if (loadFailed) {
    return (
      <div
        data-quota-variant={variant}
        className={`rounded-xl border border-primary/10 bg-canvas px-4 py-3 ${className}`}
      >
        <button
          type="button"
          onClick={handleRetry}
          disabled={retrying}
          className="inline-flex items-center gap-2 text-sm text-muted hover:text-foreground disabled:opacity-60 min-h-11 sm:min-h-0 touch-manipulation"
        >
          <RefreshCw size={14} className={retrying ? 'animate-spin' : ''} />
          Limite de membros indisponível — tentar novamente
        </button>
      </div>
    );
  }

  if (!data) {
    return null;
  }

  const { currentCount, limit, percentage } = data;
  const unlimited = !isFiniteLimit(limit);

  if (unlimited) {
    return (
      <div
        data-quota-variant={variant}
        className={`rounded-xl border border-primary/10 bg-white px-4 py-3 ${className}`}
      >
        <div className="flex items-start gap-2 text-sm text-brand-700">
          <Users size={16} className="text-muted mt-0.5 shrink-0" />
          <p>
            <span className="font-medium text-foreground">{currentCount}</span> membros ativos
            <span className="text-muted"> (sem limite de plano)</span>
          </p>
        </div>
      </div>
    );
  }

  const showWarning = percentage >= 80;
  const atLimit = percentage >= 100;

  return (
    <div data-quota-variant={variant} className={`space-y-2 ${className}`}>
      <div className="rounded-xl border border-primary/10 bg-white px-4 py-3 shadow-none">
        <div className="flex items-start gap-2 text-sm text-brand-700">
          <Users size={16} className="text-muted mt-0.5 shrink-0" aria-hidden />
          <p>
            <span className="font-medium text-foreground">
              {currentCount} de {limit} membros ativos
            </span>
            <span className="sr-only">
              {' '}
              ({Math.min(100, Math.round(percentage))}% do limite do plano)
            </span>
          </p>
        </div>
      </div>

      {showWarning && (
        <div className="space-y-2" role="status">
          <Alert
            variant={atLimit ? 'error' : 'warning'}
            message={atLimit ? AT_LIMIT_COPY : NEAR_LIMIT_COPY}
          />
          {upgradeControl}
        </div>
      )}
    </div>
  );
}
