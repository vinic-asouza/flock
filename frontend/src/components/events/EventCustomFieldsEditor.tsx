'use client';

import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import type { EventCustomField, EventCustomFieldType } from '@/types';

const TYPE_OPTIONS: Array<{ value: EventCustomFieldType; label: string }> = [
  { value: 'text', label: 'Texto curto' },
  { value: 'number', label: 'Número' },
  { value: 'boolean', label: 'Sim/Não' },
  { value: 'select', label: 'Lista de opções' },
];

const MAX_FIELDS = 10;

function newFieldId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `00000000-0000-4000-8000-${Date.now().toString(16).padStart(12, '0')}`.slice(0, 36);
}

export function EventCustomFieldsEditor({
  fields,
  onChange,
}: {
  fields: EventCustomField[];
  onChange: (next: EventCustomField[]) => void;
}) {
  const updateField = (id: string, patch: Partial<EventCustomField>) => {
    onChange(
      fields.map((field) => (field.id === id ? { ...field, ...patch } : field))
    );
  };

  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= fields.length) return;
    const next = [...fields];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    onChange(next.map((field, sort_order) => ({ ...field, sort_order })));
  };

  const addField = () => {
    if (fields.length >= MAX_FIELDS) return;
    onChange([
      ...fields,
      {
        id: newFieldId(),
        label: '',
        type: 'text',
        sort_order: fields.length,
      },
    ]);
  };

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-medium text-foreground">Campos da inscrição</h3>
        <p className="mt-0.5 text-xs text-muted">
          Todos opcionais. Não alteram o número de vagas. Até {MAX_FIELDS}.
        </p>
      </div>

      {fields.length === 0 ? (
        <p className="rounded-lg border border-dashed border-primary/10 bg-canvas/70 px-3 py-4 text-sm text-muted">
          Nenhum campo personalizado. Opcional — até {MAX_FIELDS}.
        </p>
      ) : (
        <ul className="space-y-3">
          {fields.map((field, index) => {
            const locked = Boolean(field.has_answers);
            return (
              <li
                key={field.id}
                className="space-y-2 rounded-lg border border-primary/10 bg-white p-3"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-muted">Campo {index + 1}</span>
                  {locked ? (
                    <span
                      className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-600/20"
                      title="Este campo já possui respostas e não pode ser removido, renomeado ou ter o tipo alterado"
                    >
                      Com respostas
                    </span>
                  ) : null}
                  <div className="ml-auto flex items-center gap-1">
                    <button
                      type="button"
                      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-muted hover:bg-canvas disabled:opacity-40"
                      onClick={() => move(index, -1)}
                      disabled={index === 0}
                      aria-label="Mover campo para cima"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-muted hover:bg-canvas disabled:opacity-40"
                      onClick={() => move(index, 1)}
                      disabled={index === fields.length - 1}
                      aria-label="Mover campo para baixo"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-muted hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                      onClick={() =>
                        onChange(
                          fields
                            .filter((item) => item.id !== field.id)
                            .map((item, sort_order) => ({ ...item, sort_order }))
                        )
                      }
                      disabled={locked}
                      title={locked ? 'Campo com respostas não pode ser removido' : 'Remover campo'}
                      aria-label="Remover campo"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <Input
                  label="Rótulo"
                  value={field.label}
                  onChange={(e) => updateField(field.id, { label: e.target.value })}
                  disabled={locked}
                  maxLength={80}
                  className="text-base"
                />
                <Select
                  label="Tipo"
                  value={field.type}
                  onChange={(value) => {
                    const type = value as EventCustomFieldType;
                    updateField(field.id, {
                      type,
                      options: type === 'select' ? field.options || ['', ''] : undefined,
                    });
                  }}
                  options={TYPE_OPTIONS}
                  disabled={locked}
                />
                {field.type === 'select' ? (
                  <div>
                    <label className="mb-1 block text-sm font-medium text-foreground">
                      Opções (uma por linha, mín. 2)
                    </label>
                    <textarea
                      value={(field.options || []).join('\n')}
                      onChange={(e) =>
                        updateField(field.id, {
                          options: e.target.value.split('\n').slice(0, 20),
                        })
                      }
                      disabled={locked}
                      rows={3}
                      className="w-full rounded-md border border-primary/10 px-3 py-2 text-base text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:bg-canvas"
                    />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <Button
        type="button"
        variant="secondary"
        className="min-h-11"
        onClick={addField}
        disabled={fields.length >= MAX_FIELDS}
      >
        <Plus className="mr-2 h-4 w-4" />
        Adicionar campo
        {fields.length >= MAX_FIELDS ? ' (máx. 10)' : ''}
      </Button>
    </div>
  );
}
