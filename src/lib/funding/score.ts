import type {
  FitAssessment,
  FitConfidence,
  FitDimension,
  FitRating,
  Funder,
  FunderStatus,
} from '../types';

export interface FitDimensionDef {
  id: string;
  label: string;
  weight: number;
  description: string;
}

/**
 * Dimensiones estándar de encaje. La IA califica 0–3 con evidencia y el
 * código pondera y normaliza: la puntuación siempre es reproducible.
 */
export const FIT_DIMENSIONS: FitDimensionDef[] = [
  {
    id: 'thesis',
    label: 'Alineación temática',
    weight: 0.15,
    description: 'Coincidencia entre el problema, la población y la tesis o prioridades del financiador.',
  },
  {
    id: 'eligibility',
    label: 'Elegibilidad legal y geográfica',
    weight: 0.15,
    description: 'Figura legal, país, cobertura y requisitos formales del financiador.',
  },
  {
    id: 'stage',
    label: 'Etapa y madurez',
    weight: 0.08,
    description: 'Grado de madurez del proyecto frente a la etapa que financia el fondo.',
  },
  {
    id: 'ticket',
    label: 'Ticket y estructura de costos',
    weight: 0.1,
    description: 'Presupuesto del proyecto frente al monto que financia el fondo.',
  },
  {
    id: 'instrument',
    label: 'Instrumento financiero',
    weight: 0.08,
    description: 'Tipo de recurso (subvención, crédito, equity…) compatible con el proyecto.',
  },
  {
    id: 'cofinancing',
    label: 'Cofinanciamiento y contrapartida',
    weight: 0.09,
    description: 'Aportes locales, en especie o de terceros que exige o valora el fondo.',
  },
  {
    id: 'impact',
    label: 'Impacto y medición',
    weight: 0.1,
    description: 'Calidad de indicadores, línea base y sistema de medición del impacto.',
  },
  {
    id: 'sustainability',
    label: 'Sostenibilidad financiera',
    weight: 0.08,
    description: 'Continuidad de la intervención después del financiamiento.',
  },
  {
    id: 'capacity',
    label: 'Capacidad institucional',
    weight: 0.07,
    description: 'Equipo, gobernanza y capacidad de ejecución de la organización.',
  },
  {
    id: 'safeguards',
    label: 'Salvaguardas',
    weight: 0.05,
    description: 'Salvaguardas ambientales, sociales, de género y protección.',
  },
  {
    id: 'timeline',
    label: 'Plazos y documentos',
    weight: 0.05,
    description: 'Convocatoria vigente, cronograma y documentos exigidos.',
  },
];

export const FIT_DIMENSION_BY_ID = new Map(FIT_DIMENSIONS.map((d) => [d.id, d]));

const TOTAL_WEIGHT = FIT_DIMENSIONS.reduce((sum, d) => sum + d.weight, 0);

export interface RawFitRating {
  id: string;
  rating: number;
  note?: string;
}

export interface FitInput {
  ratings: RawFitRating[];
  blockers?: string[];
  confidence?: string;
  rationale?: string;
  sourceCount: number;
}

function clampRating(value: number): FitRating {
  if (!Number.isFinite(value)) return 0;
  const n = Math.max(0, Math.min(3, Math.round(value)));
  return n as FitRating;
}

/** Convierte calificaciones crudas en dimensiones conocidas, sin duplicados y dentro de 0–3. */
export function normalizeRatings(ratings: RawFitRating[]): FitDimension[] {
  const seen = new Map<string, { rating: number; note: string }>();
  for (const r of ratings) {
    const def = FIT_DIMENSION_BY_ID.get(r.id);
    if (!def || seen.has(r.id)) continue;
    seen.set(r.id, { rating: r.rating, note: (r.note ?? '').trim() });
  }
  return FIT_DIMENSIONS.map((def) => {
    const hit = seen.get(def.id);
    return {
      id: def.id,
      label: def.label,
      rating: hit ? clampRating(hit.rating) : 0,
      note: hit?.note || 'Sin evaluación con evidencia.',
    };
  });
}

/** Puntuación 0–100 = Σ(peso × rating / 3) / Σ(peso) × 100. */
export function computeFitScore(dimensions: Array<{ id: string; rating: number }>): number {
  if (dimensions.length === 0) return 0;
  let weighted = 0;
  let total = 0;
  for (const dim of dimensions) {
    const def = FIT_DIMENSION_BY_ID.get(dim.id);
    if (!def) continue;
    weighted += def.weight * (clampRating(dim.rating) / 3);
    total += def.weight;
  }
  if (total <= 0) return 0;
  return Math.round((weighted / (TOTAL_WEIGHT > 0 ? total : 1)) * 100);
}

function normalizeConfidence(value: string | undefined, sourceCount: number): FitConfidence {
  if (sourceCount <= 0) return 'Baja';
  const v = (value ?? '').toLowerCase();
  if (v.includes('alta') || v.includes('high')) return 'Alta';
  if (v.includes('media') || v.includes('medium')) return 'Media';
  return 'Baja';
}

