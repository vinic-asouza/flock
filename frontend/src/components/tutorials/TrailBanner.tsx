'use client';

import { Rocket } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { getTrailGuides } from '@/lib/tutorials/registry';

interface TrailBannerProps {
  onStartTrail: (slug: string) => void;
}

export function TrailBanner({ onStartTrail }: TrailBannerProps) {
  const trail = getTrailGuides();
  const firstGuide = trail[0];

  return (
    <div className="bg-primary/5 border border-primary/30 rounded-lg p-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Rocket size={20} className="text-primary shrink-0" />
            <h2 className="text-lg font-semibold text-foreground">
              Primeiros passos no Flock
            </h2>
          </div>
          <p className="text-sm text-muted">
            Configure sua igreja em {trail.length} passos simples
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            {trail.map((guide, index) => (
              <button
                key={guide.slug}
                type="button"
                onClick={() => onStartTrail(guide.slug)}
                aria-label={guide.title}
                title={guide.title}
                className="inline-flex items-center gap-1.5 rounded text-xs text-muted transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2"
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-primary/10 bg-white text-[10px] font-medium">
                  {index + 1}
                </span>
                <span className="hidden max-w-[120px] truncate sm:inline">
                  {guide.title}
                </span>
              </button>
            ))}
          </div>
        </div>
        {firstGuide && (
          <Button
            onClick={() => onStartTrail(firstGuide.slug)}
            className="shrink-0 w-full sm:w-auto"
          >
            Começar trilha →
          </Button>
        )}
      </div>
    </div>
  );
}
