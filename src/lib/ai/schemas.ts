import { z } from 'zod';
import type { BudgetCategory } from '../types';
import { FIT_DIMENSIONS } from '../funding/score';

const text = () => z.string().trim().min(1);
const textList = (min: number, max: number) => z.array(text()).min(min).max(max);
/** Listas secundarias tolerantes: en NVIDIA no hay esquema impuesto por API, así que un campo vacío u omitido no debe invalidar toda la respuesta. Los topes se recortan en vez de rechazar (como intIn). */
const documentsList = () =>
  z
    .array(text())
    .transform((arr) => arr.slice(0, 6))
    .default([]);
const cappedTextList = (max: number) =>
  z
    .array(text())
    .transform((arr) => arr.slice(0, max))
    .default([]);
const sinDatoText = () =>
  z
    .string()
    .trim()
    .transform((v) => (v.length > 0 ? v : 'Sin dato en la fuente'))
    .default('Sin dato en la fuente');
const fitDimensionEnum = z.enum(FIT_DIMENSIONS.map((d) => d.id) as [string, ...string[]]);

/** Entero dentro de un rango; si el modelo se sale del rango se recorta en vez de rechazar. */
const intIn = (min: number, max: number) =>
  z.number().transform((n) => Math.min(max, Math.max(min, Math.round(n))));

export function normalizeCategory(value: unknown): BudgetCategory {
  const s = String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (s.includes('talent') || s.includes('human') || s.includes('personal')) return 'talento';
  if (s.includes('equip')) return 'equipos';
  if (s.includes('material') || s.includes('insumo') || s.includes('suministr')) return 'materiales';
  if (s.includes('servic')) return 'servicios';
  if (s.includes('tecnolog') || s.includes('software') || s.includes('licencia') || s.includes('digital')) {
    return 'tecnologia';
  }
  return 'materiales';
}

/* ---------- Alternativas ---------- */

export const alternativeOutputSchema = z.object({
  title: text(),
  approach: text(),
  mechanism: text(),
  summary: text(),
  targetFocus: text(),
  keyActions: textList(2, 6),
  expectedChange: text(),
  whyDifferent: text(),
  novelty: text(),
  risks: textList(1, 5),
  feasibility: z.enum(['Alta', 'Media', 'Baja']),
  timeToResultsMonths: intIn(1, 120),
  estimatedDurationMonths: intIn(3, 60),
  estimatedBudgetLevel: z.enum(['Bajo', 'Medio', 'Alto']),
});

export const alternativesResponseSchema = z.object({
  alternatives: z.array(alternativeOutputSchema).length(4),
});

/* ---------- Involucrados ---------- */

export const stakeholderOutputSchema = z.object({
  name: text(),
  type: text(),
  role: text(),
  expectation: text(),
  power: z.enum(['Alto', 'Medio', 'Bajo']),
  position: z.enum(['A favor', 'Neutral', 'En contra']),
  strategy: text(),
});

export const stakeholdersResponseSchema = z.object({
  stakeholders: z.array(stakeholderOutputSchema).min(5).max(16),
});

/* ---------- Árboles ---------- */

export const treesResponseSchema = z.object({
  problemTree: z.object({
    central: text(),
    causes: z
      .array(z.object({ text: text(), subcauses: textList(0, 5) }))
      .min(2)
      .max(5),
    effects: z
      .array(z.object({ text: text(), subeffects: textList(0, 5) }))
      .min(2)
      .max(4),
  }),
  objectiveTree: z.object({
    central: text(),
    means: z
      .array(z.object({ text: text(), submeans: textList(0, 5) }))
      .min(2)
      .max(5),
    ends: z
      .array(z.object({ text: text(), subends: textList(0, 5) }))
      .min(2)
      .max(4),
  }),
});

/* ---------- Marco lógico ---------- */

const indicatorOutputSchema = z.object({
  name: text(),
  baseline: text(),
  target: text(),
});

const levelOutputSchema = z.object({
  statement: text(),
  indicators: z.array(indicatorOutputSchema).min(1).max(4),
  meansOfVerification: textList(1, 4),
  assumptions: textList(1, 4),
});

export const logframeResponseSchema = z.object({
  fin: levelOutputSchema,
  proposito: levelOutputSchema,
  components: z
    .array(
      z.object({
        name: text(),
        statement: text(),
        indicators: z.array(indicatorOutputSchema).min(1).max(4),
        meansOfVerification: textList(1, 4),
        assumptions: textList(1, 4),
      }),
    )
    .min(3)
    .max(5),
});

