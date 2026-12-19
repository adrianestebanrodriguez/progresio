import {
  BUILD_STAGES,
  DEFAULT_FUNDING_FILTERS,
  FUNDING_STAGES,
  emptyFundingStageStates,
  emptyStageStates,
} from './constants';
import { nextMonthStartIso } from './format';
import { uid, uuid } from './id';
import type {
  Activity,
  BuildStage,
  Currency,
  Dofa,
  Funder,
  FunderType,
  FundingFilters,
  FundingGeography,
  FundingState,
  Project,
  ProjectBrief,
  ProjectMeta,
  Reconciliation,
} from './types';

export function emptyBuild() {
  return {
    status: 'idle' as const,
    currentStage: null,
    stages: emptyStageStates(),
  };
}

export function emptyFunding(): FundingState {
  return {
    version: 1,
    filters: { ...DEFAULT_FUNDING_FILTERS, types: [] },
    stages: emptyFundingStageStates(),
    research: { lastRunAt: null, mode: null, queries: [], sources: [] },
    funders: [],
    reconciliation: null,
    dofa: null,
  };
}

const FUNDER_TYPES: readonly FunderType[] = [
  'Cooperación',
  'Multilateral',
  'Público',
  'Filantropía',
  'Banca de desarrollo',
  'VC impacto',
  'Aceleradora',
];
const FUNDING_GEOGRAPHIES: readonly FundingGeography[] = ['proyecto', 'latam', 'global'];

function normalizeFilters(raw: Partial<FundingFilters> | undefined): FundingFilters {
  const types = Array.isArray(raw?.types)
    ? raw.types.filter((t): t is FunderType => (FUNDER_TYPES as readonly string[]).includes(t))
    : [];
  const geography =
    raw?.geography && (FUNDING_GEOGRAPHIES as readonly string[]).includes(raw.geography)
      ? raw.geography
      : 'proyecto';
  return {
    types: Array.from(new Set(types)),
    geography,
    onlyVerified: Boolean(raw?.onlyVerified),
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
    funding: emptyFunding(),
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
    funding: normalizeFunding(raw.funding),
  };
  return project;
}

/** Restaura el estado de financiación de documentos antiguos, importados o incompletos. */
export function normalizeFunding(raw: Partial<FundingState> | undefined): FundingState {
  const base = emptyFunding();
  if (!raw || typeof raw !== 'object') return base;
  const rawStages = (raw.stages ?? {}) as Partial<FundingState['stages']>;
  const stages = { ...emptyFundingStageStates() };
  for (const def of FUNDING_STAGES) {
    const st = rawStages[def.id];
    if (st && (st.status === 'idle' || st.status === 'running' || st.status === 'done' || st.status === 'error')) {
      // Las etapas interrumpidas por recarga vuelven a idle para poder reintentarse.
      stages[def.id] = st.status === 'running' ? { status: 'idle' } : { status: st.status, error: st.error };
    }
  }
  const research = raw.research ?? base.research;
  return {
    version: 1,
    filters: normalizeFilters(raw.filters),
    stages,
    research: {
      lastRunAt: typeof research.lastRunAt === 'string' ? research.lastRunAt : null,
      mode: research.mode === 'catalog' || research.mode === 'web' ? research.mode : null,
      queries: Array.isArray(research.queries) ? research.queries.filter((q) => typeof q === 'string') : [],
      sources: Array.isArray(research.sources) ? research.sources : [],
      warning: typeof research.warning === 'string' ? research.warning : undefined,
    },
    funders: Array.isArray(raw.funders) ? (raw.funders as Funder[]) : [],
    reconciliation:
      raw.reconciliation && typeof raw.reconciliation === 'object' && Array.isArray(raw.reconciliation.byFunder)
        ? (raw.reconciliation as Reconciliation)
        : null,
    dofa:
      raw.dofa && typeof raw.dofa === 'object' && Array.isArray(raw.dofa.strategies)
        ? (raw.dofa as Dofa)
        : null,
  };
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
  draft.funding = emptyFunding();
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
