import type {
  Alternative,
  BuildStage,
  Currency,
  ObjectiveTree,
  ProblemTree,
  Project,
  ProjectBrief,
} from '../types';
import { computeBudget } from '../budget';

export type AiStage = 'alternatives' | BuildStage;

export interface AlternativeCore {
  title: string;
  approach: string;
  mechanism: string;
  summary: string;
  targetFocus: string;
  keyActions: string[];
  expectedChange: string;
  novelty: string;
  risks: string[];
  estimatedDurationMonths: number;
  estimatedBudgetLevel: 'Bajo' | 'Medio' | 'Alto';
}

export interface AlternativesPayload {
  brief: ProjectBrief;
  currency: Currency;
  startDate: string;
  instruction?: string;
}

export interface StakeholdersPayload {
  brief: ProjectBrief;
  currency: Currency;
  alternative: AlternativeCore;
  instruction?: string;
}

export interface TreesPayload {
  brief: ProjectBrief;
  alternative: AlternativeCore;
  instruction?: string;
}

export interface LogframePayload {
  brief: ProjectBrief;
  alternative: AlternativeCore;
  problemTree: ProblemTree;
  objectiveTree: ObjectiveTree;
  instruction?: string;
}

export interface ActivitiesPayload {
  brief: ProjectBrief;
  meta: { currency: Currency; location: string; population: string; organization: string };
  alternative: AlternativeCore;
  components: Array<{ code: string; name: string; statement: string }>;
  instruction?: string;
}

export interface BudgetPayload {
  meta: { currency: Currency; location: string };
  alternative: Pick<AlternativeCore, 'title' | 'approach' | 'summary' | 'estimatedBudgetLevel' | 'estimatedDurationMonths'>;
  components: Array<{ code: string; name: string }>;
  activities: Array<{
    activityCode: string;
    componentCode: string;
    name: string;
    description: string;
    startMonth: number;
    durationMonths: number;
  }>;
  instruction?: string;
}

export interface SummaryPayload {
  brief: ProjectBrief;
  meta: {
    currency: Currency;
    location: string;
    population: string;
    organization: string;
    startDate: string;
  };
  alternative: Pick<AlternativeCore, 'title' | 'approach' | 'mechanism' | 'summary' | 'expectedChange'>;
  components: Array<{ code: string; name: string; statement: string }>;
  activities: Array<{ code: string; name: string; responsible: string; startMonth: number; durationMonths: number }>;
  stakeholders: string[];
  budget: {
    subtotal: number;
    contingency: number;
    total: number;
    totalMonths: number;
    byCategory: Array<{ label: string; subtotal: number }>;
  };
  instruction?: string;
}

export type StagePayloadMap = {
  alternatives: AlternativesPayload;
  stakeholders: StakeholdersPayload;
  trees: TreesPayload;
  logframe: LogframePayload;
  activities: ActivitiesPayload;
  budget: BudgetPayload;
  summary: SummaryPayload;
};

function alternativeCore(a: Alternative): AlternativeCore {
  return {
    title: a.title,
    approach: a.approach,
    mechanism: a.mechanism,
    summary: a.summary,
    targetFocus: a.targetFocus,
    keyActions: a.keyActions,
    expectedChange: a.expectedChange,
    novelty: a.novelty,
    risks: a.risks,
    estimatedDurationMonths: a.estimatedDurationMonths,
    estimatedBudgetLevel: a.estimatedBudgetLevel,
  };
}

function cleanInstruction(instruction?: string): string | undefined {
  const t = instruction?.trim();
  return t ? t : undefined;
}

export function selectedAlternative(project: Project): Alternative | null {
  if (project.alternatives.length === 0) return null;
  return (
    project.alternatives.find((a) => a.id === project.selectedAlternativeId) ?? project.alternatives[0]
  );
}

export function buildAlternativesPayload(project: Project, instruction?: string): AlternativesPayload {
  return {
    brief: project.brief,
    currency: project.meta.currency,
    startDate: project.meta.startDate,
    instruction: cleanInstruction(instruction),
  };
}

