'use client';

import React, { Fragment, useCallback, useEffect, useId, useState } from 'react';
import { Transition, TransitionChild } from '@headlessui/react';
import { X } from 'lucide-react';
import { clsx } from 'clsx';

/** Classes padrão da área de ações do footer do Modal (padding + stack mobile). */
export const MODAL_FOOTER_CLASS =
  'flex flex-col-reverse gap-2 p-4 sm:flex-row sm:justify-end sm:gap-3 sm:p-6';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: React.ReactNode;
  /** Ícone ou bloco à esquerda do título (ex.: modais do painel). */
  leading?: React.ReactNode;
  /** Ações no header antes do botão fechar (ex.: Exportar). */
  headerActions?: React.ReactNode;
  children: React.ReactNode;
  /**
   * Slot fixo abaixo do body (não rola). Use para Cancelar/Confirmar —
   * não coloque barra de ações dentro de `children`.
   */
  footer?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl';
  showCloseButton?: boolean;
  closeOnOverlayClick?: boolean;
  closeOnEscape?: boolean;
  /** Quando false, o body não rola — o filho controla o scroll (ex.: layout 2 colunas). */
  scrollBody?: boolean;
  contentClassName?: string;
  /** Classes extras no painel (altura fixa, etc.). */
  panelClassName?: string;
}

export function Modal({
  isOpen,
  onClose,
  title,
  description,
  leading,
  headerActions,
  children,
  footer,
  size = 'md',
  showCloseButton = true,
  closeOnOverlayClick = true,
  closeOnEscape = true,
  scrollBody = true,
  contentClassName,
  panelClassName,
}: ModalProps) {
  const titleId = useId();
  // Callback refs: Transition unmounts children when closed, so effects must
  // re-run when the DOM nodes actually mount (plain refs stay null on open).
  const [overlayEl, setOverlayEl] = useState<HTMLDivElement | null>(null);
  const [modalEl, setModalEl] = useState<HTMLDivElement | null>(null);
  const overlayRef = useCallback((node: HTMLDivElement | null) => {
    setOverlayEl(node);
  }, []);
  const modalRef = useCallback((node: HTMLDivElement | null) => {
    setModalEl(node);
  }, []);

  // Encolher o overlay à visual viewport (teclado iOS)
  useEffect(() => {
    if (!isOpen || !overlayEl) return;
    const vv = window.visualViewport;
    if (!vv) return;

    const sync = () => {
      overlayEl.style.top = `${vv.offsetTop}px`;
      overlayEl.style.height = `${vv.height}px`;
      overlayEl.style.bottom = 'auto';
    };

    sync();
    vv.addEventListener('resize', sync);
    vv.addEventListener('scroll', sync);
    return () => {
      vv.removeEventListener('resize', sync);
      vv.removeEventListener('scroll', sync);
      overlayEl.style.height = '';
      overlayEl.style.top = '';
      overlayEl.style.bottom = '';
    };
  }, [isOpen, overlayEl]);

  // Fechar modal com Escape + scroll lock (unlock after leave via afterLeave)
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && closeOnEscape) {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen, onClose, closeOnEscape]);

  const unlockBodyScroll = useCallback(() => {
    document.body.style.overflow = 'unset';
  }, []);

  useEffect(() => {
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, []);

  // Focus trap — preferir primeiro campo de formulário (não o botão fechar)
  useEffect(() => {
    if (!isOpen || !modalEl) return;

    const focusableElements = modalEl.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    const firstElement = focusableElements[0] as HTMLElement | undefined;
    const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement | undefined;
    const firstField = modalEl.querySelector(
      'input, select, textarea'
    ) as HTMLElement | null;
    const initialFocus = firstField ?? firstElement;

    const handleTabKey = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || !firstElement || !lastElement) return;
      if (event.shiftKey) {
        if (document.activeElement === firstElement) {
          event.preventDefault();
          lastElement.focus();
        }
      } else if (document.activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    };

    document.addEventListener('keydown', handleTabKey);
    initialFocus?.focus();

    return () => {
      document.removeEventListener('keydown', handleTabKey);
    };
  }, [isOpen, modalEl]);

  const sizeClasses = {
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
    '2xl': 'max-w-6xl',
    '3xl': 'max-w-7xl',
  };

  return (
    <Transition show={isOpen} as={Fragment} afterLeave={unlockBodyScroll}>
      <div
        ref={overlayRef}
        className="fixed inset-0 z-50 flex items-end justify-center sm:items-center p-0 sm:p-4 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
      >
        <TransitionChild
          as={Fragment}
          enter="ease-out duration-200"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-150"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div
            className="absolute inset-0 bg-primary/40"
            onClick={closeOnOverlayClick ? onClose : undefined}
          />
        </TransitionChild>

        <TransitionChild
          as={Fragment}
          enter="ease-out duration-200"
          enterFrom="opacity-0 translate-y-full sm:translate-y-2 sm:scale-[0.98]"
          enterTo="opacity-100 translate-y-0 sm:scale-100"
          leave="ease-in duration-150"
          leaveFrom="opacity-100 translate-y-0 sm:scale-100"
          leaveTo="opacity-0 translate-y-full sm:translate-y-2 sm:scale-[0.98]"
        >
          <div
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className={clsx(
              'relative bg-white shadow-sm w-full overflow-hidden flex flex-col',
              'max-h-full sm:max-h-[min(90dvh,90%)]',
              'rounded-t-xl sm:rounded-xl',
              'mx-0 sm:mx-auto',
              sizeClasses[size],
              panelClassName
            )}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 shrink-0 px-4 py-4 sm:p-6 border-b border-primary/10">
              <div className="flex items-start gap-3 min-w-0 flex-1">
                {leading ? <div className="shrink-0">{leading}</div> : null}
                <div className="min-w-0">
                  <h2 id={titleId} className="text-base sm:text-lg font-semibold text-primary break-words">{title}</h2>
                  {description ? (
                    <div className="text-sm text-muted mt-1">{description}</div>
                  ) : null}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {headerActions}
                {showCloseButton && (
                  <button
                    type="button"
                    onClick={onClose}
                    className="inline-flex items-center justify-center min-h-11 min-w-11 rounded-lg text-brand-500 hover:text-primary hover:bg-accent-50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 focus-visible:ring-offset-2"
                    aria-label="Fechar modal"
                  >
                    <X size={20} />
                  </button>
                )}
              </div>
            </div>

            {/* Content */}
            <div
              className={clsx(
                'flex-1 min-h-0 overflow-x-hidden overscroll-contain [&_input]:scroll-mb-24 [&_select]:scroll-mb-24 [&_textarea]:scroll-mb-24',
                scrollBody ? 'overflow-y-auto' : 'overflow-hidden flex flex-col',
                contentClassName
              )}
            >
              {children}
            </div>

            {footer ? (
              <div className="shrink-0 border-t border-primary/10 bg-canvas">
                {footer}
              </div>
            ) : null}
          </div>
        </TransitionChild>
      </div>
    </Transition>
  );
}