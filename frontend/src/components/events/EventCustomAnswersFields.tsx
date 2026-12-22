'use client';

import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import type { EventCustomAnswers, EventCustomField } from '@/types';

export function EventCustomAnswersFields({
  fields,
  answers,
  onChange,
}: {
  fields: EventCustomField[];
  answers: EventCustomAnswers;
  onChange: (next: EventCustomAnswers) => void;
}) {
  if (!fields.length) return null;

  const setAnswer = (id: string, value: string | number | boolean | null) => {
    const next = { ...answers };
    if (value === null || value === '' || value === undefined) {
      delete next[id];
    } else {
      next[id] = value;
    }
    onChange(next);
  };

  return (
    <div className="space-y-3">
      <div>
        <h4 className="text-sm font-medium text-foreground">Campos da inscrição</h4>
        <p className="text-xs text-muted">Opcionais</p>
      </div>
      {fields.map((field) => {
        const value = answers[field.id];
        if (field.type === 'boolean') {
          return (
            <label key={field.id} className="flex min-h-11 items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-primary/20 text-primary focus:ring-primary"
                checked={value === true}
                onChange={(e) => setAnswer(field.id, e.target.checked ? true : null)}
              />
              <span>{field.label}</span>
            </label>
          );
        }
        if (field.type === 'select') {
          return (
            <Select
              key={field.id}
              label={field.label}
              value={typeof value === 'string' ? value : ''}
              onChange={(v) => setAnswer(field.id, v || null)}
              options={[
                { value: '', label: 'Não informado' },
                ...(field.options || []).map((opt) => ({ value: opt, label: opt })),
              ]}
            />
          );
        }
        if (field.type === 'number') {
          return (
            <Input
              key={field.id}
              label={field.label}
              type="number"
              value={value == null || value === '' ? '' : String(value)}
              onChange={(e) => {
                const raw = e.target.value;
                if (!raw) {
                  setAnswer(field.id, null);
                  return;
                }
                const num = Number(raw);
                setAnswer(field.id, Number.isFinite(num) ? num : null);
              }}
              className="text-base"
            />
          );
        }
        return (
          <Input
            key={field.id}
            label={field.label}
            value={typeof value === 'string' ? value : ''}
            onChange={(e) => setAnswer(field.id, e.target.value)}
            maxLength={200}
            className="text-base"
          />
        );
      })}
    </div>
  );
}

export function formatCustomAnswerValue(
  field: EventCustomField,
  value: string | number | boolean | null | undefined
): string {
  if (value === null || value === undefined || value === '') return '—';
  if (field.type === 'boolean') return value === true ? 'Sim' : 'Não';
  return String(value);
}
