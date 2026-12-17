import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

type Tone = 'neutral' | 'accent' | 'positive' | 'negative' | 'warning';

const TONE: Record<Tone, string> = {
  neutral: '',
  accent: 'badge-accent',
  positive: 'badge-positive',
  negative: 'badge-negative',
  warning: 'badge-warning',
};

export function Pill({
  children,
  tone = 'neutral',
  large = false,
  className,
}: {
  children: ReactNode;
  tone?: Tone;
  large?: boolean;
  className?: string;
}) {
  return <span className={cn('badge', large && 'badge-lg', TONE[tone], className)}>{children}</span>;
}

export function powerTone(value: string): Tone {
  if (value === 'Alto') return 'accent';
  if (value === 'Bajo') return 'neutral';
  return 'neutral';
}

export function positionTone(value: string): Tone {
  if (value === 'A favor') return 'positive';
  if (value === 'En contra') return 'negative';
  return 'warning';
}

export function feasibilityTone(value: string): Tone {
  if (value === 'Alta') return 'positive';
  if (value === 'Baja') return 'negative';
  return 'warning';
}

export function budgetLevelTone(value: string): Tone {
  if (value === 'Bajo') return 'positive';
  if (value === 'Alto') return 'warning';
  return 'accent';
}
