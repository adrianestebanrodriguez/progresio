import { uid } from '../id';
import { STAKEHOLDER_TYPES } from '../constants';
import type {
  Activity,
  Alternative,
  BudgetItem,
  BuildStage,
  ExecutiveSummary,
  Indicator,
  Logframe,
  LogframeComponent,
  LogframeLevel,
  ObjectiveTree,
  ProblemTree,
  Project,
  Stakeholder,
  TreeNode,
} from '../types';
import type {
  ActivitiesResponse,
  AlternativesResponse,
  BudgetResponse,
  LogframeResponse,
  StakeholdersResponse,
  SummaryResponse,
  TreesResponse,
} from './schemas';

const digit = /\d+/;

function nextCode(prefix: string, count: number): string {
  return `${prefix}${count}`;
}

/* ---------- Normalizadores: salida de IA -> modelo interno ---------- */

export function normalizeAlternatives(res: AlternativesResponse): Alternative[] {
  return res.alternatives.map((a, i) => ({
    id: nextCode('alt-', i + 1),
    title: a.title,
    approach: a.approach,
    mechanism: a.mechanism,
    summary: a.summary,
    targetFocus: a.targetFocus,
    keyActions: a.keyActions,
    expectedChange: a.expectedChange,
    whyDifferent: a.whyDifferent,
    novelty: a.novelty,
    risks: a.risks,
    feasibility: a.feasibility,
    timeToResultsMonths: a.timeToResultsMonths,
    estimatedDurationMonths: a.estimatedDurationMonths,
    estimatedBudgetLevel: a.estimatedBudgetLevel,
  }));
}

function normalizeStakeholderType(value: string): string {
  const v = value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const map: Array<[string, string]> = [
    ['public', 'Público'],
    ['gobierno', 'Público'],
    ['estado', 'Público'],
    ['privad', 'Privado'],
    ['empres', 'Privado'],
    ['social', 'Social'],
    ['ong', 'Social'],
    ['no gubernamental', 'Social'],
    ['fundaci', 'Social'],
    ['comunit', 'Comunitario'],
    ['lider', 'Comunitario'],
    ['junta', 'Comunitario'],
    ['academ', 'Académico'],
    ['univers', 'Académico'],
    ['escuel', 'Académico'],
    ['cooper', 'Cooperación'],
    ['internacional', 'Cooperación'],
  ];
  for (const [needle, label] of map) {
    if (v.includes(needle)) return label;
  }
  return (STAKEHOLDER_TYPES as readonly string[]).includes(value) ? value : 'Otro';
}

export function normalizeStakeholders(res: StakeholdersResponse): Stakeholder[] {
  return res.stakeholders.map((s, i) => ({
    id: nextCode('s', i + 1),
    name: s.name,
    type: normalizeStakeholderType(s.type),
    role: s.role,
    expectation: s.expectation,
    power: s.power,
    position: s.position,
    strategy: s.strategy,
  }));
}

function buildNodes(items: Array<{ text: string }>, childrenOf: (index: number) => string[], prefix: string): TreeNode[] {
  return items.map((item, i) => ({
    id: `${prefix}${i + 1}`,
    text: item.text,
    children: childrenOf(i).map((child, j) => ({
      id: `${prefix}${i + 1}.${j + 1}`,
      text: child,
      children: [],
    })),
  }));
}

export function normalizeTrees(res: TreesResponse): { problemTree: ProblemTree; objectiveTree: ObjectiveTree } {
  const problemTree: ProblemTree = {
    central: res.problemTree.central,
    causes: buildNodes(res.problemTree.causes, (i) => res.problemTree.causes[i].subcauses, 'c'),
    effects: buildNodes(res.problemTree.effects, (i) => res.problemTree.effects[i].subeffects, 'e'),
  };
  const objectiveTree: ObjectiveTree = {
    central: res.objectiveTree.central,
    means: buildNodes(res.objectiveTree.means, (i) => res.objectiveTree.means[i].submeans, 'm'),
    ends: buildNodes(res.objectiveTree.ends, (i) => res.objectiveTree.ends[i].subends, 'f'),
  };
  return { problemTree, objectiveTree };
}

function normalizeIndicators(items: Array<{ name: string; baseline: string; target: string }>): Indicator[] {
  return items.map((i) => ({ id: uid('ind'), name: i.name, baseline: i.baseline, target: i.target }));
}

function normalizeLevel(level: {
  statement: string;
  indicators: Array<{ name: string; baseline: string; target: string }>;
  meansOfVerification: string[];
  assumptions: string[];
}): LogframeLevel {
  return {
    statement: level.statement,
    indicators: normalizeIndicators(level.indicators),
    meansOfVerification: [...level.meansOfVerification],
    assumptions: [...level.assumptions],
  };
}

export function normalizeLogframe(res: LogframeResponse): Logframe {
  const components: LogframeComponent[] = res.components.map((c, i) => ({
    id: nextCode('comp-', i + 1),
    code: nextCode('C', i + 1),
    name: c.name,
    ...normalizeLevel(c),
  }));
  return {
    fin: normalizeLevel(res.fin),
    proposito: normalizeLevel(res.proposito),
    components,
  };
}