export function buildStagePayload<S extends BuildStage>(
  project: Project,
  stage: S,
  instruction?: string,
): StagePayloadMap[S] {
  const alt = selectedAlternative(project);
  if (!alt) throw new Error('Primero elige una alternativa.');
  const core = alternativeCore(alt);
  const note = cleanInstruction(instruction);

  switch (stage) {
    case 'stakeholders':
      return {
        brief: project.brief,
        currency: project.meta.currency,
        alternative: core,
        instruction: note,
      } as StagePayloadMap[S];

    case 'trees':
      return {
        brief: project.brief,
        alternative: core,
        instruction: note,
      } as StagePayloadMap[S];

    case 'logframe': {
      if (!project.problemTree || !project.objectiveTree) {
        throw new Error('Primero genera los árboles de problemas y soluciones.');
      }
      return {
        brief: project.brief,
        alternative: core,
        problemTree: project.problemTree,
        objectiveTree: project.objectiveTree,
        instruction: note,
      } as StagePayloadMap[S];
    }

    case 'activities': {
      const components = project.logframe?.components ?? [];
      if (components.length === 0) throw new Error('Primero genera la matriz de marco lógico.');
      return {
        brief: project.brief,
        meta: {
          currency: project.meta.currency,
          location: project.meta.location,
          population: project.meta.population,
          organization: project.meta.organization,
        },
        alternative: core,
        components: components.map((c) => ({ code: c.code, name: c.name, statement: c.statement })),
        instruction: note,
      } as StagePayloadMap[S];
    }

    case 'budget': {
      const components = project.logframe?.components ?? [];
      if (components.length === 0 || project.activities.length === 0) {
        throw new Error('Primero genera las actividades.');
      }
      const compById = new Map(components.map((c) => [c.id, c.code]));
      return {
        meta: { currency: project.meta.currency, location: project.meta.location },
        alternative: {
          title: core.title,
          approach: core.approach,
          summary: core.summary,
          estimatedBudgetLevel: core.estimatedBudgetLevel,
          estimatedDurationMonths: core.estimatedDurationMonths,
        },
        components: components.map((c) => ({ code: c.code, name: c.name })),
        activities: project.activities.map((a) => ({
          activityCode: a.code,
          componentCode: compById.get(a.componentId) ?? 'C1',
          name: a.name,
          description: a.description,
          startMonth: a.startMonth,
          durationMonths: a.durationMonths,
        })),
        instruction: note,
      } as StagePayloadMap[S];
    }

    case 'summary': {
      const budget = computeBudget({
        activities: project.activities,
        components: project.logframe?.components ?? [],
        contingencyPct: project.budgetSettings.contingencyPct,
        startDate: project.meta.startDate,
      });
      return {
        brief: project.brief,
        meta: {
          currency: project.meta.currency,
          location: project.meta.location,
          population: project.meta.population,
          organization: project.meta.organization,
          startDate: project.meta.startDate,
        },
        alternative: {
          title: core.title,
          approach: core.approach,
          mechanism: core.mechanism,
          summary: core.summary,
          expectedChange: core.expectedChange,
        },
        components: (project.logframe?.components ?? []).map((c) => ({
          code: c.code,
          name: c.name,
          statement: c.statement,
        })),
        activities: project.activities.map((a) => ({
          code: a.code,
          name: a.name,
          responsible: a.responsible,
          startMonth: a.startMonth,
          durationMonths: a.durationMonths,
        })),
        stakeholders: project.stakeholders.map((s) => s.name),
        budget: {
          subtotal: budget.subtotal,
          contingency: budget.contingency,
          total: budget.total,
          totalMonths: budget.totalMonths,
          byCategory: budget.categories.map((c) => ({ label: c.label, subtotal: c.subtotal })),
        },
        instruction: note,
      } as StagePayloadMap[S];
    }

    default:
      throw new Error(`Etapa desconocida: ${String(stage)}`);
  }
}
