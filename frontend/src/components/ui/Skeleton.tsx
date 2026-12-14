import { clsx } from 'clsx';

interface SkeletonProps {
  className?: string;
}

/** Base pulse block for loading placeholders. Prefer over ad-hoc bg-gray-200 divs. */
export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      className={clsx('animate-pulse rounded bg-gray-200', className)}
      aria-hidden
    />
  );
}
