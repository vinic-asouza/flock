import React, { useId } from 'react';
import { clsx } from 'clsx';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  clickable?: boolean;
  isLoading?: boolean;
  icon?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, clickable, isLoading = false, icon, label, error, helperText, ...props }, ref) => {
    // Usar useId() ao invés de Math.random() para evitar problemas de hidratação
    const generatedId = useId();
    const inputId = props.id || generatedId;

    return (
      <div className="space-y-2">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-sm font-medium text-brand-700"
          >
            {label}
          </label>
        )}
        <div className="relative">
          {icon && (
            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-500">
              {icon}
            </div>
          )}
          <input
            ref={ref}
            id={inputId}
            className={clsx(
              'block w-full rounded-lg border border-primary/15 bg-white py-2 text-[15px] text-foreground placeholder:text-brand-500 font-sans focus:border-accent-500 focus:ring-1 focus:ring-accent-500/25 focus:outline-none transition-colors',
              icon ? 'pl-10 pr-3' : 'px-3',
              clickable && 'cursor-pointer',
              error && 'border-danger focus:border-danger focus:ring-danger/20',
              isLoading && 'opacity-50 cursor-not-allowed',
              className
            )}
            disabled={isLoading || props.disabled}
            {...props}
          />
          {isLoading && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2">
              <div className="w-4 h-4 border-2 border-primary/15 border-t-primary rounded-full animate-spin"></div>
            </div>
          )}
        </div>
        {error && (
          <p className="text-sm text-danger">{error}</p>
        )}
        {helperText && !error && (
          <p className="text-sm text-muted">{helperText}</p>
        )}
      </div>
    );
  }
);
Input.displayName = 'Input'; 