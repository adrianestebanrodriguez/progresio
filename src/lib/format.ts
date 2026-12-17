import type { Currency } from './types';

const CURRENCY_SYMBOL: Record<Currency, string> = {
  COP: '$',
  USD: 'US$',
  EUR: '€',
};

export function currencyDecimals(currency: Currency): number {
  return currency === 'COP' ? 0 : 2;
}

/** Formato de moneda local: $1.234.567 (COP), US$1.234,56 (USD), €1.234,56 (EUR). */
export function formatMoney(value: number, currency: Currency, decimals?: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const d = decimals ?? currencyDecimals(currency);
  const abs = Math.abs(safe);
  const num = new Intl.NumberFormat('es-CO', {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  }).format(abs);
  return `${safe < 0 ? '-' : ''}${CURRENCY_SYMBOL[currency]}${num}`;
}

/** Formato compacto para ejes y cifras grandes: $12,5 M, US$1,2 M. */
export function formatMoneyCompact(value: number, currency: Currency): string {
  const safe = Number.isFinite(value) ? value : 0;
  const abs = Math.abs(safe);
  if (abs < 1000) return formatMoney(safe, currency, 0);
  const num = new Intl.NumberFormat('es-CO', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(abs);
  return `${safe < 0 ? '-' : ''}${CURRENCY_SYMBOL[currency]}${num}`;
}

export function formatNumber(value: number, decimals = 0): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('es-CO', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe);
}

export function formatPct(share: number, decimals = 1): string {
  return `${formatNumber(share * 100, decimals)} %`;
}

const MONTHS_SHORT = [
  'ene', 'feb', 'mar', 'abr', 'may', 'jun',
  'jul', 'ago', 'sep', 'oct', 'nov', 'dic',
];

const MONTHS_LONG = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

/** Fecha ISO (YYYY-MM-DD) -> Date UTC a medianoche. Evita corrimientos por zona horaria. */
export function parseIsoDate(iso: string): Date {
  const [y, m, d] = (iso || '').split('-').map(Number);
  if (!y || !m) return new Date(Date.UTC(2027, 0, 1));
  return new Date(Date.UTC(y, m - 1, d || 1));
}

export function toIsoDate(date: Date): string {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

/** Primer día del mes desplazado `offset` meses desde la fecha dada. */
export function addMonthsIso(iso: string, offset: number): Date {
  const base = parseIsoDate(iso);
  return new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + offset, 1));
}

export function monthKey(date: Date): string {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}`;
}

/** "feb 2027" */
export function monthLabel(date: Date): string {
  return `${MONTHS_SHORT[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

/** "feb 27" */
export function monthLabelShort(date: Date): string {
  return `${MONTHS_SHORT[date.getUTCMonth()]} ${String(date.getUTCFullYear()).slice(2)}`;
}

export function monthRangeLabel(startIso: string, totalMonths: number): string {
  const n = Math.max(1, totalMonths);
  return `${monthLabel(addMonthsIso(startIso, 0))} – ${monthLabel(addMonthsIso(startIso, n - 1))}`;
}

/** "17 dic 2026" a partir de ISO o timestamp. */
export function formatDateShort(value: string | number, withYear = true): string {
  const d = typeof value === 'number' ? new Date(value) : parseIsoDate(value);
  if (typeof value === 'number') {
    return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}${withYear ? ` ${d.getFullYear()}` : ''}`;
  }
  return `${d.getUTCDate()} ${MONTHS_SHORT[d.getUTCMonth()]}${withYear ? ` ${d.getUTCFullYear()}` : ''}`;
}

/** "17 de diciembre de 2026" */
export function formatDateLong(value: string | number): string {
  const iso = typeof value === 'number' ? new Date(value).toISOString().slice(0, 10) : value;
  const d = parseIsoDate(iso);
  return `${d.getUTCDate()} de ${MONTHS_LONG[d.getUTCMonth()]} de ${d.getUTCFullYear()}`;
}

export function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

/** Primer día del mes siguiente en formato YYYY-MM-01. */
export function nextMonthStartIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-01`;
}

export function relativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp;
  if (diff < 45_000) return 'hace un momento';
  const minutes = Math.round(diff / 60_000);
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.round(hours / 24);
  return `hace ${days} d`;
}

export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'proyecto';
}

export function truncate(text: string, max: number): string {
  const clean = (text || '').trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}
