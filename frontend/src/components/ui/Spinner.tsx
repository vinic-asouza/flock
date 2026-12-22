import { LoaderCircle } from 'lucide-react';
import { clsx } from 'clsx';

export type SpinnerSize = 'sm' | 'md' | 'lg' | 'page' | number;

const SIZE_MAP = {
  sm: 16,
  md: 24,
  lg: 32,
  page: 48,
} as const;

interface SpinnerProps {
  size?: SpinnerSize;
  className?: string;
  /** When false, exposes the icon to assistive tech (default: true if parent provides text). */
  'aria-hidden'?: boolean | 'true' | 'false';
}

function resolveSize(size: SpinnerSize): number {
  if (typeof size === 'number') return size;
  return SIZE_MAP[size];
}

export function Spinner({
  size = 'page',
  className,
  'aria-hidden': ariaHidden = true,
}: SpinnerProps) {
  return (
    <LoaderCircle
      className={clsx('animate-spin text-primary', className)}
      size={resolveSize(size)}
      aria-hidden={ariaHidden}
    />
  );
}
