'use client';

import { Users, UserCheck, UserX, UserPlus, TrendingUp } from 'lucide-react';
import { MemberReportsSummary } from '@/types';
import { useCountUp } from '@/hooks/useCountUp';
import { useInView } from '@/hooks/useInView';

function MetricValue({ value, enabled }: { value: number; enabled: boolean }) {
  const n = useCountUp(value, { durationMs: 420, enabled });
  return <span>{n.toLocaleString('pt-BR')}</span>;
}

interface SummaryCardsProps {
  data: MemberReportsSummary;
  loading?: boolean;
  integrationInProgress?: number;
  integrationUnavailable?: boolean;
  integrationErrorMessage?: string;
}

export function SummaryCards({
  data,
  loading = false,
  integrationInProgress = 0,
  integrationUnavailable = false,
  integrationErrorMessage,
}: SummaryCardsProps) {
  const { ref: inViewRef, inView } = useInView();
  const currentYear = new Date().getFullYear();

  const cards = [
    {
      title: 'Membros Ativos',
      value: data.activeMembers,
      percentage: data.activePercentage,
      icon: UserCheck,
      iconBg: 'bg-gradient-to-br from-emerald-50 to-emerald-100/80',
      iconColor: 'text-emerald-700',
    },
    {
      title: 'Membros Inativos',
      value: data.inactiveMembers,
      icon: UserX,
      iconBg: 'bg-gradient-to-br from-red-50 to-red-100/70',
      iconColor: 'text-danger',
    },
    {
      title: 'Histórico',
      value: data.totalMembers,
      icon: Users,
      iconBg: 'bg-gradient-to-br from-accent-50 to-accent-100',
      iconColor: 'text-accent-500',
    },
    {
      title: 'Novos Membros',
      subtitle: `No ano atual: ${currentYear}`,
      value: data.recentMembers,
      icon: UserPlus,
      iconBg: 'bg-gradient-to-br from-accent-50 to-accent-100',
      iconColor: 'text-accent-600',
    },
    {
      title: 'Em Integração',
      subtitle: integrationUnavailable ? 'Dados indisponíveis' : 'Processo ativo',
      value: integrationInProgress,
      hideNumericWhenUnavailable: true,
      icon: TrendingUp,
      iconBg: 'bg-gradient-to-br from-accent-50 to-accent-100',
      iconColor: 'text-primary',
    },
  ];

  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, index) => (
          <div
            key={index}
            className="animate-pulse rounded-xl border border-primary/10 bg-white p-4 shadow-none"
          >
            <div className="flex h-full flex-col">
              <div className="mb-3 flex items-start justify-between">
                <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-accent-50 to-accent-100" />
                <div className="h-3 w-6 rounded bg-accent-50" />
              </div>
              <div className="flex-1 space-y-2">
                <div className="h-4 w-20 rounded bg-accent-50" />
                <div className="h-6 w-16 rounded bg-accent-100" />
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      ref={inViewRef}
      className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-5"
    >
      {cards.map((card, index) => {
        const Icon = card.icon;
        return (
          <div
            key={index}
            className="rounded-xl border border-primary/10 bg-white p-4 shadow-none"
          >
            <div className="flex h-full flex-col">
              <div className="mb-3 flex items-start justify-between">
                <div className={`rounded-lg p-2 ${card.iconBg}`}>
                  <Icon size={18} className={card.iconColor} />
                </div>
                {card.percentage !== undefined && (
                  <span className="rounded-full bg-accent-50 px-2 py-0.5 text-xs font-medium text-accent-600">
                    {card.percentage}%
                  </span>
                )}
              </div>

              <div className="flex-1">
                <h3 className="mb-1 text-sm font-medium text-muted">{card.title}</h3>
                {card.subtitle && <p className="mb-2 text-xs text-muted">{card.subtitle}</p>}
                {card.title === 'Em Integração' &&
                  integrationUnavailable &&
                  integrationErrorMessage && (
                    <p className="mb-2 line-clamp-2 text-xs text-amber-700">
                      {integrationErrorMessage}
                    </p>
                  )}
                <div className="flex items-baseline gap-1">
                  {'hideNumericWhenUnavailable' in card &&
                  card.hideNumericWhenUnavailable &&
                  integrationUnavailable ? (
                    <span className="text-xl font-semibold leading-none text-amber-700">—</span>
                  ) : (
                    <span className="text-2xl font-bold leading-none tabular-nums text-primary">
                      <MetricValue value={card.value} enabled={inView} />
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