function cleanBlockers(list: string[] | undefined): string[] {
  if (!Array.isArray(list)) return [];
  const out: string[] = [];
  for (const raw of list) {
    const t = typeof raw === 'string' ? raw.trim() : '';
    if (t && !out.some((x) => x.toLowerCase() === t.toLowerCase())) out.push(t);
    if (out.length >= 6) break;
  }
  return out;
}

/** Construye la evaluación de encaje: la elegibilidad dura manda sobre el puntaje. */
export function computeFit(input: FitInput): FitAssessment {
  const dimensions = normalizeRatings(input.ratings);
  const blockers = cleanBlockers(input.blockers);
  return {
    score: computeFitScore(dimensions),
    eligible: blockers.length === 0,
    blockers,
    confidence: normalizeConfidence(input.confidence, input.sourceCount),
    dimensions,
    rationale: (input.rationale ?? '').trim(),
  };
}

const CONFIDENCE_RANK: Record<FitConfidence, number> = { Alta: 0, Media: 1, Baja: 2 };
const STATUS_RANK: Record<FunderStatus, number> = { prioridad: 0, evaluar: 1, descartado: 2 };

export const PRIORITY_MIN_SCORE = 60;
export const DISCARD_MAX_SCORE = 30;

/**
 * Ordena el radar y asigna estado: elegibilidad dura → fuente verificada → encaje →
 * confianza → plazo más próximo → nombre. Solo los elegibles verificados con
 * encaje suficiente y cupo disponible pueden ser prioridad.
 */
export function rankFunders(funders: Funder[], maxPriority = 5): Funder[] {
  const sorted = [...funders].sort((a, b) => {
    const eligible = Number(b.fit.eligible) - Number(a.fit.eligible);
    if (eligible !== 0) return eligible;
    const verified = Number(b.verified) - Number(a.verified);
    if (verified !== 0) return verified;
    if (b.fit.score !== a.fit.score) return b.fit.score - a.fit.score;
    const conf = CONFIDENCE_RANK[a.fit.confidence] - CONFIDENCE_RANK[b.fit.confidence];
    if (conf !== 0) return conf;
    if (a.deadline && b.deadline && a.deadline !== b.deadline) return a.deadline.localeCompare(b.deadline);
    if (a.deadline && !b.deadline) return -1;
    if (!a.deadline && b.deadline) return 1;
    return a.name.localeCompare(b.name, 'es');
  });

  let priorities = 0;
  return sorted.map((funder) => {
    let status: FunderStatus;
    let discardReason: string | undefined;
    if (!funder.fit.eligible) {
      status = 'descartado';
      discardReason = funder.fit.blockers[0] ?? 'No cumple requisitos de elegibilidad.';
    } else if (!funder.verified) {
      status = 'evaluar';
      discardReason = 'Sin fuente verificable.';
    } else if (funder.fit.score >= PRIORITY_MIN_SCORE && priorities < maxPriority) {
      status = 'prioridad';
      priorities += 1;
    } else if (funder.fit.score < DISCARD_MAX_SCORE) {
      status = 'descartado';
      discardReason = `Encaje bajo (${funder.fit.score}/100).`;
    } else {
      status = 'evaluar';
    }
    return { ...funder, status, discardReason };
  });
}

/** Selección por defecto para análisis profundo: hasta `max` elegibles con mejor encaje. */
export function selectDefaultShortlist(funders: Funder[], max = 3): Funder[] {
  const picked = funders
    .filter((f) => f.fit.eligible)
    .sort((a, b) => {
      const pa = a.status === 'prioridad' ? 0 : 1;
      const pb = b.status === 'prioridad' ? 0 : 1;
      if (pa !== pb) return pa - pb;
      if (b.fit.score !== a.fit.score) return b.fit.score - a.fit.score;
      return CONFIDENCE_RANK[a.fit.confidence] - CONFIDENCE_RANK[b.fit.confidence];
    })
    .slice(0, max)
    .map((f) => f.id);
  const set = new Set(picked);
  return funders.map((f) => ({ ...f, selected: set.has(f.id) }));
}

/** Fondos del shortlist (seleccionados) o, en su defecto, los mejor rankeados elegibles. */
export function shortlistFunders(funders: Funder[], max = 5): Funder[] {
  const selected = funders.filter((f) => f.selected);
  const pool = selected.length > 0 ? selected : funders.filter((f) => f.fit.eligible);
  return [...pool]
    .sort((a, b) => {
      const sa = STATUS_RANK[a.status] - STATUS_RANK[b.status];
      if (sa !== 0) return sa;
      if (b.fit.score !== a.fit.score) return b.fit.score - a.fit.score;
      return a.name.localeCompare(b.name, 'es');
    })
    .slice(0, max);
}
