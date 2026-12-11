'use client';

import { useState, useCallback } from 'react';
import { apiService } from '@/services/api';
import { ValidationResult, ImportResult } from '@/types';
import { resolveMemberImportErrorMessage } from './resolveMemberImportErrorMessage';

export function useMemberImport() {
  const [validating, setValidating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [validationResult, setValidationResult] = useState<ValidationResult | null>(null);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const validateImport = useCallback(async (file: File, congregationId: string | null = null) => {
    try {
      setValidating(true);
      setError(null);
      setValidationResult(null);

      const result = await apiService.validateMemberImport(file, congregationId);
      setValidationResult(result);
      return result;
    } catch (err: unknown) {
      setError(resolveMemberImportErrorMessage(err, 'Erro ao validar arquivo CSV'));
      throw err;
    } finally {
      setValidating(false);
    }
  }, []);

  const importMembers = useCallback(async (
    file: File,
    congregationId: string | null = null,
    skipDuplicates: boolean = true,
    communicationConsent: boolean = false
  ) => {
    try {
      setImporting(true);
      setError(null);
      setImportResult(null);

      const result = await apiService.importMembers(file, congregationId, skipDuplicates, communicationConsent);
      setImportResult(result);
      return result;
    } catch (err: unknown) {
      setError(resolveMemberImportErrorMessage(err, 'Erro ao importar membros'));
      throw err;
    } finally {
      setImporting(false);
    }
  }, []);

  const reset = useCallback(() => {
    setValidationResult(null);
    setImportResult(null);
    setError(null);
  }, []);

  return {
    validating,
    importing,
    validationResult,
    importResult,
    error,
    setError,
    validateImport,
    importMembers,
    reset,
  };
}

