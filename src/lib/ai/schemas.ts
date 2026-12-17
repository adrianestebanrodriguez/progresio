import { z } from 'zod';
import type { BudgetCategory } from '../types';

const text = () => z.string().trim().min(1);
const textList = (min: number, max: number) => z.array(text()).min(min).max(max);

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

export type AlternativesResponse = z.infer<typeof alternativesResponseSchema>;
export type StakeholdersResponse = z.infer<typeof stakeholdersResponseSchema>;
export type TreesResponse = z.infer<typeof treesResponseSchema>;
export type LogframeResponse = z.infer<typeof logframeResponseSchema>;
export type ActivitiesResponse = z.infer<typeof activitiesResponseSchema>;
export type BudgetResponse = z.infer<typeof budgetResponseSchema>;
export type SummaryResponse = z.infer<typeof summaryResponseSchema>;
export type BudgetItemOutput = z.infer<typeof budgetItemOutputSchema>;
