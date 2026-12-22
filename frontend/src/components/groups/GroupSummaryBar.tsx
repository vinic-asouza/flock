'use client';

import type { ReactNode } from 'react';
import { Group } from '@/types';
import { Download, RefreshCcw } from 'lucide-react';
import { Spinner } from '@/components/ui/Spinner';

interface GroupSummaryBarProps {
  congregationId: string;
  groups: Group[];
  onRefreshClick?: () => void;
  onExportClick?: () => void;
  exporting?: boolean;
  exportDisabled?: boolean;
  viewModeSelector?: ReactNode;
}

function MetricBadge({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full bg-accent-50 px-2.5 py-1 text-xs font-medium text-brand-700 ring-1 ring-inset ring-primary/10">
      {children}
    </span>
  );
}

export function GroupSummaryBar({
  groups,
  onRefreshClick,
  onExportClick,
  exporting,
  exportDisabled,
  viewModeSelector,
}: GroupSummaryBarProps) {
  const totalGroups = groups.length;
  const totalMembers = groups.reduce((sum, g) => sum + (g.memberCount ?? 0), 0);
  const emptyCount = groups.filter((g) => (g.memberCount ?? 0) === 0).length;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <MetricBadge>
          {totalGroups} ministério{totalGroups !== 1 ? 's' : ''}
        </MetricBadge>
        <MetricBadge>
          {totalMembers === 0
            ? 'Nenhum membro'
            : `${totalMembers} membro${totalMembers !== 1 ? 's' : ''}`}
        </MetricBadge>
        <MetricBadge>
          {emptyCount} vazio{emptyCount !== 1 ? 's' : ''}
        </MetricBadge>
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        {onRefreshClick ? (
          <button
            type="button"
            onClick={onRefreshClick}
            className="inline-flex min-h-9 items-center justify-center gap-1 rounded bg-white px-3 py-1.5 text-xs font-medium text-brand-700 shadow-sm transition-colors hover:bg-accent-50"
          >
            <RefreshCcw size={12} />
            Atualizar
          </button>
        ) : null}
        {onExportClick ? (
          <button
            type="button"
            onClick={onExportClick}
            disabled={exporting || exportDisabled}
            title={exportDisabled ? 'Não há ministérios para exportar' : undefined}
            className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded bg-primary px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-brand-900 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {exporting ? <Spinner size={14} /> : <Download size={14} />}
            <span className="sm:hidden">PDF</span>
            <span className="hidden sm:inline">Exportar PDF</span>
          </button>
        ) : null}
        {viewModeSelector}
      </div>
    </div>
  );
}
