'use client';

import { useMemo } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ActiveViewStickyBar, type ViewMode } from '@/components/reports/ActiveViewStickyBar';

export function useTeachingViewParams() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const view: ViewMode =
    searchParams.get('view') === 'congregation' ? 'congregation' : 'all';
  const congregationId = searchParams.get('congregationId') || undefined;

  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    if (view === 'congregation') {
      params.set('view', 'congregation');
      if (congregationId) params.set('congregationId', congregationId);
    } else {
      params.set('view', 'all');
    }
    const qs = params.toString();
    return qs ? `?${qs}` : '';
  }, [view, congregationId]);

  const setView = (nextView: ViewMode, nextId?: string) => {
    const params = new URLSearchParams();
    if (nextView === 'congregation') {
      params.set('view', 'congregation');
      if (nextId) params.set('congregationId', nextId);
    } else {
      params.set('view', 'all');
    }
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
  };

  return { view, congregationId, queryString, setView };
}

export function TeachingViewSelector() {
  const { view, congregationId, setView } = useTeachingViewParams();
  return (
    <ActiveViewStickyBar
      viewMode={view}
      selectedCongregationId={congregationId}
      onScopeChange={setView}
      hideWhenSingleCongregation
    />
  );
}
