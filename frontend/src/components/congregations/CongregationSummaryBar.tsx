'use client';

import type { ReactNode } from 'react';
import { Congregation } from '@/types/congregation';
import { Download, RefreshCcw } from 'lucide-react';
import { Spinner } from '@/components/ui/Spinner';

interface CongregationSummaryBarProps {
  congregations: Congregation[];
  onExportClick?: () => void;
  onRefreshClick?: () => void;
  exporting?: boolean;
  viewModeSelector?: ReactNode;
}

function MetricBadge({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full bg-accent-50 px-2.5 py-1 text-xs font-medium text-brand-700 ring-1 ring-inset ring-primary/10">
      {children}
    </span>
  );
}

export function CongregationSummaryBar({
  congregations,
  onExportClick,
  onRefreshClick,
  exporting,
  viewModeSelector,
}: CongregationSummaryBarProps) {
  const totalCongregations = congregations.length;
  const totalMembers = congregations.reduce((sum, c) => sum + (c.activeMembersCount ?? 0), 0);

  return (
    <div className="mb-2 flex min-w-0 flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <MetricBadge>
          {totalCongregations} {totalCongregations === 1 ? 'congregação' : 'congregações'}
        </MetricBadge>
        <MetricBadge>
          {totalMembers === 0
            ? 'Nenhum membro'
            : `${totalMembers} membro${totalMembers !== 1 ? 's' : ''}`}
        </MetricBadge>
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        {onRefreshClick ? (
          <button
            type="button"
            onClick={onRefreshClick}
            className="inline-flex min-h-11 items-center justify-center gap-1 rounded bg-white px-3 py-2 text-sm font-medium text-brand-700 shadow-sm transition-colors hover:bg-accent-50"
          >
            <RefreshCcw size={12} className="shrink-0" />
            Atualizar
          </button>
        ) : null}
        {onExportClick ? (
          <button
            type="button"
            onClick={onExportClick}
            disabled={exporting}
            className="inline-flex min-h-11 items-center justify-center gap-1 rounded bg-primary px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-900 disabled:opacity-60"
          >
            {exporting ? (
              <Spinner size={12} className="shrink-0" />
            ) : (
              <Download size={12} className="shrink-0" />
            )}
            <span className="hidden sm:inline">Exportar PDF</span>
            <span className="sm:hidden">PDF</span>
          </button>
        ) : null}
        {viewModeSelector}
      </div>
    </div>
  );
}
