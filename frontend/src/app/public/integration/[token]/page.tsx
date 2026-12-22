'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import axios from 'axios';
import { PublicIntegrationForm } from '@/components/public/PublicIntegrationForm';
import { CheckCircle, XCircle, AlertCircle } from 'lucide-react';
import { Spinner } from '@/components/ui/Spinner';
import { Button } from '@/components/ui/Button';
import { FlockLogo } from '@/components/ui/FlockLogo';
import { IntegrationMemberPayload } from '@/types';
import apiService, { formatApiError } from '@/services/api';

type LinkInfo = {
  church_name: string;
  expires_at: string;
  max_uses?: number | null;
  current_uses: number;
  remaining_uses?: number | null;
  default_congregation_id?: string;
  default_congregation?: { id: string; name: string; abbreviation?: string | null };
  blocked_reason?: string;
};

function isLimitError(err: unknown): boolean {
  if (!axios.isAxiosError(err)) return false;
  const status = err.response?.status;
  const message = formatApiError(err).toLowerCase();
  return status === 403 || status === 409 || message.includes('limite');
}

function PublicHeader({ churchName }: { churchName?: string }) {
  return (
    <header className="sticky top-0 z-50 bg-primary border-b border-white/20 px-4 sm:px-6 flex items-center justify-center py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
      <div className="flex flex-col items-center gap-1">
        <div className="flex items-center gap-3">
          <FlockLogo size={30} className="text-white" />
          <span className="text-lg font-semibold text-white">Flock App</span>
        </div>
        {churchName ? (
          <h1 className="text-sm font-normal text-white/90">{churchName}</h1>
        ) : null}
      </div>
    </header>
  );
}