/* ---------- Actividades ---------- */

export const activitiesResponseSchema = z.object({
  activities: z
    .array(
      z.object({
        componentCode: text(),
        name: text(),
        description: text(),
        responsible: text(),
        resultIndicators: textList(1, 3),
        assumptions: textList(1, 3),
        startMonth: intIn(1, 60),
        durationMonths: intIn(1, 36),
      }),
    )
    .min(3)
    .max(30),
});

/* ---------- Presupuesto ---------- */

const budgetItemOutputSchema = z.object({
  category: z.preprocess(normalizeCategory, z.enum(['talento', 'equipos', 'materiales', 'servicios', 'tecnologia'])),
  description: text(),
  unit: text(),
  quantity: z.number().min(0.01).max(1_000_000),
  months: intIn(1, 60),
  monthlyCost: z.number().min(0).max(1_000_000_000_000),
});

export const budgetResponseSchema = z.object({
  activities: z
    .array(
      z.object({
        activityCode: text(),
        items: z.array(budgetItemOutputSchema).min(1).max(10),
      }),
    )
    .min(1),
});

/* ---------- Resumen ---------- */

export const summaryResponseSchema = z.object({
  summary: z.object({
    problemStatement: text(),
    justification: text(),
    generalObjective: text(),
    expectedResults: textList(2, 6),
    sustainability: text(),
    risks: textList(2, 6),
  }),
});

/* ------------------------------ Financiación ----------------------------- */

const fitOutputSchema = z.preprocess(
  (raw) => {
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      const r = raw as Record<string, unknown>;
      if (!('ratings' in r) && Array.isArray(r.dimensions)) {
        return { ...r, ratings: r.dimensions };
      }
    }
    return raw;
  },
  z.object({
    ratings: z
      .array(
        z.object({
          id: fitDimensionEnum,
          rating: intIn(0, 3),
          note: text(),
        }),
      )
      .min(1)
      .transform((arr) => arr.slice(0, FIT_DIMENSIONS.length)),
    blockers: z.array(text()).max(4),
    confidence: z.enum(['Alta', 'Media', 'Baja']),
    rationale: text(),
  }),
);

const ticketOutputSchema = z.object({
  min: z.string().default(''),
  max: z.string().default(''),
  currency: z.string().default(''),
});

const criterionOutputSchema = z.object({
  label: text(),
  requirement: text(),
  evidenceRequired: text(),
  weight: z.number().min(0).max(1),
});

const funderTypeSchema = z.enum([
  'Cooperación',
  'Multilateral',
  'Público',
  'Filantropía',
  'Banca de desarrollo',
  'VC impacto',
  'Aceleradora',
]);

export const catalogAssessmentsResponseSchema = z.object({
  assessments: z
    .array(
      z.object({
        catalogId: text(),
        fit: fitOutputSchema,
      }),
    )
    .min(1)
    .max(12),
});

const webFunderOutputSchema = z.object({
  name: text(),
  type: funderTypeSchema,
  country: sinDatoText(),
  region: sinDatoText(),
  website: z.string().default(''),
  thesis: text(),
  thesisBasis: z.enum(['declarada', 'inferida']).default('inferida'),
  focusAreas: cappedTextList(5),
  instruments: cappedTextList(4),
  ticket: ticketOutputSchema.default({ min: '', max: '', currency: '' }),
  deadline: z.string().default(''),
  eligibility: cappedTextList(5),
  documents: documentsList(),
  sourceIndexes: z
    .array(intIn(1, 60))
    .transform((arr) => arr.slice(0, 4))
    .default([]),
  criteria: z
    .array(criterionOutputSchema)
    .transform((arr) => arr.slice(0, 6))
    .default([]),
  fit: fitOutputSchema,
});

export const webFundersResponseSchema = z.object({
  funders: z.array(webFunderOutputSchema).min(1).max(12),
});

export const thesesResponseSchema = z.preprocess(
  (raw) => {
    if (Array.isArray(raw)) return { theses: raw };
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      const r = raw as Record<string, unknown>;
      if (!('theses' in r) && Array.isArray(r.analyses)) return { ...r, theses: r.analyses };
      if (!('theses' in r) && 'funderId' in r) return { theses: [r] };
    }
    return raw;
  },
  z.object({
  theses: z
    .array(
      z.object({
        funderId: text(),
        thesis: text(),
        thesisBasis: z.enum(['declarada', 'inferida']).default('inferida'),
        focusAreas: cappedTextList(5),
        instruments: cappedTextList(4),
        criteria: z
          .array(criterionOutputSchema)
          .min(2)
          .transform((arr) => arr.slice(0, 6)),
        documents: documentsList(),
        fit: fitOutputSchema,
      }),
    )
    .min(1)
    .transform((arr) => arr.slice(0, 6)),
  })
);

