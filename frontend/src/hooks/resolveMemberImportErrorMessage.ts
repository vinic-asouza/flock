/**
 * Extrai mensagem amigável de erros do import CSV.
 * O interceptor de `api.ts` rejeita Error com `message` + `details` (sem `response`).
 */
export function resolveMemberImportErrorMessage(
  err: unknown,
  fallback: string
): string {
  if (err && typeof err === 'object' && 'response' in err) {
    const axiosError = err as {
      response?: {
        data?: { error?: string; details?: string | string[] };
        status?: number;
      };
      message?: string;
    };
    let errorMessage = fallback;
    if (axiosError.response?.data?.details) {
      errorMessage = Array.isArray(axiosError.response.data.details)
        ? axiosError.response.data.details.join(', ')
        : axiosError.response.data.details;
    } else if (axiosError.response?.data?.error) {
      errorMessage = axiosError.response.data.error;
    } else if (axiosError.message) {
      errorMessage = axiosError.message;
    }

    if (
      errorMessage.toLowerCase().includes('limite') ||
      axiosError.response?.status === 403
    ) {
      return 'Limite de membros atingido. A quantidade de membros no arquivo CSV ultrapassa o limite do seu plano atual.';
    }
    return errorMessage;
  }

  if (err instanceof Error) {
    const withMeta = err as Error & {
      details?: string | string[];
      status?: number;
    };
    if (withMeta.details !== undefined && withMeta.details !== null && withMeta.details !== '') {
      const detailsText = Array.isArray(withMeta.details)
        ? withMeta.details.join(', ')
        : String(withMeta.details);
      if (
        detailsText.toLowerCase().includes('limite') ||
        withMeta.status === 403
      ) {
        return 'Limite de membros atingido. A quantidade de membros no arquivo CSV ultrapassa o limite do seu plano atual.';
      }
      return detailsText;
    }
    return err.message || fallback;
  }

  return fallback;
}
