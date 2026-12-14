'use client';

import { useState, useEffect } from 'react';
import { Upload, FileText, AlertCircle, CheckCircle, X, List, XCircle, Users, CheckCircle2, SkipForward } from 'lucide-react';
import { Spinner } from '@/components/ui/Spinner';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { useMemberImport } from '@/hooks/useMemberImport';
import { apiService } from '@/services/api';
import type { Congregation } from '@/types/congregation';
import { formatMemberName } from '@/utils/formatMemberName';
import { getPrimaryCongregationId, getCongregationDisplayName } from '@/utils/congregation';
import { MEMBER_CSV_EXPORT_FIELD_OPTIONS } from '@/components/members/memberExportFields';

const IMPORT_FIELD_LABELS: Record<string, string> = {
  ...Object.fromEntries(MEMBER_CSV_EXPORT_FIELD_OPTIONS.map((field) => [field.id, field.label])),
  baptism_date: 'Data de Batismo',
  document: 'Documento',
  nationality: 'Nacionalidade',
};

function formatImportErrorMessage(field: string, message: string): string {
  const label = IMPORT_FIELD_LABELS[field];
  return label ? `${label}: ${message}` : message;
}

export async function prefetchMemberImportData(): Promise<Congregation[]> {
  return (await apiService.listCongregations()) || [];
}

interface MemberImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  /** Prefetched congregations (LOAD-008). */
  initialCongregations?: Congregation[] | null;
}

type Step = 'upload' | 'validation' | 'importing' | 'result';

