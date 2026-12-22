import { clsx } from 'clsx';
import { Spinner, type SpinnerSize } from './Spinner';

type PageLoadingVariant = 'fullScreen' | 'section';

interface PageLoadingStateProps {
  label?: string;
  variant?: PageLoadingVariant;
  spinnerSize?: SpinnerSize;
  className?: string;
}

/**
 * Canonical waiting feedback: official Spinner + copy.
 * - fullScreen: auth/shell/gates
 * - section: lists refetch, detail pages, Suspense fallbacks
 */
export function PageLoadingState({
  label = 'Carregando…',
  variant = 'section',
  spinnerSize,
  className,
}: PageLoadingStateProps) {
  const resolvedSize = spinnerSize ?? (variant === 'fullScreen' ? 'page' : 'lg');

  return (
    <div
      role="status"
      aria-busy="true"
      aria-live="polite"
      className={clsx(
        'flex flex-col items-center justify-center text-center',
        variant === 'fullScreen' && 'min-h-screen bg-app',
        variant === 'section' && 'py-16',
        className,
      )}
    >
      <Spinner size={resolvedSize} className="mb-4" />
      <p className="text-sm text-gray-500">{label}</p>
    </div>
  );
}
