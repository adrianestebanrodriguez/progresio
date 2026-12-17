'use client';

import { Plus, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Button } from './Button';

export function StringListEditor({
  value,
  onChange,
  placeholder,
  addLabel = 'Agregar',
  minRows = 0,
  compact = false,
  numbered = false,
  ariaLabel,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  addLabel?: string;
  minRows?: number;
  compact?: boolean;
  numbered?: boolean;
  ariaLabel?: string;
}) {
  const rows = value.length > 0 ? value : [''];
  const canRemove = value.length > Math.max(1, minRows);

  const setAt = (index: number, text: string) => {
    const next = [...rows];
    next[index] = text;
    onChange(next);
  };

  const removeAt = (index: number) => {
    const next = rows.filter((_, i) => i !== index);
    onChange(next.length > 0 ? next : ['']);
  };

  const add = () => onChange([...rows, '']);

  return (
    <div className="flex flex-col gap-1.5">
      {rows.map((row, i) => (
        <div key={i} className="flex items-start gap-1.5">
          {numbered ? (
            <span className="mt-1 w-4 shrink-0 text-right text-[12px] text-muted tabular">{i + 1}.</span>
          ) : null}
          <textarea
            className={cn('textarea textarea-sm flex-1', !compact && 'min-h-[44px]')}
            value={row}
            rows={1}
            placeholder={placeholder}
            aria-label={ariaLabel ? `${ariaLabel} ${i + 1}` : undefined}
            onChange={(e) => setAt(i, e.target.value)}
          />
          <Button
            variant="ghost"
            size="sm"
            iconOnly
            className="mt-0.5 shrink-0"
            disabled={!canRemove}
            onClick={() => removeAt(i)}
            aria-label={`Quitar elemento ${i + 1}`}
            title={canRemove ? 'Quitar' : 'Debe quedar al menos un elemento'}
          >
            <X size={14} aria-hidden="true" />
          </Button>
        </div>
      ))}
      <div>
        <Button variant="ghost" size="sm" onClick={add}>
          <Plus size={14} aria-hidden="true" />
          {addLabel}
        </Button>
      </div>
    </div>
  );
}
