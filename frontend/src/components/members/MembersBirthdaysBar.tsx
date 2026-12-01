'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Cake, ChevronLeft, ChevronRight, Eye } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { apiService } from '@/services/api';
import { BirthdaysModal, type Birthday } from '@/components/members/BirthdaysModal';

interface MembersBirthdaysBarProps {
  congregationId: string;
  onOpenMember: (id: string, name: string) => void;
}

function monthLabel(month: number, year: number) {
  const name = format(new Date(year, month - 1, 1), 'MMMM', { locale: ptBR });
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${year}`;
}

export function MembersBirthdaysBar({ congregationId, onOpenMember }: MembersBirthdaysBarProps) {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [count, setCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [birthdays, setBirthdays] = useState<Birthday[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState(false);

  const query = useCallback(() => {
    const params: { month: number; year: number; congregation_id?: string } = { month, year };
    if (congregationId) params.congregation_id = congregationId;
    return params;
  }, [month, year, congregationId]);

  const countRequest = useRef(0);
  const listRequest = useRef(0);

  const loadCount = useCallback(async () => {
    const requestId = ++countRequest.current;
    setLoading(true);
    setError(false);
    try {
      const data = await apiService.getBirthdaysCount(query());
      if (requestId !== countRequest.current) return;
      setCount(typeof data?.count === 'number' ? data.count : 0);
    } catch {
      if (requestId !== countRequest.current) return;
      setCount(null);
      setError(true);
    } finally {
      if (requestId === countRequest.current) setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    void loadCount();
  }, [loadCount]);

  useEffect(() => {
    const handleMemberUpdate = () => {
      void loadCount();
    };
    window.addEventListener('memberUpdated', handleMemberUpdate);
    return () => window.removeEventListener('memberUpdated', handleMemberUpdate);
  }, [loadCount]);

  const loadList = useCallback(async () => {
    const requestId = ++listRequest.current;
    setModalOpen(true);
    setListLoading(true);
    setListError(false);
    try {
      const response = await apiService.getBirthdaysList(query());
      if (requestId !== listRequest.current) return;
      setBirthdays(response.data || []);
    } catch {
      if (requestId !== listRequest.current) return;
      setBirthdays([]);
      setListError(true);
    } finally {
      if (requestId === listRequest.current) setListLoading(false);
    }
  }, [query]);

  const shiftMonth = (delta: number) => {
    const next = new Date(year, month - 1 + delta, 1);
    setMonth(next.getMonth() + 1);
    setYear(next.getFullYear());
  };

  const showVer = !loading && !error && (count ?? 0) > 0;

  return (
    <>
      <section
        aria-label="Aniversariantes do mês"
        className="bg-accent-50 rounded-xl border border-accent-500/20 px-3 py-2 sm:px-4"
      >
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-2 min-w-0 flex-wrap" aria-live="polite">
            <div className="p-1 rounded-lg bg-accent-100 shrink-0" aria-hidden>
              <Cake size={18} className="text-accent-600" />
            </div>
            <span className="text-sm font-medium text-primary whitespace-nowrap">Aniversariantes do mês:</span>
            {loading ? (
              <span className="inline-block h-4 w-6 rounded bg-primary/10 animate-pulse shrink-0" aria-hidden />
            ) : (
              <span className="text-sm font-bold text-primary tabular-nums leading-none shrink-0">
                {error ? '—' : (count ?? 0).toLocaleString('pt-BR')}
              </span>
            )}
            {!loading && error && (
              <span className="text-xs text-amber-700 whitespace-nowrap">Falha ao carregar</span>
            )}
            {!loading && !error && count === 0 && (
              <span className="text-xs text-muted whitespace-nowrap">Nenhum neste mês</span>
            )}
            {showVer && (
              <button
                type="button"
                onClick={() => void loadList()}
                className="h-7 px-2.5 text-xs font-medium text-accent-600 bg-accent-100 hover:bg-accent-500/20 rounded inline-flex items-center gap-1 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500"
                aria-label="Ver aniversariantes"
                title="Ver aniversariantes"
              >
                <Eye size={12} aria-hidden />
                Ver
              </button>
            )}
            {!loading && error && (
              <button
                type="button"
                onClick={() => void loadCount()}
                className="min-h-11 px-3 text-xs font-medium text-amber-800 bg-amber-100 hover:bg-amber-200 rounded shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500"
              >
                Tentar
              </button>
            )}
          </div>

          <div className="flex items-center justify-center gap-1 md:ml-auto md:justify-end shrink-0">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-accent-500/20 bg-accent-100 text-brand-700 hover:bg-accent-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500"
              aria-label="Mês anterior"
            >
              <ChevronLeft size={20} />
            </button>
            <span className="min-w-[7.75rem] text-center text-xs sm:text-sm font-medium text-primary whitespace-nowrap">
              {monthLabel(month, year)}
            </span>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-accent-500/20 bg-accent-100 text-brand-700 hover:bg-accent-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500"
              aria-label="Próximo mês"
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </div>
      </section>

      <BirthdaysModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        birthdays={birthdays}
        loading={listLoading}
        error={listError}
        onRetry={() => void loadList()}
        onOpenMember={(id, name) => {
          setModalOpen(false);
          onOpenMember(id, name);
        }}
        month={month}
        year={year}
      />
    </>
  );
}