const improvementSectionSchema = z.enum([
  'resumen',
  'marco-logico',
  'actividades',
  'cronograma',
  'presupuesto',
  'involucrados',
]);

const impactEffortSchema = z.enum(['Alto', 'Medio', 'Bajo']);

export const reconcileResponseSchema = z.object({
  funders: z
    .array(
      z.object({
        funderId: text(),
        alignment: z
          .array(
            z.object({
              criterionId: text(),
              criterionLabel: text(),
              requirement: text(),
              projectEvidence: text(),
              status: z.enum(['cumple', 'parcial', 'no cumple', 'sin evidencia']),
              // El prompt pide gap vacío cuando el criterio cumple plenamente.
              gap: z.string().trim().default(''),
              improvement: z.object({
                action: text(),
                section: improvementSectionSchema,
                suggestedText: text(),
                impact: impactEffortSchema,
                effort: impactEffortSchema,
              }),
            }),
          )
          .min(1)
          .transform((arr) => arr.slice(0, 6)),
        tailoredSummary: text(),
        cofinancingNotes: cappedTextList(4),
      }),
    )
    .min(1)
    .transform((arr) => arr.slice(0, 6)),
  quickWins: z
    .array(
      z.object({
        action: text(),
        section: improvementSectionSchema,
        impact: impactEffortSchema,
        effort: impactEffortSchema,
        funderIds: z.array(text()).min(1).max(6),
      }),
    )
    .transform((arr) => arr.slice(0, 8))
    .default([]),
  missingEvidence: cappedTextList(10),
});

const dofaItemSchema = z.object({
  statement: text(),
  evidence: text(),
  priority: impactEffortSchema,
  action: text(),
  source: text(),
});

export const dofaResponseSchema = z.object({
  strengths: z
    .array(dofaItemSchema)
    .min(2)
    .transform((arr) => arr.slice(0, 6)),
  weaknesses: z
    .array(dofaItemSchema)
    .min(2)
    .transform((arr) => arr.slice(0, 6)),
  opportunities: z
    .array(dofaItemSchema)
    .min(2)
    .transform((arr) => arr.slice(0, 6)),
  threats: z
    .array(dofaItemSchema)
    .min(2)
    .transform((arr) => arr.slice(0, 6)),
  strategies: z
    .array(
      z.object({
        type: z.enum(['FO', 'FA', 'DO', 'DA']),
        statement: text(),
        actions: cappedTextList(4),
      }),
    )
    .min(1)
    .transform((arr) => arr.slice(0, 8)),
  plan: z
    .array(
      z.object({
        horizon: z.enum(['30 días', '60 días', '90 días']),
        action: text(),
        owner: text(),
        result: text(),
      }),
    )
    .min(1)
    .transform((arr) => arr.slice(0, 9)),
  openQuestions: cappedTextList(6),
});

export type AlternativesResponse = z.infer<typeof alternativesResponseSchema>;
export type StakeholdersResponse = z.infer<typeof stakeholdersResponseSchema>;
export type TreesResponse = z.infer<typeof treesResponseSchema>;
export type LogframeResponse = z.infer<typeof logframeResponseSchema>;
export type ActivitiesResponse = z.infer<typeof activitiesResponseSchema>;
export type BudgetResponse = z.infer<typeof budgetResponseSchema>;
export type SummaryResponse = z.infer<typeof summaryResponseSchema>;
export type BudgetItemOutput = z.infer<typeof budgetItemOutputSchema>;
export type FitOutput = z.infer<typeof fitOutputSchema>;
export type CatalogAssessmentsResponse = z.infer<typeof catalogAssessmentsResponseSchema>;
export type WebFundersResponse = z.infer<typeof webFundersResponseSchema>;
export type WebFunderOutput = z.infer<typeof webFunderOutputSchema>;
export type CriterionOutput = z.infer<typeof criterionOutputSchema>;
export type ThesesResponse = z.infer<typeof thesesResponseSchema>;
export type ReconcileResponse = z.infer<typeof reconcileResponseSchema>;
export type DofaResponse = z.infer<typeof dofaResponseSchema>;
