'use client';

import { Dialog, DialogBackdrop, DialogPanel } from '@headlessui/react';
import { X } from 'lucide-react';
import { MainNavLinks } from '@/components/main/MainNavLinks';
import { SidebarBrand } from '@/components/main/SidebarBrand';
import { SidebarAccount } from '@/components/main/SidebarAccount';
import { SHELL_SURFACE_CLASS } from '@/components/main/shellStyles';

type MobileNavDrawerProps = {
  open: boolean;
  onClose: () => void;
};

export function MobileNavDrawer({ open, onClose }: MobileNavDrawerProps) {
  return (
    <Dialog open={open} onClose={onClose} className="relative z-50 md:hidden">
      <DialogBackdrop
        transition
        className="fixed inset-0 bg-black/40 transition data-closed:opacity-0 data-enter:duration-200 data-leave:duration-150"
      />

      <div className="fixed inset-0 flex justify-start">
        <DialogPanel
          transition
          className={`flex h-full w-72 max-w-[85vw] flex-col shadow-xl pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] transition data-closed:-translate-x-full data-enter:duration-200 data-leave:duration-150 ${SHELL_SURFACE_CLASS}`}
        >
          <SidebarBrand
            trailing={
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center justify-center rounded-lg min-h-11 min-w-11 text-white/70 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                aria-label="Fechar menu"
              >
                <X size={20} />
              </button>
            }
          />

          <div className="flex flex-1 flex-col min-h-0">
            <MainNavLinks onNavigate={onClose} />
            <SidebarAccount onNavigate={onClose} />
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
