'use client';

import React from 'react';
import { clsx } from 'clsx';

interface PageHeaderProps {
  title: string;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

/**
 * Componente PageHeader padronizado para títulos de páginas
 * Padroniza: text-2xl font-semibold tracking-tight text-primary para título
 * Padroniza: text-sm text-muted mt-1 para subtítulo
 */
export function PageHeader({
  title,
  subtitle,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <div
      className={clsx(
        'flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between',
        className
      )}
    >
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight text-primary">{title}</h1>
        {subtitle ? (
          <p className="mt-1 break-words text-sm text-muted">{subtitle}</p>
        ) : null}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 sm:justify-end sm:shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}