function resolveComponentIndex(value: string, components: Array<{ code: string; name: string }>): number {
  const v = (value || '').trim().toUpperCase();
  const direct = components.findIndex(
    (c) => c.code.toUpperCase() === v || `C${v}` === c.code.toUpperCase() || c.code.toUpperCase() === v.replace(/^COMPONENTE\s*/i, 'C'),
  );
  if (direct >= 0) return direct;
  const digits = v.match(digit);
  if (digits) {
    const n = parseInt(digits[0], 10) - 1;
    if (n >= 0 && n < components.length) return n;
  }
  const byName = components.findIndex(
    (c) => v.length > 3 && (c.name.toUpperCase().includes(v) || v.includes(c.name.toUpperCase())),
  );
  return byName;
}

export function normalizeActivities(
  res: ActivitiesResponse,
  components: Array<{ id: string; code: string; name: string }>,
): Activity[] {
  const counts = new Array<number>(components.length).fill(0);
  return res.activities.map((a, i) => {
    let idx = resolveComponentIndex(a.componentCode, components);
    if (idx < 0) idx = 0;
    const component = components[idx];
    counts[idx] += 1;
    const code = `${idx + 1}.${counts[idx]}`;
    return {
      id: uid('act'),
      componentId: component?.id ?? '',
      code,
      name: a.name,
      description: a.description,
      responsible: a.responsible,
      resultIndicators: [...a.resultIndicators],
      assumptions: [...a.assumptions],
      startMonth: a.startMonth,
      durationMonths: a.durationMonths,
      budgetItems: [],
    };
  });
}

export interface BudgetAssignment {
  activityCode: string;
  budgetItems: BudgetItem[];
}

export function normalizeBudget(
  res: BudgetResponse,
  activities: Array<{ code: string; durationMonths: number }>,
): BudgetAssignment[] {
  const durationByCode = new Map(activities.map((a) => [a.code, Math.max(1, Math.round(a.durationMonths) || 1)]));
  return res.activities
    .filter((a) => durationByCode.has(a.activityCode.trim()))
    .map((a) => {
      const code = a.activityCode.trim();
      const duration = durationByCode.get(code) ?? 12;
      const budgetItems: BudgetItem[] = a.items.map((item) => ({
        id: uid('bi'),
        category: item.category,
        description: item.description,
        unit: item.unit,
        quantity: Math.max(0, item.quantity),
        months: Math.min(Math.max(1, item.months), duration),
        monthlyCost: Math.max(0, item.monthlyCost),
      }));
      return { activityCode: code, budgetItems };
    });
}

export function normalizeSummary(res: SummaryResponse): ExecutiveSummary {
  return {
    problemStatement: res.summary.problemStatement,
    justification: res.summary.justification,
    generalObjective: res.summary.generalObjective,
    expectedResults: [...res.summary.expectedResults],
    sustainability: res.summary.sustainability,
    risks: [...res.summary.risks],
  };
}

/* ---------- Resultados de cada etapa (lo que devuelve la API) ---------- */

export interface StageResults {
  stakeholders: { stakeholders: Stakeholder[] };
  trees: { problemTree: ProblemTree; objectiveTree: ObjectiveTree };
  logframe: { logframe: Logframe };
  activities: { activities: Activity[] };
  budget: { assignments: BudgetAssignment[] };
  summary: { summary: ExecutiveSummary };
}

/** Aplica el resultado de una etapa al borrador del proyecto (dentro de un productor de Immer). */
export function applyBuildStage<S extends BuildStage>(draft: Project, stage: S, data: StageResults[S]): void {
  switch (stage) {
    case 'stakeholders': {
      draft.stakeholders = (data as StageResults['stakeholders']).stakeholders;
      break;
    }
    case 'trees': {
      const d = data as StageResults['trees'];
      draft.problemTree = d.problemTree;
      draft.objectiveTree = d.objectiveTree;
      break;
    }
    case 'logframe': {
      const nextLogframe = (data as StageResults['logframe']).logframe;
      // Conserva la relación actividad -> componente por código (C1, C2...) al regenerar.
      const oldCodeById = new Map((draft.logframe?.components ?? []).map((c) => [c.id, c.code]));
      const newIdByCode = new Map(nextLogframe.components.map((c) => [c.code, c.id]));
      const fallbackId = nextLogframe.components[0]?.id ?? '';
      draft.activities.forEach((a) => {
        const code = oldCodeById.get(a.componentId);
        a.componentId = (code && newIdByCode.get(code)) || fallbackId;
      });
      draft.logframe = nextLogframe;
      break;
    }
    case 'activities': {
      const incoming = (data as StageResults['activities']).activities;
      // El servidor devuelve componentId con el código del componente (C1, C2...); se traduce al id real.
      const components = draft.logframe?.components ?? [];
      const idByCode = new Map(components.map((c) => [c.code, c.id]));
      const componentIds = new Set(components.map((c) => c.id));
      const fallbackId = components[0]?.id ?? '';
      // Conserva las partidas existentes de actividades con el mismo nombre al regenerar.
      const previous = new Map(draft.activities.map((a) => [a.name.trim().toLowerCase(), a.budgetItems]));
      draft.activities = incoming.map((a) => ({
        ...a,
        componentId: componentIds.has(a.componentId) ? a.componentId : idByCode.get(a.componentId) ?? fallbackId,
        budgetItems: previous.get(a.name.trim().toLowerCase()) ?? [],
      }));
      break;
    }
    case 'budget': {
      const assignments = (data as StageResults['budget']).assignments;
      const byCode = new Map(assignments.map((a) => [a.activityCode, a.budgetItems]));
      draft.activities.forEach((a) => {
        const items = byCode.get(a.code);
        if (items) a.budgetItems = items;
      });
      break;
    }
    case 'summary': {
      draft.summary = (data as StageResults['summary']).summary;
      break;
    }
  }
}
