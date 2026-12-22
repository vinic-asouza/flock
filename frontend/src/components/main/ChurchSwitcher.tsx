'use client';

import { useState } from 'react';
import { Building2, ChevronDown } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';

type ChurchSwitcherProps = {
  /** Dark styles for primary sidebar / drawer. */
  variant?: 'default' | 'onPrimary';
};

export function ChurchSwitcher({ variant = 'default' }: ChurchSwitcherProps) {
  const { memberships, activeChurchId, switchChurch, user } = useAuth();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  if (memberships.length <= 1) {
    return null;
  }

  const active = memberships.find((m) => m.churchId === activeChurchId);
  const onPrimary = variant === 'onPrimary';
  const label = active?.churchName || user?.name || 'Igreja';

  const handleSelect = async (churchId: string) => {
    if (churchId === activeChurchId) {
      setOpen(false);
      return;
    }
    setLoading(true);
    try {
      await switchChurch(churchId);
      setOpen(false);
      window.location.reload();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative">
      {onPrimary ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          disabled={loading}
          className="flex w-full items-center justify-between gap-2 min-h-9 rounded-md border border-white/15 bg-white/5 px-2.5 text-sm font-medium text-white hover:bg-white/10 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            <Building2 className="h-4 w-4 shrink-0" />
            <span className="truncate max-w-[11rem]">{label}</span>
          </span>
          <ChevronDown className="h-4 w-4 shrink-0" />
        </button>
      ) : (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="gap-2"
          onClick={() => setOpen((v) => !v)}
          disabled={loading}
        >
          <Building2 className="h-4 w-4 shrink-0" />
          <span className="max-w-[72px] sm:max-w-[140px] truncate">{label}</span>
          <ChevronDown className="h-4 w-4 shrink-0" />
        </Button>
      )}
      {open && (
        <div
          className={`absolute z-50 mt-1 rounded-md border shadow-lg ${
            onPrimary
              ? 'left-0 right-0 border-white/15 bg-[#0d0a2e] text-white'
              : 'right-0 left-auto w-56 border-gray-200 bg-white'
          }`}
        >
          {memberships.map((m) => (
            <button
              key={m.churchId}
              type="button"
              className={`w-full text-left px-3 py-2 text-sm transition-colors ${
                onPrimary
                  ? m.churchId === activeChurchId
                    ? 'bg-white/15 font-medium'
                    : 'hover:bg-white/10'
                  : m.churchId === activeChurchId
                    ? 'bg-primary/5 font-medium'
                    : 'hover:bg-gray-50'
              }`}
              onClick={() => void handleSelect(m.churchId)}
            >
              {m.churchName}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
