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

type LinkInfo = {
  church_name: string;
  class_name: string;
  program_name?: string | null;
  enrollment_allowed: boolean;
};

function PublicTeachingHeader({ churchName }: { churchName?: string }) {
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

export default function PublicTeachingPage() {
  const params = useParams();
  const token = params.token as string;

  const [isValidating, setIsValidating] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isValid, setIsValid] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [linkInfo, setLinkInfo] = useState<LinkInfo | null>(null);
  const [outcome, setOutcome] = useState<'confirmed' | 'submitted' | null>(null);

  const [fullName, setFullName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [email, setEmail] = useState('');

  const refresh = useCallback(async () => {
    try {
      const response = await apiService.validateTeachingPublicLink(token);
      setLinkInfo(response);
      setIsValid(Boolean(response.enrollment_allowed));
      if (!response.enrollment_allowed) {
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSubmitting(true);
      setError(null);
      const result = await apiService.enrollViaTeachingPublicLink(token, {
        full_name: fullName,
        whatsapp: whatsapp.replace(/\D/g, ''),
        birth_date: birthDate,
        email: email || undefined,
      });
      setOutcome(result.outcome === 'confirmed' ? 'confirmed' : 'submitted');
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
        <PublicTeachingHeader churchName={linkInfo?.church_name} />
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

  if (outcome) {
    return (
      <div className={shellClass}>
        <PublicTeachingHeader churchName={linkInfo?.church_name} />
        <div className="flex items-center justify-center p-4 min-h-[calc(100dvh-5rem)] pb-[env(safe-area-inset-bottom)]">
          <div className="w-full max-w-md rounded-xl bg-white p-6 sm:p-8 text-center space-y-4">
            <CheckCircle className="h-12 w-12 text-green-600 mx-auto" />
            <h1 className="text-xl font-semibold text-foreground">
              {outcome === 'confirmed' ? 'Inscrição confirmada' : 'Inscrição enviada'}
            </h1>
            <p className="text-sm text-muted">
              {outcome === 'confirmed'
                ? `Sua inscrição em ${linkInfo?.class_name} foi confirmada para ${linkInfo?.church_name}.`
                : `Recebemos sua inscrição em ${linkInfo?.class_name} para ${linkInfo?.church_name}.`}
            </p>
            <Button
              className="min-h-11 w-full"
              onClick={() => {
                setOutcome(null);
                setFullName('');
                setWhatsapp('');
                setBirthDate('');
                setEmail('');
                refresh();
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
        <PublicTeachingHeader churchName={linkInfo?.church_name} />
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
      <PublicTeachingHeader churchName={linkInfo?.church_name} />
      <div className="px-4 py-10">
        <div className="mx-auto w-full max-w-md space-y-6">
          <div className="rounded-xl bg-white p-6 sm:p-8 space-y-5">
            <div>
              <h1 className="text-xl font-semibold text-foreground">
                Inscrição · {linkInfo?.class_name}
              </h1>
              <p className="text-sm text-muted mt-1">{linkInfo?.church_name}</p>
            </div>

            {error ? (
              <div className="flex gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                {error}
              </div>
            ) : null}

            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="Nome completo"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="text-base"
              />
              <Input
                label="WhatsApp"
                value={whatsapp}
                onChange={(e) => setWhatsapp(maskPhoneInput(e.target.value))}
                required
                className="text-base"
                inputMode="tel"
                autoComplete="tel"
                placeholder="(11) 99999-9999"
              />
              <Input
                label="Data de nascimento"
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                required
                className="text-base"
              />
              <Input
                label="E-mail (opcional)"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="text-base"
              />
              <p className="text-xs text-muted">
                Seus dados serão usados pela igreja para esta inscrição.
              </p>
              <Button type="submit" className="min-h-11 w-full" isLoading={isSubmitting}>
                Enviar inscrição
              </Button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
