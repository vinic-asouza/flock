import { ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
  className?: string;
}

export function Card({ children, className = '' }: CardProps) {
  return (
    <div className={`bg-white rounded-xl border border-primary/10 p-4 shadow-none ${className}`}>
      {children}
    </div>
  );
}
