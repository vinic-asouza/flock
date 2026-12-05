'use client';

import { createPortal } from 'react-dom';
import { useEffect, useLayoutEffect, useRef, useState, useCallback } from 'react';
import { ArrowUpDown, ChevronDown } from 'lucide-react';
import { GroupFilters, GroupSorting } from '@/types';

const statusLabels: Record<GroupFilters['status'], string> = {
  active: 'Ativo',
  inactive: 'Inativo',
  all: 'Todos',
};

const SORT_LABELS: Record<GroupSorting['sort_by'], string> = {
  name: 'Nome',
  created_at: 'Data de Criação',
  updated_at: 'Data de Atualização',
  status: 'Status',
};

interface GroupFiltersBarProps {
  filters: GroupFilters;
  onChange: (changes: Partial<GroupFilters>) => void;
  sorting: GroupSorting;
  onSortingChange: (sorting: GroupSorting) => void;
}

export function GroupFiltersBar({ filters, onChange, sorting, onSortingChange }: GroupFiltersBarProps) {
  const [openSelect, setOpenSelect] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const dropdownPortalRef = useRef<HTMLDivElement>(null);
  const statusTriggerRef = useRef<HTMLButtonElement>(null);
  const sortTriggerRef = useRef<HTMLButtonElement>(null);
  const [dropdownPlacement, setDropdownPlacement] = useState<{ top: number; left: number; width: number } | null>(null);

  const activeDropdown = openSelect;
  const triggerRef =
    activeDropdown === 'status'
      ? statusTriggerRef
      : activeDropdown === 'sorting'
        ? sortTriggerRef
        : null;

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

  const handleSortingChange = (sortBy: GroupSorting['sort_by'], sortOrder: 'asc' | 'desc') => {
    onSortingChange({ sort_by: sortBy, sort_order: sortOrder });
    setOpenSelect(null);
  };

  const getOrderHint = (field: GroupSorting['sort_by'], order: 'asc' | 'desc') => {
    if (field === 'name') {
      return order === 'asc' ? 'A-Z' : 'Z-A';
    }
    if (field === 'status') {
      return order === 'asc' ? 'Inativo→Ativo' : 'Ativo→Inativo';
    }
    return order === 'asc' ? 'Antiga' : 'Recente';
  };

  return (
    <div ref={containerRef} className="flex w-full flex-col gap-2 overflow-visible sm:w-auto sm:flex-row sm:flex-wrap sm:items-end">
      <div className="flex w-full min-w-0 flex-col gap-1 overflow-visible sm:w-auto sm:min-w-[9rem]">
        <label className="block text-xs font-medium text-muted">Status</label>
        <div className="relative overflow-visible">
          <button
            ref={statusTriggerRef}
            type="button"
            onClick={() => handleToggle('status')}
            className="inline-flex h-11 min-h-11 w-full min-w-0 items-center justify-between rounded-lg border border-primary/10 bg-white px-3 pr-10 text-sm text-brand-700 transition-colors hover:border-primary/15 hover:bg-accent-50 cursor-pointer"
          >
            <span>{statusLabels[filters.status]}</span>
            <ChevronDown
              size={16}
              className={`absolute right-3 top-1/2 -translate-y-1/2 text-brand-500 pointer-events-none transition-transform duration-200 ${openSelect === 'status' ? 'rotate-180' : ''}`}
            />
          </button>
        </div>
      </div>

      <div className="flex w-full min-w-0 flex-col gap-1 overflow-visible sm:w-auto sm:min-w-[10rem]">
        <label className="block text-xs font-medium text-muted">Ordenar por</label>
        <div className="relative overflow-visible">
          <button
            ref={sortTriggerRef}
            type="button"
            onClick={() => handleToggle('sorting')}
            className="inline-flex h-11 min-h-11 w-full min-w-0 items-center justify-between rounded-lg border border-primary/10 bg-white px-3 pr-10 text-sm text-brand-700 transition-colors hover:border-primary/15 hover:bg-accent-50 cursor-pointer"
          >
            <span className="inline-flex items-center gap-2 min-w-0 truncate">
              <ArrowUpDown size={16} className="shrink-0" />
              <span className="truncate">{SORT_LABELS[sorting.sort_by]}</span>
            </span>
            <ChevronDown
              size={16}
              className={`absolute right-3 top-1/2 -translate-y-1/2 text-brand-500 pointer-events-none transition-transform duration-200 ${openSelect === 'sorting' ? 'rotate-180' : ''}`}
            />
          </button>
        </div>
      </div>

      {dropdownPlacement &&
        activeDropdown &&
        typeof document !== 'undefined' &&
        createPortal(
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
                {(['active', 'inactive', 'all'] as const).map(option => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => {
                      onChange({ status: option });
                      setOpenSelect(null);
                    }}
                    className={`min-h-11 w-full px-3 py-2 text-left text-sm hover:bg-accent-50 ${filters.status === option ? 'bg-canvas text-foreground' : 'text-brand-700'}`}
                  >
                    {statusLabels[option]}
                  </button>
                ))}
              </>
            )}
            {activeDropdown === 'sorting' && (
              <>
                {(Object.keys(SORT_LABELS) as GroupSorting['sort_by'][]).map(field => {
                  const defaultOrderForField = (f: GroupSorting['sort_by']): 'asc' | 'desc' => {
                    if (f === 'name') return 'asc';
                    if (f === 'status') return 'desc'; // Ativo → Inativo
                    return 'desc'; // datas: Recente primeiro
                  };
                  const nextOrder =
                    sorting.sort_by === field
                      ? sorting.sort_order === 'desc'
                        ? 'asc'
                        : 'desc'
                      : defaultOrderForField(field);
                  return (
                    <button
                      key={field}
                      type="button"
                      onClick={() => handleSortingChange(field, nextOrder)}
                      className={`flex min-h-11 w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-accent-50 ${sorting.sort_by === field ? 'bg-canvas text-foreground' : 'text-brand-700'}`}
                    >
                      <span>{SORT_LABELS[field]}</span>
                      {sorting.sort_by === field && (
                        <span className="text-xs text-muted">{getOrderHint(field, sorting.sort_order)}</span>
                      )}
                    </button>
                  );
                })}
              </>
            )}
          </div>,
          document.body
        )}
    </div>
  );
}
