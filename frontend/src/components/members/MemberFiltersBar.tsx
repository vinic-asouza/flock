'use client';

import { createPortal } from 'react-dom';
import { ChevronDown, Filter, ArrowUpDown } from 'lucide-react';
import { MemberFilters } from '@/app/(main)/members/page';
import { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { MEMBER_SITUATION_LABELS, MEMBER_SITUATIONS, MemberSituationFilter } from '@/lib/memberSituation';

interface MemberFiltersBarProps {
  filters: MemberFilters;
  onChange: (changes: Partial<MemberFilters>) => void;
  onShowAdvanced: () => void;
  showAdvanced: boolean;
  sorting: {
    sort_by: string;
    sort_order: 'asc' | 'desc';
  };
  onSortingChange: (sorting: { sort_by: string; sort_order: 'asc' | 'desc' }) => void;
}

export function MemberFiltersBar({
  filters,
  onChange,
  onShowAdvanced,
  showAdvanced,
  sorting,
  onSortingChange,
}: MemberFiltersBarProps) {
  const [openSelect, setOpenSelect] = useState<string | null>(null);
  const [showSortingDropdown, setShowSortingDropdown] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const dropdownPortalRef = useRef<HTMLDivElement>(null);
  const statusTriggerRef = useRef<HTMLButtonElement>(null);
  const sortTriggerRef = useRef<HTMLButtonElement>(null);
  const [dropdownPlacement, setDropdownPlacement] = useState<{ top: number; left: number; width: number } | null>(null);

  const activeDropdown = openSelect === 'status' ? 'status' : showSortingDropdown ? 'sorting' : null;
  const triggerRef = activeDropdown === 'status' ? statusTriggerRef : sortTriggerRef;

  const updateDropdownPlacement = useCallback(() => {
    if (!activeDropdown || !triggerRef?.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const width = Math.min(192, Math.max(rect.width, 160));
    const left = Math.min(
      Math.max(8, rect.right - width),
      window.innerWidth - width - 8
    );
    setDropdownPlacement({
      top: rect.bottom + 4,
      left,
      width,
    });
  }, [activeDropdown, triggerRef]);

  useLayoutEffect(() => {
    if (!activeDropdown || !triggerRef.current) {
      setDropdownPlacement(null);
      return;
    }
    updateDropdownPlacement();
  }, [activeDropdown, openSelect, showSortingDropdown, triggerRef, updateDropdownPlacement]);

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
      setShowSortingDropdown(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleSortingChange = (sortBy: string, sortOrder: 'asc' | 'desc') => {
    onSortingChange({ sort_by: sortBy, sort_order: sortOrder });
    setShowSortingDropdown(false);
  };

  const getSortingLabel = () => {
    const labels = {
      name: 'Nome',
      birth: 'Idade',
      baptism_date: 'Data de Batismo',
      admission_date: 'Data de Recebimento',
      created_at: 'Data de Criação'
    };
    return labels[sorting.sort_by as keyof typeof labels] || 'Ordenar';
  };

  return (
    <div ref={containerRef} className="flex flex-wrap gap-2 items-end overflow-visible">
      <div className="flex flex-col gap-1 overflow-visible min-w-[8.5rem] flex-1 sm:flex-initial">
        <label className="block text-xs font-medium text-muted">Situação</label>
        <div className="relative overflow-visible">
          <button
            ref={statusTriggerRef}
            type="button"
            onClick={() => setOpenSelect(openSelect === 'status' ? null : 'status')}
            className="h-11 inline-flex items-center justify-between w-full min-w-0 px-3 pr-10 border border-primary/10 rounded-lg bg-white text-brand-700 text-sm hover:bg-accent-50 hover:border-primary/15 transition-colors cursor-pointer"
          >
            <span>
              {filters.status === 'all'
                ? 'Todos'
                : MEMBER_SITUATION_LABELS[filters.status as keyof typeof MEMBER_SITUATION_LABELS] || 'Ativo'}
            </span>
            <ChevronDown
              size={16}
              className={`absolute right-3 top-1/2 -translate-y-1/2 text-brand-500 pointer-events-none transition-transform duration-200 ${openSelect === 'status' ? 'rotate-180' : ''}`}
            />
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-1 overflow-visible min-w-[9rem] flex-1 sm:flex-initial">
        <label className="block text-xs font-medium text-muted">Ordenar por</label>
        <div className="relative overflow-visible">
          <button
            ref={sortTriggerRef}
            type="button"
            onClick={() => setShowSortingDropdown(!showSortingDropdown)}
            className="h-11 inline-flex items-center gap-2 px-3 border border-primary/10 rounded-lg text-sm font-medium bg-white text-muted hover:bg-accent-50 hover:border-primary/15 transition-colors min-w-0 w-full sm:w-auto"
          >
            <ArrowUpDown size={16} />
            {getSortingLabel()}
            <ChevronDown size={16} className={`transition-transform duration-200 ${showSortingDropdown ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-1 overflow-visible min-w-[9rem] flex-1 sm:flex-initial">
        <label className="block text-xs font-medium text-muted opacity-0 sm:opacity-0">Ações</label>
        <button
          type="button"
          onClick={onShowAdvanced}
          className={`h-11 inline-flex items-center justify-center gap-2 px-3 border border-primary/10 rounded-lg text-sm font-medium bg-white text-muted hover:bg-accent-50 hover:border-primary/15 transition-colors min-w-0 w-full sm:w-auto ${showAdvanced ? 'bg-canvas border-primary/15' : ''}`}
        >
          <Filter size={16} />
          Mais opções
          <ChevronDown size={16} className={`transition-transform duration-200 ${showAdvanced ? 'rotate-180' : ''}`} />
        </button>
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
              {(['all', ...MEMBER_SITUATIONS] as MemberSituationFilter[]).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => { onChange({ status: value }); setOpenSelect(null); }}
                  className={`w-full px-3 py-2 text-left text-sm hover:bg-accent-50 ${filters.status === value ? 'bg-canvas text-foreground' : 'text-brand-700'}`}
                >
                  {value === 'all' ? 'Todos' : MEMBER_SITUATION_LABELS[value]}
                </button>
              ))}
            </>
          )}
          {activeDropdown === 'sorting' && (
            <>
              <button
                type="button"
                onClick={() => handleSortingChange('name', sorting.sort_by === 'name' ? (sorting.sort_order === 'asc' ? 'desc' : 'asc') : 'asc')}
                className={`w-full px-3 py-2 text-left text-sm hover:bg-accent-50 flex items-center justify-between ${sorting.sort_by === 'name' ? 'bg-canvas text-foreground' : 'text-brand-700'}`}
              >
                <span>Nome</span>
                {sorting.sort_by === 'name' && <span className="text-xs text-muted">{sorting.sort_order === 'asc' ? 'A-Z' : 'Z-A'}</span>}
              </button>
              <button
                type="button"
                onClick={() => handleSortingChange('birth', sorting.sort_by === 'birth' ? (sorting.sort_order === 'desc' ? 'asc' : 'desc') : 'desc')}
                className={`w-full px-3 py-2 text-left text-sm hover:bg-accent-50 flex items-center justify-between ${sorting.sort_by === 'birth' ? 'bg-canvas text-foreground' : 'text-brand-700'}`}
              >
                <span>Idade</span>
                {sorting.sort_by === 'birth' && <span className="text-xs text-muted">{sorting.sort_order === 'asc' ? 'Menor' : 'Maior'}</span>}
              </button>
              <button
                type="button"
                onClick={() => handleSortingChange('baptism_date', sorting.sort_by === 'baptism_date' ? (sorting.sort_order === 'desc' ? 'asc' : 'desc') : 'desc')}
                className={`w-full px-3 py-2 text-left text-sm hover:bg-accent-50 flex items-center justify-between ${sorting.sort_by === 'baptism_date' ? 'bg-canvas text-foreground' : 'text-brand-700'}`}
              >
                <span>Data de Batismo</span>
                {sorting.sort_by === 'baptism_date' && <span className="text-xs text-muted">{sorting.sort_order === 'asc' ? 'Antiga' : 'Recente'}</span>}
              </button>
              <button
                type="button"
                onClick={() => handleSortingChange('admission_date', sorting.sort_by === 'admission_date' ? (sorting.sort_order === 'desc' ? 'asc' : 'desc') : 'desc')}
                className={`w-full px-3 py-2 text-left text-sm hover:bg-accent-50 flex items-center justify-between ${sorting.sort_by === 'admission_date' ? 'bg-canvas text-foreground' : 'text-brand-700'}`}
              >
                <span>Data de Recebimento</span>
                {sorting.sort_by === 'admission_date' && <span className="text-xs text-muted">{sorting.sort_order === 'asc' ? 'Antiga' : 'Recente'}</span>}
              </button>
              <button
                type="button"
                onClick={() => handleSortingChange('created_at', sorting.sort_by === 'created_at' ? (sorting.sort_order === 'desc' ? 'asc' : 'desc') : 'desc')}
                className={`w-full px-3 py-2 text-left text-sm hover:bg-accent-50 flex items-center justify-between ${sorting.sort_by === 'created_at' ? 'bg-canvas text-foreground' : 'text-brand-700'}`}
              >
                <span>Data de Criação</span>
                {sorting.sort_by === 'created_at' && <span className="text-xs text-muted">{sorting.sort_order === 'asc' ? 'Antiga' : 'Recente'}</span>}
              </button>
            </>
          )}
        </div>,
        document.body
      )}
    </div>
  );
}
