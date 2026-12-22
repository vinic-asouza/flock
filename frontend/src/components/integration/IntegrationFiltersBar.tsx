'use client';

import { createPortal } from 'react-dom';
import { useEffect, useLayoutEffect, useRef, useState, useCallback } from 'react';
import { ChevronDown } from 'lucide-react';
import { IntegrationFilters } from '@/types';

interface IntegrationFiltersBarProps {
  filters: IntegrationFilters;
  onChange: (changes: Partial<IntegrationFilters>) => void;
}

const statusLabels: Record<NonNullable<IntegrationFilters['status']>, string> = {
  todos: 'Todos',
  em_progresso: 'Em progresso',
  integrado: 'Integrado',
  descartado: 'Descartado'
};

const statusOptions: Array<NonNullable<IntegrationFilters['status']>> = [
  'todos',
  'em_progresso',
  'integrado',
  'descartado'
];

export function IntegrationFiltersBar({
  filters,
  onChange,
}: IntegrationFiltersBarProps) {
  const [openSelect, setOpenSelect] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const dropdownPortalRef = useRef<HTMLDivElement>(null);
  const statusTriggerRef = useRef<HTMLButtonElement>(null);
  const [dropdownPlacement, setDropdownPlacement] = useState<{ top: number; left: number; width: number } | null>(null);

  const activeDropdown = openSelect;
  const triggerRef = activeDropdown === 'status' ? statusTriggerRef : null;

  const updateDropdownPlacement = useCallback(() => {
    if (!activeDropdown || !triggerRef?.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const width = 192;
    setDropdownPlacement({
      top: rect.bottom + 4,
      left: rect.right - width,
      width,
    });
  }, [activeDropdown, triggerRef]);

  useLayoutEffect(() => {
    if (!activeDropdown || !triggerRef?.current) {
      setDropdownPlacement(null);
      return;
    }
    updateDropdownPlacement();
  }, [activeDropdown, openSelect, triggerRef, updateDropdownPlacement]);

  useEffect(() => {
    if (!activeDropdown) return;
    window.addEventListener('scroll', updateDropdownPlacement, true);
    window.addEventListener('resize', updateDropdownPlacement);
    return () => {
      window.removeEventListener('scroll', updateDropdownPlacement, true);
      window.removeEventListener('resize', updateDropdownPlacement);
    };
  }, [activeDropdown, updateDropdownPlacement]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (containerRef.current?.contains(target) || dropdownPortalRef.current?.contains(target)) return;
      setOpenSelect(null);
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleToggle = (key: string) => {
    setOpenSelect(prev => (prev === key ? null : key));
  };

  const currentStatus = filters.status ?? 'todos';

  return (
    <div ref={containerRef} className="flex flex-col gap-2 w-full min-w-0 sm:flex-row sm:flex-wrap sm:items-end overflow-visible">
      <div className="flex flex-col gap-1 w-full min-w-0 sm:w-auto sm:min-w-[10rem] overflow-visible">
        <label className="block text-xs font-medium text-muted">Status</label>
        <div className="relative overflow-visible">
          <button
            ref={statusTriggerRef}
            type="button"
            onClick={() => handleToggle('status')}
            className="h-11 inline-flex items-center justify-between w-full min-w-0 px-3 pr-10 border border-primary/10 rounded-lg bg-white text-brand-700 text-sm hover:bg-accent-50 hover:border-primary/15 transition-colors cursor-pointer"
          >
            <span className="truncate">{statusLabels[currentStatus]}</span>
            <ChevronDown
              size={16}
              className={`absolute right-3 top-1/2 -translate-y-1/2 text-brand-500 pointer-events-none transition-transform duration-200 ${openSelect === 'status' ? 'rotate-180' : ''}`}
            />
          </button>
        </div>
      </div>

      {dropdownPlacement && activeDropdown && typeof document !== 'undefined' && createPortal(
        <div
          ref={dropdownPortalRef}
          className="bg-white border border-primary/10 rounded-lg shadow-sm py-1 min-w-[12rem] max-h-[min(20rem,80vh)] overflow-y-auto"
          style={{
            position: 'fixed',
            top: dropdownPlacement.top,
            left: dropdownPlacement.left,
            width: dropdownPlacement.width,
            zIndex: 9999,
          }}
        >
          {activeDropdown === 'status' && (
            <>
              {statusOptions.map(option => (
                <button
                  key={option}
                  type="button"
                  onClick={() => {
                    onChange({ status: option });
                    setOpenSelect(null);
                  }}
                  className={`w-full min-h-11 px-3 py-2 text-left text-sm hover:bg-accent-50 ${currentStatus === option ? 'bg-canvas text-foreground' : 'text-brand-700'}`}
                >
                  {statusLabels[option]}
                </button>
              ))}
            </>
          )}
        </div>,
        document.body
      )}
    </div>
  );
}
