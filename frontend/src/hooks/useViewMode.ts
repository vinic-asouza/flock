'use client';

import { useState, useEffect } from 'react';
import { ViewMode } from '@/components/members/ViewModeSelector';

const DEFAULT_STORAGE_KEY = 'flock_member_view_mode';

type UseViewModeOptions = {
  storageKey?: string;
};

export function useViewMode(
  initialMode: ViewMode = 'list',
  options: UseViewModeOptions = {}
) {
  const storageKey = options.storageKey ?? DEFAULT_STORAGE_KEY;
  const [viewMode, setViewMode] = useState<ViewMode>(initialMode);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    try {
      const savedMode = localStorage.getItem(storageKey) as ViewMode | null;
      if (savedMode === 'list' || savedMode === 'card') {
        setViewMode(savedMode);
      }
    } catch {
      // Silenciar erro - não crítico, apenas preferência de UI
    } finally {
      setIsLoaded(true);
    }
  }, [storageKey]);

  const handleSetViewMode = (mode: ViewMode) => {
    setViewMode(mode);
    try {
      localStorage.setItem(storageKey, mode);
    } catch {
      // Silenciar erro - não crítico, apenas preferência de UI
    }
  };

  return {
    viewMode,
    setViewMode: handleSetViewMode,
    isLoaded,
  };
}
