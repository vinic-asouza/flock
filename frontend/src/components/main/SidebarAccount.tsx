'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, Crown, Gift, LogOut, RefreshCw } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useMemberLimit } from '@/hooks/useMemberLimit';

function roleLabel(role: string | null | undefined): string {
  if (role === 'owner') return 'Conta Principal';
  if (role === 'admin') return 'Administrador';
  if (role === 'editor') return 'Editor';
  if (role === 'reader') return 'Leitor';
  return '';
}

type SidebarAccountProps = {
  onNavigate?: () => void;
};

export function SidebarAccount({ onNavigate }: SidebarAccountProps) {
  const router = useRouter();
  const { user, session, currentRole, logout } = useAuth();
  const { memberLimit, memberLimitLoadFailed, isRetryingMemberLimit, retryMemberLimit } =
    useMemberLimit();

  const planType = user?.plan_type || memberLimit?.planType;
  const isFreePlan = planType === '100' || !planType;
  const isPastDue = user?.subscription_status === 'past_due';
  const showLimitChip =
    memberLimit &&
    memberLimit.limit != null &&
    memberLimit.limit !== Infinity &&
    memberLimit.percentage >= 80;

  const handleLogout = async () => {
    onNavigate?.();
    await logout();
    router.push('/login');
  };

  return (
    <div className="shrink-0 border-t border-white/10 px-3 py-3 space-y-2">
      {(isPastDue || showLimitChip || memberLimitLoadFailed) && (
        <div className="space-y-1.5">
          {isPastDue && (
            <Link
              href="/settings?tab=payment"
              onClick={onNavigate}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium bg-yellow-400/15 text-yellow-100 border border-yellow-300/30 hover:bg-yellow-400/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            >
              <AlertCircle size={14} className="shrink-0" />
              <span className="truncate">Pagamento pendente</span>
            </Link>
          )}
          {showLimitChip && memberLimit && (
            <Link
              href="/settings?tab=payment"
              onClick={onNavigate}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                memberLimit.percentage >= 100
                  ? 'bg-red-400/15 text-red-100 border-red-300/30 hover:bg-red-400/25'
                  : memberLimit.percentage >= 90
                    ? 'bg-orange-400/15 text-orange-100 border-orange-300/30 hover:bg-orange-400/25'
                    : 'bg-white/10 text-white/90 border-white/15 hover:bg-white/15'
              }`}
            >
              <AlertCircle size={14} className="shrink-0" />
              <span className="truncate">
                {memberLimit.percentage >= 100
                  ? `Limite atingido (${memberLimit.limit})`
                  : `Limite ${memberLimit.currentCount}/${memberLimit.limit}`}
              </span>
            </Link>
          )}
          {memberLimitLoadFailed && (
            <button
              type="button"
              onClick={() => void retryMemberLimit()}
              disabled={isRetryingMemberLimit}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium bg-white/10 text-white/80 border border-white/15 hover:bg-white/15 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              title="Não foi possível carregar o limite de membros. Clique para tentar novamente."
            >
              <RefreshCw size={14} className={isRetryingMemberLimit ? 'animate-spin' : ''} />
              <span>Limite indisponível</span>
            </button>
          )}
        </div>
      )}

      {user && (
        <Link
          href="/settings?tab=payment"
          onClick={onNavigate}
          className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
            isFreePlan
              ? 'bg-emerald-400/15 text-emerald-100 border border-emerald-300/25 hover:bg-emerald-400/25'
              : 'bg-sky-400/15 text-sky-100 border border-sky-300/25 hover:bg-sky-400/25'
          }`}
        >
          {isFreePlan ? <Gift size={12} /> : <Crown size={12} />}
          <span>{isFreePlan ? 'Versão Gratuita' : 'Versão PRO'}</span>
        </Link>
      )}

      <div className="px-1 pt-0.5">
        <p
          className="text-xs text-white/70 truncate"
          title={session?.user?.email || undefined}
        >
          {session?.user?.email || ''}
        </p>
        {currentRole && (
          <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wide text-white/50">
            {roleLabel(currentRole)}
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={() => void handleLogout()}
        className="flex w-full items-center justify-center gap-2 min-h-11 rounded-lg border border-white/20 px-3 text-sm font-medium text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 transition-colors"
        aria-label="Sair da conta"
      >
        <LogOut size={16} />
        <span>Sair</span>
      </button>
    </div>
  );
}
