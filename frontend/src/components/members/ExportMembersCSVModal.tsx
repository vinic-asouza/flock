'use client';

import { useState } from 'react';
import { Download } from 'lucide-react';
import { Spinner } from '@/components/ui/Spinner';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import {
  MEMBER_EXPORT_CATEGORIES,
  MEMBER_CSV_EXPORT_FIELD_OPTIONS,
  type MemberExportFieldCategory,
} from './memberExportFields';
import toast from 'react-hot-toast';

interface ExportMembersCSVModalProps {
  isOpen: boolean;
  onClose: () => void;
  onExport: (selectedFields: string[], delimiter: string, includeHeaders: boolean) => Promise<void>;
}

const FIELD_OPTIONS = MEMBER_CSV_EXPORT_FIELD_OPTIONS;
const CATEGORIES = MEMBER_EXPORT_CATEGORIES;

export function ExportMembersCSVModal({ isOpen, onClose, onExport }: ExportMembersCSVModalProps) {
  const [selectedFields, setSelectedFields] = useState<string[]>(['name', 'phone', 'email']);
  const [delimiter, setDelimiter] = useState<string>(',');
  const [includeHeaders, setIncludeHeaders] = useState<boolean>(true);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const handleClose = () => {
    if (!exporting) onClose();
  };

  const handleToggleField = (fieldId: string) => {
    setSelectedFields(prev => {
      if (prev.includes(fieldId)) {
        return prev.filter(id => id !== fieldId);
      }
      return [...prev, fieldId];
    });
  };

  const handleSelectAll = () => {
    setSelectedFields(FIELD_OPTIONS.map(f => f.id));
  };

  const handleClearAll = () => {
    setSelectedFields([]);
  };

  const handleExport = async () => {
    if (selectedFields.length === 0) {
      const message = 'Selecione pelo menos um campo para exportar.';
      setExportError(message);
      toast.error(message);
      return;
    }

    try {
      setExporting(true);
      setExportError(null);
      await onExport(selectedFields, delimiter, includeHeaders);
      onClose();
    } catch {
      // Erro já tratado pelo toast no componente pai
    } finally {
      setExporting(false);
    }
  };

  const getFieldsByCategory = (category: MemberExportFieldCategory) => {
    return FIELD_OPTIONS.filter(f => f.category === category);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Exportar Lista de Membros (CSV)"
      description="Selecione os campos e configure as opções do CSV"
      size="lg"
      closeOnOverlayClick={!exporting}
      closeOnEscape={!exporting}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end sm:gap-3 p-4 sm:p-6">
          <Button
            variant="secondary"
            onClick={handleClose}
            disabled={exporting}
            className="min-h-11 w-full sm:w-auto"
          >
            Cancelar
          </Button>
          <Button
            onClick={handleExport}
            disabled={exporting}
            className="inline-flex items-center justify-center gap-2 min-h-11 w-full sm:w-auto"
          >
            {exporting ? (
              <>
                <Spinner size={18} />
                Exportando...
              </>
            ) : (
              <>
                <Download size={18} />
                Exportar CSV
              </>
            )}
          </Button>
        </div>
      }
    >
      <div className="p-4 sm:p-6">
        {exportError && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3">
            <p className="break-words text-sm text-red-700">{exportError}</p>
          </div>
        )}

        {selectedFields.length === 0 && !exportError && (
          <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3">
            <p className="break-words text-sm text-amber-800">
              Selecione pelo menos um campo para exportar.
            </p>
          </div>
        )}

        <div className="mb-6 p-4 bg-canvas rounded-lg border border-primary/10 space-y-4">
          <h3 className="text-sm font-semibold text-foreground mb-3">Configurações do CSV</h3>
          
          <div>
            <label className="block text-sm font-medium text-brand-700 mb-2">
              Delimitador
            </label>
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:gap-3">
              <label className="flex items-center gap-2 cursor-pointer min-h-11">
                <input
                  type="radio"
                  name="delimiter"
                  value=","
                  checked={delimiter === ','}
                  onChange={(e) => setDelimiter(e.target.value)}
                  disabled={exporting}
                  className="text-primary focus:ring-accent-500"
                />
                <span className="text-sm text-brand-700">Vírgula (,)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer min-h-11">
                <input
                  type="radio"
                  name="delimiter"
                  value=";"
                  checked={delimiter === ';'}
                  onChange={(e) => setDelimiter(e.target.value)}
                  disabled={exporting}
                  className="text-primary focus:ring-accent-500"
                />
                <span className="text-sm text-brand-700">Ponto e vírgula (;)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer min-h-11">
                <input
                  type="radio"
                  name="delimiter"
                  value="\t"
                  checked={delimiter === '\t'}
                  onChange={(e) => setDelimiter(e.target.value)}
                  disabled={exporting}
                  className="text-primary focus:ring-accent-500"
                />
                <span className="text-sm text-brand-700">Tabulação (Tab)</span>
              </label>
            </div>
          </div>

          <div>
            <label className="flex items-center gap-2 cursor-pointer min-h-11">
              <input
                type="checkbox"
                checked={includeHeaders}
                onChange={(e) => setIncludeHeaders(e.target.checked)}
                disabled={exporting}
                className="w-4 h-4 text-primary border-primary/15 rounded focus:ring-accent-500 focus:ring-2"
              />
              <span className="text-sm font-medium text-brand-700">
                Incluir cabeçalho (primeira linha com nomes das colunas)
              </span>
            </label>
          </div>
        </div>

        <div className="flex flex-col gap-2 mb-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm text-muted">
            <span className="font-medium text-foreground">{selectedFields.length}</span>{' '}
            {selectedFields.length === 1 ? 'campo selecionado' : 'campos selecionados'}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleSelectAll}
              className="text-sm text-primary hover:text-primary/80 font-medium transition-colors min-h-9 px-2"
              disabled={exporting}
            >
              Selecionar todos
            </button>
            <span className="text-gray-300 hidden sm:inline">|</span>
            <button
              type="button"
              onClick={handleClearAll}
              className="text-sm text-muted hover:text-foreground font-medium transition-colors min-h-9 px-2"
              disabled={exporting}
            >
              Limpar seleção
            </button>
          </div>
        </div>

        <div className="space-y-6">
            {(Object.keys(CATEGORIES) as MemberExportFieldCategory[]).map((category) => (
            <div key={category}>
              <h3 className="text-sm font-semibold text-foreground mb-3">
                {CATEGORIES[category]}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {getFieldsByCategory(category).map((field) => (
                  <label
                    key={field.id}
                    className={`
                      flex items-center gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all min-h-11
                      ${selectedFields.includes(field.id)
                        ? 'border-primary bg-primary/5'
                        : 'border-primary/10 hover:border-primary/15 bg-white'
                      }
                      ${exporting ? 'opacity-50 cursor-not-allowed' : ''}
                    `}
                  >
                    <input
                      type="checkbox"
                      checked={selectedFields.includes(field.id)}
                      onChange={() => handleToggleField(field.id)}
                      disabled={exporting}
                      className="w-4 h-4 text-primary border-primary/15 rounded focus:ring-accent-500 focus:ring-2"
                    />
                    <span className="text-sm font-medium text-brand-700">
                      {field.label}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
}
