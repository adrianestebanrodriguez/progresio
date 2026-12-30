/**
 * Vigencia máxima de la información del radar web: solo fuentes y
 * convocatorias dentro de los últimos 18 meses. El corte se calcula en
 * tiempo de ejecución (nunca hardcodear una fecha).
 */

export const FUNDING_MAX_AGE_MONTHS = 18;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** Fecha local en formato YYYY-MM-DD. */
export function toISODateOnly(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** Inicio del período permitido: hoy menos 18 meses (00:00 local). */
export function fundingCutoffDate(now: Date = new Date()): Date {
  const cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  cutoff.setMonth(cutoff.getMonth() - FUNDING_MAX_AGE_MONTHS);
  return cutoff;
}

/** Corte de vigencia en formato YYYY-MM-DD (p. ej. para `start_date` de Tavily). */
export function fundingCutoffISODate(now: Date = new Date()): string {
  return toISODateOnly(fundingCutoffDate(now));
}

const MONTHS_ES: Record<string, number> = {
  enero: 1,
  febrero: 2,
  marzo: 3,
  abril: 4,
  mayo: 5,
  junio: 6,
  julio: 7,
  agosto: 8,
  septiembre: 9,
  setiembre: 9,
  octubre: 10,
  noviembre: 11,
  diciembre: 12,
};

/**
 * Extrae una fecha en formato YYYY-MM-DD desde los formatos habituales:
 * ISO (`2026-09-30`, `2026-09-30T…`), `30 de septiembre de 2026`,
 * `30/09/2026` y fechas RFC de Tavily (`Tue, 11 Mar 2025 17:00:00 GMT`).
 * Devuelve null si no encuentra ninguna fecha.
 */
export function dateOnlyKey(value: unknown): string | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : toISODateOnly(value);
  }
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (!text) return null;

  const iso = text.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;

  const spanish = text.match(/(\d{1,2})\s+de\s+([a-záéíóúñ]+)\s+de\s+(\d{4})/i);
  if (spanish) {
    const month = MONTHS_ES[spanish[2].toLowerCase()];
    if (month) return `${spanish[3]}-${pad2(month)}-${pad2(Number(spanish[1]))}`;
  }

  const slash = text.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (slash) return `${slash[3]}-${pad2(Number(slash[2]))}-${pad2(Number(slash[1]))}`;

  const parsed = Date.parse(text);
  if (!Number.isNaN(parsed)) {
    const d = new Date(parsed);
    return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
  }
  return null;
}

/** true si la fecha extraíble de `value` está antes del corte (YYYY-MM-DD). */
export function isBeforeCutoff(value: unknown, cutoffISODate: string): boolean {
  const key = dateOnlyKey(value);
  return key !== null && key < cutoffISODate;
}
