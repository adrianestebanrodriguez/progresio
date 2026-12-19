import { computeBudget, computeSchedule } from '../budget';
import type { Currency, Project } from '../types';
import { buildFunderProfile } from './profile';

/**
 * Evidencia estructurada y saneada del expediente para las etapas de
 * financiación. Incluye lo necesario para evaluar encaje y conciliar criterios
 * (resumen, marco lógico, actividades, presupuesto e involucrados) sin enviar
 * el texto libre del brief.
 */
export interface FundingProjectContext {
  title: string;
  sector: string;
  location: string;
  country: string;
  population: string;
  organization: string;
  organizationType: string;
  currency: Currency;
  startDate: string;
  budgetSubtotal: number;
  budgetTotal: number;
  budgetByCategory: Array<{ label: string; subtotal: number }>;
  durationMonths: number;
  focusAreas: string[];
  alternativeTitle: string;
  alternativeApproach: string;
  alternativeSummary: string;
  expectedChange: string;
  summary: {
    problemStatement: string;
    justification: string;
    generalObjective: string;
    expectedResults: string[];
    sustainability: string;
    risks: string[];
  } | null;
  logframe: { fin: string; proposito: string } | null;
  components: Array<{
    code: string;
    name: string;
    statement: string;
    indicators: string[];
    meansOfVerification: string[];
    assumptions: string[];
  }>;
  activities: Array<{
    code: string;
    componentCode: string;
    name: string;
    responsible: string;
    startMonth: number;
    durationMonths: number;
    resultIndicators: string[];
  }>;
  stakeholders: Array<{
    name: string;
    type: string;
    role: string;
    power: string;
    position: string;
  }>;
}

export function buildFundingContext(project: Project): FundingProjectContext {
  const profile = buildFunderProfile(project);
  const alt =
    project.alternatives.find((a) => a.id === project.selectedAlternativeId) ?? project.alternatives[0] ?? null;
  const budget = computeBudget({
    activities: project.activities,
    components: project.logframe?.components ?? [],
    contingencyPct: project.budgetSettings.contingencyPct,
    startDate: project.meta.startDate,
  });
  const schedule = computeSchedule(project.activities, project.meta.startDate);
  const components = project.logframe?.components ?? [];
  const codeById = new Map(components.map((c) => [c.id, c.code]));

  const level = (l: { statement: string; indicators: Array<{ name: string; baseline: string; target: string }>; meansOfVerification: string[]; assumptions: string[] } | undefined) =>
    l
      ? {
          statement: l.statement,
          indicators: l.indicators.map((i) => `${i.name} | línea base: ${i.baseline} | meta: ${i.target}`),
          meansOfVerification: [...l.meansOfVerification],
          assumptions: [...l.assumptions],
        }
      : { statement: '', indicators: [], meansOfVerification: [], assumptions: [] };

  const logframe = project.logframe
    ? {
        fin: project.logframe.fin?.statement ?? '',
        proposito: project.logframe.proposito?.statement ?? '',
      }
    : null;

  return {
    title: project.meta.title,
    sector: profile.sector,
    location: profile.location,
    country: profile.country,
    population: project.meta.population,
    organization: project.meta.organization,
    organizationType: profile.organizationType,
    currency: project.meta.currency,
    startDate: project.meta.startDate,
    budgetSubtotal: budget.subtotal,
    budgetTotal: budget.total,
    budgetByCategory: budget.categories
      .filter((c) => c.subtotal > 0)
      .map((c) => ({ label: c.label, subtotal: c.subtotal })),
    durationMonths: schedule.totalMonths,
    focusAreas: profile.focusAreas,
    alternativeTitle: alt?.title ?? '',
    alternativeApproach: alt?.approach ?? '',
    alternativeSummary: alt?.summary ?? '',
    expectedChange: alt?.expectedChange ?? '',
    summary: project.summary
      ? {
          problemStatement: project.summary.problemStatement,
          justification: project.summary.justification,
          generalObjective: project.summary.generalObjective,
          expectedResults: [...project.summary.expectedResults],
          sustainability: project.summary.sustainability,
          risks: [...project.summary.risks],
        }
      : null,
    logframe,
    components: components.map((c) => ({
      code: c.code,
      name: c.name,
      ...level(c),
    })),
    activities: project.activities.map((a) => ({
      code: a.code,
      componentCode: codeById.get(a.componentId) ?? 'C1',
      name: a.name,
      responsible: a.responsible,
      startMonth: a.startMonth,
      durationMonths: a.durationMonths,
      resultIndicators: [...(a.resultIndicators ?? [])].filter(Boolean),
    })),
    stakeholders: project.stakeholders.map((s) => ({
      name: s.name,
      type: s.type,
      role: s.role,
      power: s.power,
      position: s.position,
    })),
  };
}
