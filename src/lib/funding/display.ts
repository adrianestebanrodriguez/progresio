import { formatDateShort } from '../format';
import type { FitConfidence, FunderStatus, FunderTicket, GapStatus } from '../types';

type Tone = 'neutral' | 'accent' | 'positive' | 'negative' | 'warning';

function groupNumber(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  const [int, dec] = String(rounded).split('.');
  const withDots = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return dec ? `${withDots},${dec}` : withDots;
}

/** Rango de ticket en su moneda original, sin conversiones. */
export function formatTicket(ticket: FunderTicket): string {
  if (ticket.min === null && ticket.max === null) return 'Sin monto en la fuente';
  const cur = ticket.currency || 'moneda original';
  if (ticket.min !== null && ticket.max !== null) {
    return `${cur} ${groupNumber(ticket.min)} – ${groupNumber(ticket.max)}`;
  }
  if (ticket.min !== null) return `Desde ${cur} ${groupNumber(ticket.min)}`;
  return `Hasta ${cur} ${groupNumber(ticket.max ?? 0)}`;
}

export function fitTone(score: number, eligible = true): Tone {
  if (!eligible) return 'negative';
  if (score >= 60) return 'positive';
  if (score >= 30) return 'warning';
  return 'negative';
}

export function statusTone(status: FunderStatus): Tone {
  if (status === 'prioridad') return 'positive';
  if (status === 'evaluar') return 'warning';
  return 'neutral';
}

export function gapTone(status: GapStatus): Tone {
  if (status === 'cumple') return 'positive';
  if (status === 'parcial') return 'warning';
  if (status === 'no cumple') return 'negative';
  return 'warning';
}

export function confidenceTone(confidence: FitConfidence): Tone {
  if (confidence === 'Alta') return 'positive';
  if (confidence === 'Media') return 'warning';
  return 'neutral';
}

export function levelTone(level: 'Alto' | 'Medio' | 'Bajo'): Tone {
  if (level === 'Alto') return 'accent';
  if (level === 'Medio') return 'warning';
  return 'neutral';
}

export function effortTone(level: 'Alto' | 'Medio' | 'Bajo'): Tone {
  if (level === 'Bajo') return 'positive';
  if (level === 'Medio') return 'warning';
  return 'negative';
}

export function dofaPriorityTone(priority: 'Alta' | 'Media' | 'Baja'): Tone {
  if (priority === 'Alta') return 'accent';
  if (priority === 'Media') return 'warning';
  return 'neutral';
}

/** Fecha legible y determinista (sin hora) para marcas de tiempo ISO. */
export function formatRunDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const day = iso.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return '—';
  return formatDateShort(day);
}

export function sourceHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}
