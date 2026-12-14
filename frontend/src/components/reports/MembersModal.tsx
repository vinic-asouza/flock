'use client';

import { useState, useEffect, useRef } from 'react';
import { Users, ChevronLeft, ChevronRight, Download } from 'lucide-react';
import { Spinner } from '@/components/ui/Spinner';
import { Modal } from '@/components/ui/Modal';
import { MemberCardCompact } from '@/components/reports/MemberCardCompact';
import { ExportMembersModal } from '@/components/members/ExportMembersModal';
import { getStackedListPosition } from '@/lib/stackedListPosition';
import { apiService, formatApiError } from '@/services/api';
import { formatDateForFilename } from '@/utils';
import toast from 'react-hot-toast';

export type MembersModalListPayload = {
  activeTab: string;
  members: { id: string; [key: string]: unknown }[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
  } | null;
};

export async function prefetchMembersModalFirstTab(args: {
  tabs: { value: string }[];
  filterKey: string;
  viewMode?: 'all' | 'congregation';
  selectedCongregationId?: string;
  itemsPerPage?: number;
  customParamsBuilder?: (
    tabValue: string,
  ) => Record<string, string | number | boolean | null | undefined>;
}): Promise<MembersModalListPayload> {
  const firstTab = args.tabs[0]?.value;
  if (!firstTab) {
    return { activeTab: '', members: [], pagination: null };
  }
  const params: Record<string, string | number | boolean | null | undefined> = {
    page: 1,
    limit: args.itemsPerPage ?? 10,
    active: true,
  };
  if (args.customParamsBuilder) {
    Object.assign(params, args.customParamsBuilder(firstTab));
  } else {
    params[args.filterKey] = firstTab;
  }
  if (args.viewMode === 'congregation' && args.selectedCongregationId) {
    params.congregation_id = args.selectedCongregationId;
  }
  const response = await apiService.listMembers(params);
  return {
    activeTab: firstTab,
    members: response.data || [],
    pagination: response.pagination || null,
  };
}

interface MembersModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  icon: React.ReactNode;
  tabs: { label: string; value: string; count: number; color: string }[];
  filterKey: string; // 'gender', 'marital_status', 'age_range', etc.
  viewMode?: 'all' | 'congregation';
  selectedCongregationId?: string;
  itemsPerPage?: number;
  sideLayout?: boolean; // Para modais com muitas tabs (ex: faixa etária)
  // Função opcional para transformar o valor da tab em parâmetros customizados da API
  customParamsBuilder?: (tabValue: string) => Record<string, string | number | boolean | null | undefined>;
  /** Prefetched first-tab list (LOAD-008). */
  initialPayload?: MembersModalListPayload | null;
}

