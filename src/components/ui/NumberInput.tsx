'use client';

import { useState, type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

type BaseProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'value' | 'onChange' | 'type' | 'min' | 'max' | 'step'
>;

export interface NumberInputProps extends BaseProps {
  value: number;
  onValueChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Permite decimales (cantidad, costo). Si es false, redondea a entero (meses). */
  decimal?: boolean;
}

function clamp(n: number, min: number, max: number | undefined): number {
  let v = n;
  if (max !== undefined) v = Math.min(v, max);
  return Math.max(v, min);
}

function display(value: number, decimal: boolean): string {
  if (!Number.isFinite(value)) return '0';
  if (!decimal) return String(Math.round(value));
  return String(Math.round(value * 100) / 100);
}

/** Campo numérico controlado que permite escribir sin pelear con el formateo. */
export function NumberInput({
  value,
  onValueChange,
  min = 0,
  max,
  step,
  decimal = false,
  className,
  onFocus,
  onBlur,
  ...rest
}: NumberInputProps) {
  const [text, setText] = useState<string | null>(null);
  const shown = text ?? display(value, decimal);

  return (
    <input
      {...rest}
      type="number"
      inputMode={decimal ? 'decimal' : 'numeric'}
      className={cn('input input-num', className)}
      min={min}
      max={max}
      step={step ?? (decimal ? 'any' : 1)}
      value={shown}
      onFocus={(e) => {
        setText(decimal ? display(value, true) : String(value));
        onFocus?.(e);
      }}
      onChange={(e) => {
        const raw = e.target.value;
        setText(raw);
        if (raw.trim() === '') return;
        const parsed = Number(raw.replace(',', '.'));
        if (!Number.isFinite(parsed)) return;
        const next = clamp(decimal ? parsed : Math.round(parsed), min, max);
        onValueChange(next);
      }}
      onBlur={(e) => {
        const raw = text;
        if (raw !== null && raw.trim() !== '') {
          const parsed = Number(raw.replace(',', '.'));
          if (Number.isFinite(parsed)) {
            onValueChange(clamp(decimal ? parsed : Math.round(parsed), min, max));
          }
        }
        setText(null);
        onBlur?.(e);
      }}
    />
  );
}
