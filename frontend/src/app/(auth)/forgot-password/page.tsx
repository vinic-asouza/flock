'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

const forgotPasswordSchema = z.object({
  email: z.string().email('Email inválido'),
});

type ForgotPasswordFormData = z.infer<typeof forgotPasswordSchema>;

export default function ForgotPasswordPage() {
  const [error, setError] = useState<string | null>(null);
  const [errorDetails, setErrorDetails] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const { forgotPassword, isOperationLoading } = useAuth();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordFormData>({
    resolver: zodResolver(forgotPasswordSchema),
  });

  const onSubmit = async (data: ForgotPasswordFormData) => {
    try {
      setError(null);
      setErrorDetails(null);
      await forgotPassword(data);
      setSuccess(true);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Erro ao solicitar recuperação de senha';
      setError(errorMessage);
      
      // Capturar detalhes do erro se disponíveis
      if (err && typeof err === 'object' && 'details' in err) {
        const details = (err as { details?: string | string[] }).details;
        if (typeof details === 'string') {
          setErrorDetails(details);
        } else if (Array.isArray(details)) {
          setErrorDetails(details.join(', '));
        }
      }
    }
  };

  if (success) {
    return (
      <div className="space-y-8">
        <div className="text-center">
          <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-primary/10 mb-4">
            <svg className="h-6 w-6 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 4.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-primary">Email Enviado!</h1>
          <p className="mt-2 text-muted">
            Verifique sua caixa de entrada para instruções de recuperação de senha.
          </p>
        </div>
        
        <div className="w-full">
          <Link href="/login">
            <Button className="w-full">
              Voltar para o Login
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="text-center">
        <h1 className="text-3xl font-semibold tracking-tight text-primary">Recuperar Senha</h1>
        <p className="mt-2 text-muted">
          Digite seu email para receber instruções de recuperação
        </p>
      </div>

      {/* Formulário */}
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {error && (
          <Alert
            variant="error"
            title={errorDetails ? error : undefined}
            message={errorDetails || error}
          />
        )}

        <Input
          label="Email"
          type="email"
          placeholder="igreja@exemplo.com"
          error={errors.email?.message}
          isLoading={isOperationLoading}
          {...register('email')}
        />

        <Button
          type="submit"
          className="w-full"
          isLoading={isOperationLoading}
        >
          Enviar Email de Recuperação
        </Button>
      </form>

      {/* Links */}
      <div className="text-center">
        <p className="text-sm text-muted">
          Lembrou sua senha?{' '}
          <Link
            href="/login"
            className="font-medium text-primary hover:text-primary/80 cursor-pointer"
          >
            Faça login
          </Link>
        </p>
      </div>
    </div>
  );
} 