export function MembersModal({
  isOpen,
  onClose,
  title,
  icon,
  tabs,
  filterKey,
  viewMode = 'all',
  selectedCongregationId,
  itemsPerPage = 10,
  sideLayout = false,
  customParamsBuilder,
  initialPayload = null,
}: MembersModalProps) {
  const [activeTab, setActiveTab] = useState<string>('');
  const [members, setMembers] = useState<{ id: string; [key: string]: unknown }[]>([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState<{
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
  } | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [showExportModal, setShowExportModal] = useState(false);
  const skipNextFetchRef = useRef(false);

  useEffect(() => {
    if (!isOpen) {
      setActiveTab('');
      setMembers([]);
      setPagination(null);
      setCurrentPage(1);
      skipNextFetchRef.current = false;
      return;
    }
    if (initialPayload) {
      setActiveTab(initialPayload.activeTab);
      setMembers(initialPayload.members);
      setPagination(initialPayload.pagination);
      setCurrentPage(1);
      setLoading(false);
      skipNextFetchRef.current = true;
      return;
    }
    setActiveTab((prev) => prev || tabs[0]?.value || '');
  }, [isOpen, initialPayload, tabs]);

  useEffect(() => {
    if (!isOpen || !activeTab) return;
    if (skipNextFetchRef.current) {
      skipNextFetchRef.current = false;
      return;
    }
    fetchMembers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, activeTab, currentPage, viewMode, selectedCongregationId]);

  useEffect(() => {
    if (activeTab && !skipNextFetchRef.current) {
      setCurrentPage(1);
    }
  }, [activeTab]);

  const fetchMembers = async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number | boolean | null | undefined> = {
        page: currentPage,
        limit: itemsPerPage,
        active: true,
      };

      if (customParamsBuilder) {
        Object.assign(params, customParamsBuilder(activeTab));
      } else {
        params[filterKey] = activeTab;
      }

      if (viewMode === 'congregation' && selectedCongregationId) {
        params.congregation_id = selectedCongregationId;
      }

      const response = await apiService.listMembers(params);
      setMembers(response.data || []);
      setPagination(response.pagination || null);
    } catch (error) {
      toast.error(formatApiError(error));
      setMembers([]);
      setPagination(null);
    } finally {
      setLoading(false);
    }
  };

  const handleExport = async (selectedFields: string[]) => {
    try {
      const filters: Record<string, string | number | boolean | null | undefined> = {
        status: 'active',
      };

      if (customParamsBuilder) {
        Object.assign(filters, customParamsBuilder(activeTab));
      } else {
        filters[filterKey] = activeTab;
      }

      if (viewMode === 'congregation' && selectedCongregationId) {
        filters.congregation_id = selectedCongregationId;
      }

      const blob = await apiService.exportMembersList(filters, selectedFields);

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const tabLabel = tabs.find((t) => t.value === activeTab)?.label || activeTab;
      link.download = `membros-${tabLabel.toLowerCase().replace(/\s+/g, '-')}-${formatDateForFilename()}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      toast.success('PDF exportado com sucesso!');
    } catch (error) {
      toast.error(formatApiError(error));
    }
  };

  const renderPagination = () =>
    pagination && pagination.totalPages > 1 ? (
      <div className="mt-4 pt-4 border-t border-gray-200 flex-shrink-0">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs sm:text-sm text-gray-600">
            Mostrando {(currentPage - 1) * itemsPerPage + 1} a{' '}
            {Math.min(currentPage * itemsPerPage, pagination.total)} de {pagination.total} membro(s)
          </div>
          <div className="flex items-center gap-1 self-end sm:self-auto">
            <button
              onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
              className="inline-flex items-center justify-center min-h-11 min-w-11 text-sm font-medium rounded-lg border border-gray-300 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed disabled:border-gray-200 touch-manipulation transition-colors"
              title="Página anterior"
            >
              <ChevronLeft size={16} className="text-gray-600" />
            </button>
            <div className="flex items-center gap-1 px-2">
              <span className="text-sm text-gray-700 font-medium">{currentPage}</span>
              <span className="text-sm text-gray-400">de</span>
              <span className="text-sm text-gray-700 font-medium">{pagination.totalPages}</span>
            </div>
            <button
              onClick={() => setCurrentPage((prev) => Math.min(pagination.totalPages, prev + 1))}
              disabled={currentPage === pagination.totalPages}
              className="inline-flex items-center justify-center min-h-11 min-w-11 text-sm font-medium rounded-lg border border-gray-300 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed disabled:border-gray-200 touch-manipulation transition-colors"
              title="Próxima página"
            >
              <ChevronRight size={16} className="text-gray-600" />
            </button>
          </div>
        </div>
      </div>
    ) : null;

  const renderMembersList = () =>
    loading ? (
      <div className="flex items-center justify-center flex-1">
        <div className="flex items-center gap-2 text-gray-500">
          <Spinner size={20} />
          Carregando membros...
        </div>
      </div>
    ) : (
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <div className="flex-1 overflow-y-auto min-h-0 overscroll-contain">
          {members.length > 0 ? (
            <div className="flex flex-col">
              {members.map((member, index) => (
                <MemberCardCompact
                  key={member.id}
                  listPosition={getStackedListPosition(index, members.length)}
                  member={member as Parameters<typeof MemberCardCompact>[0]['member']}
                />
              ))}
            </div>
          ) : (
            <div className="flex items-center justify-center flex-1 text-gray-500 py-8">
              <div className="text-center px-2">
                <Users size={48} className="mx-auto mb-2 text-gray-300" />
                <p>Nenhum membro encontrado</p>
                <p className="text-sm text-gray-400">
                  para {tabs.find((t) => t.value === activeTab)?.label || 'esta categoria'}
                </p>
              </div>
            </div>
          )}
        </div>
        {renderPagination()}
      </div>
    );

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={title}
        size={sideLayout ? '2xl' : 'xl'}
        scrollBody={false}
        panelClassName="h-[90dvh] sm:h-[90vh] sm:max-h-[90vh]"
        leading={
          <div className="p-2 rounded-lg bg-gradient-to-br from-accent-50 to-accent-100">{icon}</div>
        }
        headerActions={
          <button
            type="button"
            onClick={() => setShowExportModal(true)}
            className="inline-flex items-center justify-center gap-1.5 min-h-11 px-3 py-2 rounded-md text-sm font-medium touch-manipulation transition-colors bg-primary text-white hover:bg-primary/90"
          >
            <Download size={14} />
            Exportar
          </button>
        }
      >
        {sideLayout ? (
          <div className="flex-1 flex flex-col md:flex-row overflow-hidden min-h-0">
            <div className="w-full md:w-80 border-b md:border-b-0 md:border-r border-gray-200 flex flex-col bg-gray-50 flex-shrink-0 md:h-full max-h-36 md:max-h-none">
              <div className="overflow-x-auto md:overflow-x-visible md:overflow-y-auto md:flex-1 p-3 md:p-4 min-h-0 overscroll-contain">
                <div className="flex md:flex-col gap-2 min-w-max md:min-w-0">
                  {tabs.map((tab) => (
                    <button
                      key={tab.value}
                      onClick={() => setActiveTab(tab.value)}
                      className={`inline-flex md:w-full items-center gap-2 md:gap-3 px-3 md:px-4 py-2.5 min-h-11 text-sm font-medium rounded-lg touch-manipulation transition-colors flex-shrink-0 ${
                        activeTab === tab.value
                          ? 'bg-white text-gray-900 shadow-sm border border-gray-200'
                          : 'text-gray-600 hover:bg-white hover:shadow-sm'
                      }`}
                    >
                      <div
                        className="w-3 h-3 rounded-full flex-shrink-0"
                        style={{ backgroundColor: tab.color }}
                      />
                      <div className="flex-1 text-left min-w-0">
                        <div className="font-medium truncate">{tab.label}</div>
                        <div className="text-xs opacity-75 whitespace-nowrap">
                          {tab.count} membro(s)
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
              <div className="flex-1 overflow-hidden p-4 sm:p-6 min-h-0 flex flex-col">
                {renderMembersList()}
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="px-4 sm:px-6 pt-4 flex-shrink-0">
              <div className="flex flex-wrap gap-1 bg-gray-100 p-1 rounded-lg">
                {tabs.map((tab) => (
                  <button
                    key={tab.value}
                    onClick={() => setActiveTab(tab.value)}
                    className={`flex-1 min-w-[7.5rem] min-h-11 px-3 sm:px-4 py-2 text-sm font-medium rounded-md touch-manipulation transition-colors ${
                      activeTab === tab.value
                        ? 'bg-white text-gray-900 shadow-sm'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    <div className="flex items-center justify-center gap-2">
                      <div
                        className="w-3 h-3 rounded-full flex-shrink-0"
                        style={{ backgroundColor: tab.color }}
                      />
                      <span className="truncate text-center leading-tight">
                        {tab.label} ({tab.count})
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-hidden p-4 sm:p-6 min-h-0 flex flex-col">
              {renderMembersList()}
            </div>
          </>
        )}
      </Modal>

      <ExportMembersModal
        isOpen={showExportModal}
        onClose={() => setShowExportModal(false)}
        onExport={handleExport}
      />
    </>
  );
}
