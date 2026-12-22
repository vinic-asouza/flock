'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { AlertCircle, CheckCircle, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { FlockLogo } from '@/components/ui/FlockLogo';
import { Spinner } from '@/components/ui/Spinner';
import apiService, { formatApiError } from '@/services/api';
import { maskPhoneInput } from '@/utils';
import { formatEventDateTime } from '@/components/events/EventUi';
import { EventCustomAnswersFields } from '@/components/events/EventCustomAnswersFields';
import type { EventCustomAnswers, EventCustomField } from '@/types';

type LinkInfo = {
  church_name: string;
  event_name: string;
  starts_at?: string | null;
  ends_at?: string | null;
  location?: string | null;
  enrollment_allowed: boolean;
  full?: boolean;
  custom_fields?: EventCustomField[];
};

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function PublicEventHeader({ churchName }: { churchName?: string }) {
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

export default function PublicEventPage() {
  const params = useParams();
  const token = params.token as string;

  const [isValidating, setIsValidating] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isValid, setIsValid] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    fullName?: string;
    whatsapp?: string;
    birthDate?: string;
  }>({});
  const [linkInfo, setLinkInfo] = useState<LinkInfo | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const [fullName, setFullName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [email, setEmail] = useState('');
  const [customAnswers, setCustomAnswers] = useState<EventCustomAnswers>({});

  const refresh = useCallback(async () => {
    try {
      const response = await apiService.validateEventPublicLink(token);
      setLinkInfo(response);
      const allowed = Boolean(response.enrollment_allowed) && !response.full;
      setIsValid(allowed);
      if (response.full) {
        setError('Inscrições encerradas (vagas esgotadas).');
      } else if (!response.enrollment_allowed) {
        setError('Esta inscrição não está disponível.');
      } else {
        setError(null);
      }
      return response;
    } catch {
      setIsValid(false);
      setError('Esta inscrição não está disponível.');
      return null;
    }
  }, [token]);

  useEffect(() => {
    (async () => {
      try {
        setIsValidating(true);
        await refresh();
      } finally {
        setIsValidating(false);
      }
    })();
  }, [refresh]);

  const validateClient = () => {
    const next: typeof fieldErrors = {};
    if (fullName.trim().length < 2) {
      next.fullName = 'Informe o nome completo';
    }
    const digits = whatsapp.replace(/\D/g, '');
    if (digits.length < 10) {
      next.whatsapp = 'Informe um WhatsApp válido com DDD';
    }
    if (!birthDate) {
      next.birthDate = 'Informe a data de nascimento';
    } else if (birthDate > todayIsoDate()) {
      next.birthDate = 'A data de nascimento não pode ser no futuro';
    }
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateClient()) {
      setError('Corrija os campos destacados para continuar.');
      return;
    }
    try {
      setIsSubmitting(true);
      setError(null);
      await apiService.enrollViaEventPublicLink(token, {
        full_name: fullName,
        whatsapp: whatsapp.replace(/\D/g, ''),
        birth_date: birthDate,
        email: email || undefined,
        custom_answers: customAnswers,
      });
      setSubmitted(true);
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const shellClass =
    'min-h-screen bg-gradient-to-br from-primary via-[#0d0a3a] to-primary';

  if (isValidating) {
    return (
      <div className={shellClass}>
        <PublicEventHeader churchName={linkInfo?.church_name} />
        <div className="flex items-center justify-center p-4 min-h-[calc(100dvh-5rem)] pb-[env(safe-area-inset-bottom)]">
          <div className="bg-white rounded-xl shadow-none p-6 sm:p-8 max-w-md w-full text-center">
            <Spinner size="page" className="mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-foreground mb-2">Validando link...</h2>
            <p className="text-muted">Por favor, aguarde enquanto verificamos o link de inscrição.</p>
          </div>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className={shellClass}>
        <PublicEventHeader churchName={linkInfo?.church_name} />
        <div className="flex items-center justify-center p-4 min-h-[calc(100dvh-5rem)] pb-[env(safe-area-inset-bottom)]">
          <div className="w-full max-w-md rounded-xl bg-white p-6 sm:p-8 text-center space-y-4">
            <CheckCircle className="h-12 w-12 text-green-600 mx-auto" />
            <h1 className="text-xl font-semibold text-foreground">Inscrição enviada</h1>
            <p className="text-sm text-muted">
              Recebemos sua inscrição em {linkInfo?.event_name} para {linkInfo?.church_name}.
            </p>
            <Button
              className="min-h-11 w-full"
              onClick={() => {
                setSubmitted(false);
                setFullName('');
                setWhatsapp('');
                setBirthDate('');
                setEmail('');
                setCustomAnswers({});
                setFieldErrors({});
                void refresh();
              }}
            >
              Realizar nova inscrição
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!isValid) {
    return (
      <div className={shellClass}>
        <PublicEventHeader churchName={linkInfo?.church_name} />
        <div className="flex items-center justify-center p-4 min-h-[calc(100dvh-5rem)] pb-[env(safe-area-inset-bottom)]">
          <div className="w-full max-w-md rounded-xl bg-white p-6 sm:p-8 text-center space-y-4">
            <XCircle className="h-12 w-12 text-red-500 mx-auto" />
            <h1 className="text-xl font-semibold text-foreground">Inscrição indisponível</h1>
            <p className="text-sm text-muted">{error || 'Esta inscrição não está disponível.'}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`${shellClass} pb-[env(safe-area-inset-bottom)]`}>
      <PublicEventHeader churchName={linkInfo?.church_name} />
      <div className="px-4 py-10">
        <div className="mx-auto w-full max-w-md space-y-6">
          <div className="rounded-xl bg-white p-6 sm:p-8 space-y-5">
            {linkInfo ? (
              <div className="space-y-1 text-center">
                <h1 className="text-xl font-semibold text-foreground">{linkInfo.event_name}</h1>
                <p className="text-sm text-muted">{formatEventDateTime(linkInfo.starts_at)}</p>
                {linkInfo.location ? (
                  <p className="text-sm text-muted">{linkInfo.location}</p>
                ) : null}
              </div>
            ) : null}

            {error ? (
              <div className="flex gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                {error}
              </div>
            ) : null}

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <Input
                label="Nome completo *"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, fullName: undefined }));
                }}
                error={fieldErrors.fullName}
                className="text-base"
              />
              <Input
                label="WhatsApp *"
                value={whatsapp}
                onChange={(e) => {
                  setWhatsapp(maskPhoneInput(e.target.value));
                  setFieldErrors((prev) => ({ ...prev, whatsapp: undefined }));
                }}
                error={fieldErrors.whatsapp}
                className="text-base"
                inputMode="tel"
                autoComplete="tel"
              />
              <Input
                label="Data de nascimento *"
                type="date"
                value={birthDate}
                onChange={(e) => {
                  setBirthDate(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, birthDate: undefined }));
                }}
                error={fieldErrors.birthDate}
                max={todayIsoDate()}
                className="text-base"
              />
              <Input
                label="E-mail"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="text-base"
              />
              <EventCustomAnswersFields
                fields={linkInfo?.custom_fields || []}
                answers={customAnswers}
                onChange={setCustomAnswers}
              />
              <p className="text-xs text-muted">
                Seus dados serão usados pela igreja para esta inscrição.
              </p>
              <Button type="submit" className="min-h-11 w-full" isLoading={isSubmitting}>
                Inscrever-se
              </Button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