export function MemberImportModal({
  isOpen,
  onClose,
  onSuccess,
  initialCongregations = null,
}: MemberImportModalProps) {
  const [step, setStep] = useState<Step>('upload');
  const [communicationConsent, setCommunicationConsent] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [congregations, setCongregations] = useState<Congregation[]>([]);
  const [selectedCongregationId, setSelectedCongregationId] = useState<string>('');
  const [loadingCongregations, setLoadingCongregations] = useState(false);
  const [fileSelectError, setFileSelectError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const {
    validating,
    importing,
    validationResult,
    importResult,
    error,
    validateImport,
    importMembers,
    reset,
  } = useMemberImport();

  useEffect(() => {
    if (!isOpen) return;
    if (initialCongregations) {
      setCongregations(initialCongregations);
      setSelectedCongregationId((prev) => prev || getPrimaryCongregationId(initialCongregations));
      setLoadingCongregations(false);
      return;
    }
    void loadCongregations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialCongregations]);

  const loadCongregations = async () => {
    try {
      setLoadingCongregations(true);
      const data = await apiService.listCongregations();
      setCongregations(data);
      setSelectedCongregationId((prev) => prev || getPrimaryCongregationId(data));
    } catch {
      // Silenciar erro - não crítico, apenas para carregar congregações
    } finally {
      setLoadingCongregations(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    setFileSelectError(null);
    setUploadError(null);
    if (selectedFile) {
      if (!selectedFile.name.toLowerCase().endsWith('.csv')) {
        setFileSelectError('Por favor, selecione um arquivo CSV');
        return;
      }
      const maxBytes = 10 * 1024 * 1024;
      if (selectedFile.size > maxBytes) {
        setFileSelectError('O arquivo excede o limite de 10MB. Selecione um arquivo menor.');
        setFile(null);
        return;
      }
      setFile(selectedFile);
    }
  };

  const handleValidate = async () => {
    setUploadError(null);
    if (!file) {
      setUploadError('Por favor, selecione um arquivo CSV');
      return;
    }

    try {
      await validateImport(file, selectedCongregationId);
      setStep('validation');
    } catch {
      // O erro já foi definido pelo hook
    }
  };

  const handleImport = async () => {
    if (!file) return;

    try {
      setStep('importing');
      await importMembers(file, selectedCongregationId, true, communicationConsent);
      setStep('result');
      // Atualiza quota enquanto o modal ainda está aberto
      onSuccess();
    } catch {
      // O erro já foi definido pelo hook
      setStep('validation'); // Voltar para validação em caso de erro
    }
  };

  const handleClose = () => {
    if (validating || importing) return;
    
    setStep('upload');
    setFile(null);
    setFileSelectError(null);
    setUploadError(null);
    setCommunicationConsent(false);
    reset();
    onClose();
  };

  const handleSuccess = () => {
    handleClose();
    onSuccess();
  };

  const congregationOptions = congregations.map((c) => ({ value: c.id, label: getCongregationDisplayName(c) }));

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Importar Membros via CSV"
      size="xl"
      closeOnOverlayClick={!validating && !importing}
      closeOnEscape={!validating && !importing}
    >
      <div className="p-4 sm:p-6 space-y-6">
        {/* Step 1: Upload */}
        {step === 'upload' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-medium text-foreground mb-2">
                Selecione o arquivo CSV
              </h3>
              <p className="text-sm text-muted mb-4">
                Faça upload de um arquivo CSV com os dados dos membros que deseja importar.
                Use <strong>um CSV por congregação</strong> — a congregação não vem do arquivo;
                todas as linhas entram na congregação selecionada abaixo.
              </p>
            </div>

            {/* Instruções e Planilha de Exemplo */}
            <div className="p-4 bg-accent-50 border border-accent-500/20 rounded-lg overflow-hidden">
              <div className="flex items-start gap-3 min-w-0">
                <FileText className="text-accent-600 flex-shrink-0 mt-0.5" size={20} />
                <div className="flex-1 min-w-0 space-y-3">
                  <div>
                    <h4 className="text-sm font-semibold text-accent-600 mb-2">
                      📋 Planilha de Exemplo
                    </h4>
                    <p className="text-sm text-accent-600 mb-3 break-words">
                      Baixe o modelo CSV com as colunas do cadastro atual (incluindo Natural de, Data do Casamento, Número e se cônjuge/pai/mãe é membro) e uma linha de exemplo. Nacionalidade, CPF/Documento e Data de Batismo ficam no final só para migração de planilhas antigas.
                    </p>
                    <a
                      href="/templates/importacao-membros.csv"
                      download="importacao-membros.csv"
                      className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-brand-900 transition-colors text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 focus-visible:ring-offset-2"
                    >
                      <FileText size={16} />
                      Baixar modelo CSV
                    </a>
                  </div>
                  
                  <div className="pt-3 border-t border-accent-500/20">
                    <h4 className="text-sm font-semibold text-accent-600 mb-2">
                      📝 Instruções
                    </h4>
                    <ol className="text-sm text-accent-600 space-y-2 list-decimal list-inside break-words">
                      <li>Clique no botão acima para baixar o modelo CSV</li>
                      <li>Abra o arquivo no Excel, Google Sheets ou editor de planilhas e preencha os dados dos membros (pode apagar a linha de exemplo)</li>
                      <li className="break-words">Colunas opcionais novas: <strong>Natural de</strong>, <strong>Data do Casamento</strong>, <strong>Número</strong> (do endereço), <strong>Cônjuge é membro</strong> (<code className="bg-accent-100 px-1 rounded text-xs break-all">sim</code>/<code className="bg-accent-100 px-1 rounded text-xs break-all">não</code>), <strong>Pai é membro</strong> e <strong>Mãe é membro</strong> (<code className="bg-accent-100 px-1 rounded text-xs break-all">sim</code>/<code className="bg-accent-100 px-1 rounded text-xs break-all">nao</code>/<code className="bg-accent-100 px-1 rounded text-xs break-all">falecido</code>)</li>
                      <li className="break-words">Para <strong>Filhos</strong>, use o formato: <code className="bg-accent-100 px-1 rounded text-xs break-all">Nome|dd/mm/aaaa|Sim</code> ou <code className="bg-accent-100 px-1 rounded text-xs break-all">Nome|dd/mm/aaaa|Não</code> (o último valor indica se reside com você). Para múltiplos filhos, separe por ponto e vírgula: <code className="bg-accent-100 px-1 rounded text-xs break-all">Filho1|01/01/2010|Sim;Filho2|15/03/2012|Não</code></li>
                      <li className="break-words">Datas no formato brasileiro <strong>D/M/AAAA</strong> ou <strong>DD/MM/AAAA</strong> (ex.: <code className="bg-accent-100 px-1 rounded text-xs">5/3/1990</code> ou <code className="bg-accent-100 px-1 rounded text-xs">05/03/1990</code>). Datas impossíveis são rejeitadas.</li>
                      <li>Nacionalidade (legado), CPF/Documento (legado) e Data de Batismo são opcionais e só para migração de sistemas antigos — não fazem mais parte do formulário de cadastro.</li>
                      <li>Prepare <strong>um arquivo por congregação</strong>. Colunas Idade, Status e Congregação de export antigo são ignoradas (com aviso na validação); a congregação usada é a selecionada neste modal.</li>
                      <li>Salve/exporte como CSV (valores separados por vírgula) e faça upload neste modal</li>
                    </ol>
                    <div className="mt-3 p-3 bg-accent-100 rounded-lg">
                      <p className="text-xs text-accent-600 break-words">
                        <strong>💡 Dica:</strong> Campos obrigatórios são: <strong>Nome</strong>, <strong>Data de Nascimento</strong>, <strong>Gênero</strong>, <strong>Estado Civil</strong>, <strong>Endereço</strong>, <strong>Cidade</strong>, <strong>Estado</strong>, <strong>Tipo de Recebimento</strong> e <strong>Data de Recebimento</strong>. Os demais campos são opcionais e podem ser deixados em branco.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Seleção de congregação */}
            <div>
              <Select
                label="Congregação *"
                options={congregationOptions}
                value={selectedCongregationId}
                onChange={setSelectedCongregationId}
                placeholder={loadingCongregations ? 'Carregando...' : 'Selecione uma congregação'}
                disabled={loadingCongregations || congregations.length === 1}
                helperText={
                  congregations.length === 1
                    ? 'Congregação definida pelo seu acesso — todas as linhas entram nela'
                    : 'Todos os membros deste arquivo serão associados a esta congregação (um CSV por congregação)'
                }
              />
            </div>

            {/* Upload de arquivo */}
            <div>
              <label className="block text-sm font-medium text-brand-700 mb-2">
                Arquivo CSV
              </label>
              <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-primary/15 border-dashed rounded-lg hover:border-primary transition-colors">
                <div className="space-y-1 text-center">
                  <Upload className="mx-auto h-12 w-12 text-brand-500" />
                  <div className="flex text-sm text-muted">
                    <label
                      htmlFor="file-upload"
                      className="relative cursor-pointer bg-white rounded-lg font-medium text-primary hover:text-primary/80 focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-primary"
                    >
                      <span>Selecione um arquivo</span>
                      <input
                        id="file-upload"
                        name="file-upload"
                        type="file"
                        accept=".csv"
                        className="sr-only"
                        onChange={handleFileSelect}
                        disabled={validating}
                      />
                    </label>
                    <p className="pl-1">ou arraste e solte</p>
                  </div>
                  <p className="text-xs text-muted">CSV até 10MB</p>
                  {file && (
                    <div className="mt-2 flex items-center justify-center gap-2 text-sm text-brand-700">
                      <FileText size={16} />
                      <span>{file.name}</span>
                      <button
                        onClick={() => setFile(null)}
                        className="text-red-600 hover:text-red-700"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {(uploadError || fileSelectError || error) && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                <div className="flex items-start gap-2">
                  <AlertCircle className="text-red-600 flex-shrink-0 mt-0.5" size={20} />
                  <div>
                    <p className="text-sm font-medium text-red-800">Erro</p>
                    <p className="text-sm text-red-600 mt-1">{uploadError || fileSelectError || error}</p>
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
              <Button variant="secondary" onClick={handleClose} disabled={validating} className="min-h-11 w-full sm:w-auto">
                Cancelar
              </Button>
              <Button
                onClick={handleValidate}
                disabled={!selectedCongregationId || validating || loadingCongregations}
                className="min-h-11 w-full sm:w-auto"
              >
                {validating ? (
                  <>
                    <Spinner size="sm" className="mr-2" />
                    Validando...
                  </>
                ) : (
                  'Validar Arquivo'
                )}
              </Button>
            </div>
          </div>
        )}

        {/* Step 2: Validation Results */}
        {step === 'validation' && (
          <div className="space-y-6">
            {/* Exibir erro se houver */}
            {error && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                <div className="flex items-start gap-2">
                  <AlertCircle className="text-red-600 flex-shrink-0 mt-0.5" size={20} />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-red-800">Erro ao processar importação</p>
                    <p className="text-sm text-red-600 mt-1">{error}</p>
                    {error.toLowerCase().includes('limite') && (
                      <div className="mt-3 pt-3 border-t border-red-200">
                        <p className="text-xs text-red-700">
                          💡 <strong>Dica:</strong> Você pode reduzir a quantidade de membros no arquivo CSV ou{' '}
                          <a 
                            href="/settings?tab=payment" 
                            className="underline font-medium hover:text-red-800"
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            alterar seu plano
                          </a>
                          {' '}para aumentar o limite de membros.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {validationResult?.limitExceeded && (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
                <div className="flex items-start gap-2">
                  <AlertCircle className="text-amber-700 flex-shrink-0 mt-0.5" size={20} />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-amber-900">Limite de membros atingido</p>
                    <p className="text-sm text-amber-800 mt-1">
                      {validationResult.limitMessage ||
                        'Não há vagas disponíveis no plano atual.'}
                      {typeof validationResult.currentCount === 'number' &&
                        typeof validationResult.limit === 'number' && (
                          <> ({validationResult.currentCount}/{validationResult.limit})</>
                        )}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {validationResult?.ignoredColumns && validationResult.ignoredColumns.length > 0 && (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
                <div className="flex items-start gap-2">
                  <AlertCircle className="text-amber-700 flex-shrink-0 mt-0.5" size={20} />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-amber-900">Colunas ignoradas</p>
                    <p className="text-sm text-amber-800 mt-1">
                      O arquivo contém colunas que não entram no cadastro:{' '}
                      <strong>{validationResult.ignoredColumns.join(', ')}</strong>.
                      Elas foram ignoradas; a congregação usada é a selecionada no passo anterior.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {validationResult && (
              <>
                <div>
                  <h3 className="text-lg font-medium text-foreground mb-3">
                    Resultado da Validação
                  </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="flex items-center gap-3 p-3 border border-primary/10 rounded-lg min-w-0">
                  <List className="h-5 w-5 text-accent-600 flex-shrink-0" />
                  <div>
                    <p className="text-xs text-muted">Total de Linhas</p>
                    <p className="text-lg font-semibold text-foreground">{validationResult.totalRows}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 border border-primary/10 rounded-lg min-w-0">
                  <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0" />
                  <div>
                    <p className="text-xs text-muted">Válidas</p>
                    <p className="text-lg font-semibold text-foreground">{validationResult.validRows}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 border border-primary/10 rounded-lg min-w-0">
                  <XCircle className="h-5 w-5 text-red-600 flex-shrink-0" />
                  <div>
                    <p className="text-xs text-muted">Com Erros</p>
                    <p className="text-lg font-semibold text-foreground">{validationResult.invalidRows}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Preview */}
            {validationResult.preview.length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-foreground mb-2">
                  Preview dos Dados ({validationResult.preview.length} {validationResult.preview.length === 1 ? 'linha válida' : 'linhas válidas'})
                </h4>
                <div className="max-h-60 overflow-auto border border-primary/10 rounded-lg">
                  <table className="min-w-full divide-y divide-primary/10">
                    <thead className="bg-canvas sticky top-0 z-10">
                      <tr>
                        <th className="px-3 py-2 text-left text-xs font-medium text-muted uppercase">
                          Nome
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-muted uppercase">
                          Data Nascimento
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-muted uppercase">
                          Gênero
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-primary/10">
                      {validationResult.preview.map((member, index) => (
                        <tr key={index}>
                          <td className="px-3 py-2 text-sm text-foreground uppercase">{formatMemberName(member.name)}</td>
                          <td className="px-3 py-2 text-sm text-muted">
                            {member.birth
                              ? (() => {
                                  const value = member.birth;
                                  // Já em DD/MM/AAAA
                                  if (value.includes('/')) return value;
                                  const datePart = value.includes('T') ? value.split('T')[0] : value;
                                  const match = datePart.match(/^(\d{4})-(\d{2})-(\d{2})$/);
                                  if (match) {
                                    const [, year, month, day] = match;
                                    return `${day}/${month}/${year}`;
                                  }
                                  const d = new Date(value);
                                  return isNaN(d.getTime())
                                    ? '-'
                                    : d.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
                                })()
                              : '-'}
                          </td>
                          <td className="px-3 py-2 text-sm text-muted">{member.gender || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {(validationResult.warnings?.length ?? 0) > 0 && (
              <div>
                <h4 className="text-sm font-medium text-foreground mb-2">Avisos:</h4>
                <div className="max-h-60 overflow-y-auto border border-yellow-200 rounded-lg bg-yellow-50">
                  {validationResult.warnings?.map((warning, index) => (
                    <div
                      key={index}
                      className="p-2 border-b border-yellow-200 last:border-b-0 text-sm text-yellow-800 flex items-start gap-2"
                    >
                      <span className="inline-flex items-center px-2 py-0.5 rounded bg-yellow-100 text-yellow-800 font-medium text-xs w-16 justify-center shrink-0">
                        {warning.row}
                      </span>
                      <span>{warning.messages.join(' ')}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Erros */}
            {validationResult.errors.length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-foreground mb-2">
                  Erros Encontrados:
                </h4>
                <div className="max-h-60 overflow-y-auto border border-primary/10 rounded-lg">
                  {/* Cabeçalho */}
                  <div className="sticky top-0 bg-canvas border-b border-primary/10 px-2 py-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-brand-700">
                      <span className="w-16">Linha</span>
                      <span>Erro</span>
                    </div>
                  </div>
                  {/* Lista de erros */}
                  {validationResult.errors.map((errorGroup, index) => (
                    <div
                      key={index}
                      className="p-2 border-b border-primary/10 last:border-b-0 bg-red-50"
                    >
                      {errorGroup.errors.map((err, errIndex) => (
                        <div key={errIndex} className="text-sm text-brand-700 flex items-center gap-2">
                          <span className="inline-flex items-center px-2 py-0.5 rounded bg-red-100 text-red-800 font-medium text-xs w-16 justify-center">
                            {errorGroup.row}
                          </span>
                          <span className="text-red-600">{formatImportErrorMessage(err.field, err.message)}</span>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            )}

                <label className="flex items-start gap-3 min-h-11 cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-1 h-4 w-4 rounded border-primary/15 text-primary focus:ring-accent-500"
                    checked={communicationConsent}
                    disabled={importing}
                    onChange={(event) => setCommunicationConsent(event.target.checked)}
                  />
                  <span className="text-sm text-foreground">
                    Esta importação tem consentimento de contato. O aceite vale para todos os membros importados com sucesso.
                  </span>
                </label>

                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
                  <Button variant="secondary" onClick={() => setStep('upload')} disabled={importing} className="min-h-11 w-full sm:w-auto">
                    Voltar
                  </Button>
                  {validationResult.validRows > 0 && !error && (
                    <Button onClick={handleImport} disabled={importing} className="min-h-11 w-full sm:w-auto">
                      {importing ? (
                        <>
                          <Spinner size="sm" className="mr-2" />
                          Importando...
                        </>
                      ) : (
                        validationResult.validRows === 1
                          ? 'Importar 1 membro'
                          : `Importar ${validationResult.validRows} membros`
                      )}
                    </Button>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* Step 3: Importing */}
        {step === 'importing' && (
          <div className="text-center py-8">
            <Spinner size="page" className="mx-auto mb-4" />
            <p className="text-lg font-medium text-foreground">Importando membros...</p>
            <p className="text-sm text-muted mt-2">Por favor, aguarde.</p>
          </div>
        )}

        {/* Step 4: Result */}
        {step === 'result' && importResult && (
          <div className="space-y-6">
            <div className="text-center">
              {importResult.errorRows > 0 || importResult.skippedRows > 0 ? (
                <AlertCircle className="mx-auto text-yellow-600 mb-4" size={48} />
              ) : (
                <CheckCircle className="mx-auto text-green-600 mb-4" size={48} />
              )}
              <h3 className="text-lg font-medium text-foreground mb-3">
                {importResult.errorRows > 0 || importResult.skippedRows > 0
                  ? 'Importação Parcial'
                  : 'Importação Concluída!'}
              </h3>
            </div>

            <div>
              <h4 className="text-sm font-medium text-foreground mb-3">
                Resultado da Importação
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex items-center gap-3 p-3 border border-primary/10 rounded-lg">
                  <Users className="h-5 w-5 text-accent-600 flex-shrink-0" />
                  <div>
                    <p className="text-xs text-muted">Total Processado</p>
                    <p className="text-lg font-semibold text-foreground">{importResult.totalRows}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 border border-primary/10 rounded-lg">
                  <CheckCircle2 className="h-5 w-5 text-green-600 flex-shrink-0" />
                  <div>
                    <p className="text-xs text-muted">Importados</p>
                    <p className="text-lg font-semibold text-foreground">{importResult.importedRows}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 border border-primary/10 rounded-lg">
                  <XCircle className="h-5 w-5 text-red-600 flex-shrink-0" />
                  <div>
                    <p className="text-xs text-muted">Com Erros</p>
                    <p className="text-lg font-semibold text-foreground">{importResult.errorRows}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 border border-primary/10 rounded-lg">
                  <SkipForward className="h-5 w-5 text-yellow-600 flex-shrink-0" />
                  <div>
                    <p className="text-xs text-muted">Ignorados</p>
                    <p className="text-lg font-semibold text-foreground">{importResult.skippedRows}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Erros */}
            {importResult.errors.length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-foreground mb-2">
                  Erros Encontrados:
                </h4>
                <div className="max-h-60 overflow-y-auto border border-primary/10 rounded-lg">
                  {/* Cabeçalho */}
                  <div className="sticky top-0 bg-canvas border-b border-primary/10 px-2 py-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-brand-700">
                      <span className="w-16">Linha</span>
                      <span>Erro</span>
                    </div>
                  </div>
                  {/* Lista de erros */}
                  {importResult.errors.map((errorGroup, index) => (
                    <div
                      key={index}
                      className="p-2 border-b border-primary/10 last:border-b-0 bg-red-50"
                    >
                      {errorGroup.errors.map((err, errIndex) => (
                        <div key={errIndex} className="text-sm text-brand-700 flex items-center gap-2">
                          <span className="inline-flex items-center px-2 py-0.5 rounded bg-red-100 text-red-800 font-medium text-xs w-16 justify-center">
                            {errorGroup.row}
                          </span>
                          <span className="text-red-600">{err}</span>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(importResult.warnings?.length ?? 0) > 0 && (
              <div>
                <h4 className="text-sm font-medium text-foreground mb-2">
                  Avisos:
                </h4>
                <div className="max-h-60 overflow-y-auto border border-yellow-200 rounded-lg bg-yellow-50">
                  {importResult.warnings?.map((warning, index) => (
                    <div key={index} className="p-2 border-b border-yellow-200 last:border-b-0 text-sm text-yellow-800 flex items-start gap-2">
                      <span className="inline-flex items-center px-2 py-0.5 rounded bg-yellow-100 text-yellow-800 font-medium text-xs w-16 justify-center">
                        {warning.row}
                      </span>
                      <span>{warning.messages.join(' ')}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Duplicatas ignoradas */}
            {importResult.skipped.length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-foreground mb-2">
                  Membros Ignorados (Duplicatas):
                </h4>
                <div className="max-h-60 overflow-y-auto border border-primary/10 rounded-lg">
                  {/* Cabeçalho */}
                  <div className="sticky top-0 bg-canvas border-b border-primary/10 px-2 py-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-brand-700">
                      <span className="w-16">Linha</span>
                      <span>Motivo</span>
                    </div>
                  </div>
                  {/* Lista de ignorados */}
                  {importResult.skipped.map((skip, index) => (
                    <div
                      key={index}
                      className="p-2 border-b border-primary/10 last:border-b-0 bg-yellow-50"
                    >
                      <div className="text-sm text-brand-700 flex items-center gap-2">
                        <span className="inline-flex items-center px-2 py-0.5 rounded bg-yellow-100 text-yellow-800 font-medium text-xs w-16 justify-center">
                          {skip.row}
                        </span>
                        <span className="text-yellow-700">{skip.reason}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end">
              <Button onClick={handleSuccess} className="min-h-11 w-full sm:w-auto">
                Concluir
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
