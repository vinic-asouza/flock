'use client';

import Link from 'next/link';
import { AlertCircle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useMemberLimit } from '@/hooks/useMemberLimit';

/**
 * Faixa crítica no topo do main (past_due ou limite 100%).
 * Avisos ≥80% ficam como chips na sidebar.
 */
export function AppAlertStrip() {
  const { user } = useAuth();
  const { memberLimit } = useMemberLimit();

  const isPastDue = user?.subscription_status === 'past_due';
  const limitReached =
    memberLimit &&
    memberLimit.limit != null &&
    memberLimit.limit !== Infinity &&
    memberLimit.percentage >= 100;

  if (!isPastDue && !limitReached) return null;

  return (
    <div className="shrink-0 space-y-0">
      {isPastDue && (
        <Link
          href="/settings?tab=payment"
          className="flex items-center gap-2 px-4 sm:px-6 md:px-10 py-2.5 text-sm font-medium bg-yellow-50 text-yellow-900 border-b border-yellow-200 hover:bg-yellow-100"
        >
          <AlertCircle size={16} className="text-yellow-600 shrink-0" />
          <span>Pagamento pendente — atualizar plano</span>
        </Link>
      )}
      {limitReached && memberLimit && (
        <Link
          href="/settings?tab=payment"
          className="flex items-center gap-2 px-4 sm:px-6 md:px-10 py-2.5 text-sm font-medium bg-red-50 text-red-800 border-b border-red-200 hover:bg-red-100"
        >
          <AlertCircle size={16} className="text-red-600 shrink-0" />
          <span>
            Limite de membros atingido ({memberLimit.limit}). Atualize seu plano.
          </span>
        </Link>
      )}
    </div>
  );
}
