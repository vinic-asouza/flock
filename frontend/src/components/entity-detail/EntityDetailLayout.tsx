'use client';

import type { ReactNode } from 'react';
import { clsx } from 'clsx';

export function EntityDetailLayout({
  aside,
  children,
  className,
  splitFrom = 'md',
}: {
  aside: ReactNode;
  children: ReactNode;
  className?: string;
  /** Viewport em que o aside passa a ficar ao lado do conteúdo. Ensino usa `xl` por causa das 5 abas. */
  splitFrom?: 'md' | 'lg' | 'xl';
}) {
  const splitRow =
    splitFrom === 'xl'
      ? 'xl:flex-row xl:items-start xl:gap-6'
      : splitFrom === 'lg'
        ? 'lg:flex-row lg:items-start lg:gap-6'
        : 'md:flex-row md:items-start md:gap-6';
  const asideSplit =
    splitFrom === 'xl'
      ? 'xl:sticky xl:top-4 xl:w-[340px] 2xl:w-[360px]'
      : splitFrom === 'lg'
        ? 'lg:sticky lg:top-4 lg:w-[340px] xl:w-[360px]'
        : 'md:sticky md:top-4 md:w-[340px] lg:w-[360px]';

  return (
    <div className={clsx('flex flex-col gap-4', splitRow, className)}>
      <aside className={clsx('flex w-full shrink-0 flex-col gap-4', asideSplit)}>
        {aside}
      </aside>
      <div className="min-w-0 flex-1 space-y-4">{children}</div>
    </div>
  );
}