export default function PublicIntegrationPage() {
  const params = useParams();
  const token = params.token as string;

  const [isValidating, setIsValidating] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isValid, setIsValid] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorType, setErrorType] = useState<'link' | 'submission' | null>(null);
  const [success, setSuccess] = useState(false);
  const [linkInfo, setLinkInfo] = useState<LinkInfo | null>(null);

  const refreshLinkInfo = useCallback(async () => {
    try {
      const response = await apiService.validateIntegrationLink(token);
      setLinkInfo(response);
      setIsValid(true);
      setErrorType(null);
      setError(null);
      return response;
    } catch (err: unknown) {
      setIsValid(false);
      setErrorType('link');
      setError(formatApiError(err));
      return null;
    }
  }, [token]);

  useEffect(() => {
    const validateLink = async () => {
      try {
        setIsValidating(true);
        setError(null);
        setErrorType(null);
        await refreshLinkInfo();
      } finally {
        setIsValidating(false);
      }
    };

    if (token) {
      validateLink();
    }
  }, [token, refreshLinkInfo]);

  const handleSubmit = async (data: IntegrationMemberPayload) => {
    try {
      setIsSubmitting(true);
      setError(null);
      setErrorType(null);

      await apiService.createIntegrationMemberViaPublicLink(token, data as { name: string; [key: string]: unknown });

      // Sucesso do último uso não deve ser sobrescrito por validate (limite atingido)
      setSuccess(true);
      setIsValid(true);
      setErrorType(null);
      setError(null);
      try {
        const response = await apiService.validateIntegrationLink(token);
        setLinkInfo(response);
      } catch {
        // Após o último cadastro o link pode falhar na validação (limite).
        // Mantém a tela de sucesso e só atualiza remaining_uses localmente.
        setLinkInfo((prev) =>
          prev
            ? {
                ...prev,
                current_uses: (prev.current_uses ?? 0) + 1,
                remaining_uses:
                  prev.max_uses != null
                    ? Math.max(0, prev.max_uses - ((prev.current_uses ?? 0) + 1))
                    : prev.remaining_uses,
              }
            : prev
        );
      }
    } catch (err: unknown) {
      const errorMessage = formatApiError(err);
      setError(errorMessage);
      setErrorType('submission');

      if (isLimitError(err)) {
        await refreshLinkInfo();
      }

      throw err;
    } finally {
      setIsSubmitting(false);
    }
  };

  const linkExhausted =
    linkInfo?.max_uses != null &&
    linkInfo.remaining_uses !== null &&
    linkInfo.remaining_uses !== undefined &&
    linkInfo.remaining_uses <= 0;

  if (isValidating) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary via-[#0d0a3a] to-primary">
        <PublicHeader churchName={linkInfo?.church_name} />
        <div className="flex items-center justify-center p-4 min-h-[calc(100dvh-5rem)] pb-[env(safe-area-inset-bottom)]">
          <div className="bg-white rounded-xl shadow-none p-6 sm:p-8 max-w-md w-full text-center">
            <Spinner size="page" className="mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-foreground mb-2">Validando link...</h2>
            <p className="text-muted">Por favor, aguarde enquanto verificamos o link de integração.</p>
          </div>
        </div>
      </div>
    );
  }

  // Sucesso tem prioridade sobre estado de link inválido/esgotado (DEV-238 / J8)
  if (success) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary via-[#0d0a3a] to-primary">
        <PublicHeader churchName={linkInfo?.church_name} />
        <div className="flex items-center justify-center p-4 min-h-[calc(100dvh-5rem)] pb-[env(safe-area-inset-bottom)]">
          <div className="bg-white rounded-xl shadow-none p-6 sm:p-8 max-w-md w-full text-center">
            <CheckCircle className="text-green-500 mx-auto mb-4" size={48} />
            <h2 className="text-xl font-semibold text-foreground mb-2">Cadastro Realizado com Sucesso!</h2>
            <p className="text-muted mb-4">
              Obrigado! Seu cadastro foi enviado com sucesso para a <strong>{linkInfo?.church_name}</strong>
            </p>

            <div className="mt-6 space-y-4">
              <div className="p-4 bg-accent-50 border border-accent-500/20 rounded-lg">
                <p className="text-sm text-accent-600">
                  <AlertCircle className="inline mr-2" size={16} />
                  Lembre-se de realizar um cadastro individual para cada pessoa da família, como cônjuge e filhos (se houver).
                </p>
              </div>

              <div className="flex flex-col gap-3">
                <Button
                  onClick={() => {
                    setSuccess(false);
                    setError(null);
                    setErrorType(null);
                    window.location.reload();
                  }}
                  variant="primary"
                  disabled={linkExhausted}
                  className="min-h-11 w-full"
                >
                  Realizar Novo Cadastro
                </Button>

                {linkExhausted && (
                  <p className="text-xs text-amber-700">
                    Este link atingiu o limite de cadastros permitidos.
                  </p>
                )}

                <p className="text-xs text-muted">
                  Ou você já pode fechar esta página.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!isValid && errorType === 'link') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary via-[#0d0a3a] to-primary">
        <PublicHeader churchName={linkInfo?.church_name} />
        <div className="flex items-center justify-center p-4 min-h-[calc(100dvh-5rem)] pb-[env(safe-area-inset-bottom)]">
          <div className="bg-white rounded-xl shadow-none p-6 sm:p-8 max-w-md w-full text-center">
            <XCircle className="text-red-500 mx-auto mb-4" size={48} />
            <h2 className="text-xl font-semibold text-foreground mb-2">Link Inválido ou Expirado</h2>
            <p className="text-muted mb-4">
              {error || 'Este link de integração não é válido, expirou ou foi desativado.'}
            </p>
            <div className="mt-6 p-4 bg-accent-50 border border-accent-500/20 rounded-lg">
              <p className="text-sm text-accent-600">
                <AlertCircle className="inline mr-2" size={16} />
                Se você acredita que este é um erro, entre em contato com a secretaria da igreja para obter um novo link de cadastro.
              </p>
            </div>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <Button onClick={() => window.location.reload()} className="min-h-11 w-full sm:w-auto">
                Tentar Novamente
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  window.location.href = '/';
                }}
                className="min-h-11 w-full sm:w-auto"
              >
                Ir para o início
              </Button>
            </div>
            <p className="mt-4 text-xs text-muted">Ou você já pode fechar esta página.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary via-[#0d0a3a] to-primary">
      <PublicHeader churchName={linkInfo?.church_name} />

      <div className="py-6 sm:py-8 px-3 sm:px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="max-w-4xl mx-auto">
          <div className="bg-white rounded-xl shadow-none p-4 sm:p-6 mb-4 sm:mb-6">
            <h1 className="text-xl sm:text-2xl font-bold text-foreground mb-2">
              Cadastro de Integração
            </h1>
            {linkInfo?.church_name && (
              <p className="text-muted">
                Preencha o formulário abaixo para se cadastrar no processo de integração da {linkInfo.church_name}
              </p>
            )}
            {linkInfo?.max_uses != null && linkInfo.remaining_uses !== null && linkInfo.remaining_uses !== undefined && (
              <div className="mt-4 p-3 bg-accent-50 border border-accent-500/20 rounded-lg">
                <p className="text-sm text-accent-600">
                  <AlertCircle className="inline mr-2" size={16} />
                  {linkInfo.remaining_uses > 0
                    ? `${linkInfo.remaining_uses} ${linkInfo.remaining_uses === 1 ? 'cadastro restante' : 'cadastros restantes'}`
                    : 'Limite de cadastros atingido'
                  }
                </p>
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl shadow-none">
            <PublicIntegrationForm
              onSubmit={handleSubmit}
              isLoading={isSubmitting}
              churchName={linkInfo?.church_name}
              submitDisabled={linkExhausted}
            />

            {error && errorType === 'submission' && (
              <div className="px-4 sm:px-6 pb-4 sm:pb-6">
                <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-red-600 break-words">{error}</p>
                    <p className="text-xs text-red-600">
                      <AlertCircle className="inline mr-1" size={14} />
                      Se o problema persistir, entre em contato com a secretaria da igreja para obter assistência.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="mt-6 text-center text-sm text-muted">
            <p>Seus dados serão tratados com confidencialidade e segurança.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
