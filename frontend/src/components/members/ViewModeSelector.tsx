'use client';

import { List, Grid3X3 } from 'lucide-react';

export type ViewMode = 'list' | 'card';

interface ViewModeSelectorProps {
  mode: ViewMode;
  onModeChange: (mode: ViewMode) => void;
}

export function ViewModeSelector({ mode, onModeChange }: ViewModeSelectorProps) {
  return (
    <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
      <button
        onClick={() => onModeChange('list')}
        className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
          mode === 'list'
            ? 'bg-white text-foreground border border-primary/10'
            : 'text-muted hover:text-foreground'
        }`}
        title="Visualização em lista"
      >
        <List size={16} />
        Compacto
      </button>
      <button
        onClick={() => onModeChange('card')}
        className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
          mode === 'card'
            ? 'bg-white text-foreground border border-primary/10'
            : 'text-muted hover:text-foreground'
        }`}
        title="Visualização em cards"
      >
        <Grid3X3 size={16} />
        Detalhado
      </button>
    </div>
  );
}
