import { BUILD_STAGES, emptyStageStates } from './constants';
import { nextMonthStartIso } from './format';
import { uid, uuid } from './id';
import type {
  Activity,
  BuildStage,
  Currency,
  Project,
  ProjectBrief,
  ProjectMeta,
} from './types';

export function emptyBuild() {
  return {
    status: 'idle' as const,
    currentStage: null,
    stages: emptyStageStates(),
  };
}

export interface NewProjectInput {
  id?: string;
  brief: ProjectBrief;
  currency: Currency;
  startDate?: string;
  title?: string;
  location?: string;
  population?: string;
}

export function newProject(input: NewProjectInput): Project {
  const now = new Date().toISOString();
  const startDate = (input.startDate || nextMonthStartIso()).slice(0, 8) + '01';
  return {
    id: input.id ?? uuid(),
    createdAt: now,
    updatedAt: now,
    stage: 'brief',
    brief: {
      situation: input.brief.situation.trim(),
      currentSolutions: input.brief.currentSolutions.trim(),
    },
    meta: {
      title: (input.title || '').trim() || 'Proyecto sin título',
      currency: input.currency,
      startDate,
      location: (input.location || '').trim(),
      population: (input.population || '').trim(),
      sector: '',
      organization: '',
    },
    build: emptyBuild(),
    alternatives: [],
    selectedAlternativeId: null,
    summary: null,
    stakeholders: [],
    problemTree: null,
    objectiveTree: null,
    logframe: null,
    activities: [],
    budgetSettings: { contingencyPct: 5 },
  };
}

/** Completa campos ausentes en documentos antiguos o importados y repara etapas interrumpidas. */
export function normalizeProject(raw: Partial<Project>, fallbackId: string): Project {
  const base = newProject({
    id: raw.id || fallbackId,
    brief: {
      situation: raw.brief?.situation ?? '',
      currentSolutions: raw.brief?.currentSolutions ?? '',
    },
    currency: (raw.meta?.currency as Currency) || 'COP',
    startDate: raw.meta?.startDate,
  });
  const meta: ProjectMeta = {
    ...base.meta,
    ...(raw.meta ?? {}),
    title: raw.meta?.title?.trim() || base.meta.title,
    currency: (raw.meta?.currency as Currency) || 'COP',
    startDate: (raw.meta?.startDate || base.meta.startDate).slice(0, 8) + '01',
  };
  const stages = { ...emptyStageStates(), ...(raw.build?.stages ?? {}) };
  const build = {
    status: raw.build?.status ?? 'idle',
    currentStage: raw.build?.currentStage ?? null,
    stages,
  };
  // Si la página se recargó con una etapa en ejecución, se marca como interrumpida para poder reanudar.
  if (build.status === 'running') {
    build.status = 'error';
    for (const s of BUILD_STAGES) {
      if (stages[s.id].status === 'running') stages[s.id] = { status: 'idle' };
    }
  }
  const project: Project = {
    ...base,
    ...raw,
    id: raw.id || fallbackId,
    createdAt: raw.createdAt || base.createdAt,
    updatedAt: raw.updatedAt || base.updatedAt,
    stage: raw.stage ?? 'brief',
    brief: base.brief,
    meta,
    build,
    alternatives: Array.isArray(raw.alternatives) ? raw.alternatives : [],
    selectedAlternativeId: raw.selectedAlternativeId ?? null,
    summary: raw.summary ?? null,
    stakeholders: Array.isArray(raw.stakeholders) ? raw.stakeholders : [],
    problemTree: raw.problemTree ?? null,
    objectiveTree: raw.objectiveTree ?? null,
    logframe: raw.logframe ?? null,
    activities: Array.isArray(raw.activities)
      ? raw.activities.map((a) => ({ ...a, budgetItems: Array.isArray(a.budgetItems) ? a.budgetItems : [] }))
      : [],
    budgetSettings: {
      contingencyPct:
        typeof raw.budgetSettings?.contingencyPct === 'number' ? raw.budgetSettings.contingencyPct : 5,
    },
  };
  return project;
}

/** Primera etapa pendiente (no completada) del pipeline, o null si todas están listas. */
export function firstPendingStage(project: Project): BuildStage | null {
  for (const s of BUILD_STAGES) {
    if (project.build.stages[s.id].status !== 'done') return s.id;
  }
  return null;
}

/** Deja el proyecto listo para reconstruirse desde cero con una nueva alternativa. */
export function resetForBuild(draft: Project): void {
  draft.build = {
    status: 'running',
    currentStage: 'stakeholders',
    stages: emptyStageStates(),
  };
  draft.stage = 'building';
  draft.stakeholders = [];
  draft.problemTree = null;
  draft.objectiveTree = null;
  draft.logframe = null;
  draft.activities = [];
  draft.summary = null;
}

export function emptyActivity(componentId: string, code: string): Activity {
  return {
    id: uid('act'),
    componentId,
    code,
    name: 'Nueva actividad',
    description: '',
    responsible: '',
    resultIndicators: [''],
    assumptions: [''],
    startMonth: 1,
    durationMonths: 1,
    budgetItems: [],
  };
}
