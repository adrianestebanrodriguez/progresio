import { computeBudget } from './budget';
import { isReconciliationStale } from './funding/hash';
import { isDofaOlderThanReconciliation, isDofaStale } from './funding/dofa';
import type { BuildStage, Project } from './types';

export type SectionKey =
  | 'alternativas'
  | 'involucrados'
  | 'arbol-problemas'
  | 'arbol-soluciones'
  | 'marco-logico'
  | 'actividades'
  | 'cronograma'
  | 'presupuesto'
  | 'resumen'
  | 'informe'
  | 'financiadores'
  | 'conciliacion'
  | 'dofa'
  | 'informe-financiacion';

export type SectionDot = 'todo' | 'partial' | 'done' | 'running' | 'error';

export interface NavItem {
  key: SectionKey;
  label: string;
  /** Segmento de ruta después de /proyecto/[id]. Vacío para el resumen. */
  path: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Diseño',
    items: [{ key: 'alternativas', label: 'Alternativas', path: 'alternativas' }],
  },
  {
    label: 'Formulación',
    items: [
      { key: 'involucrados', label: 'Involucrados', path: 'involucrados' },
      { key: 'arbol-problemas', label: 'Árbol de problemas', path: 'arbol-problemas' },
      { key: 'arbol-soluciones', label: 'Árbol de soluciones', path: 'arbol-soluciones' },
      { key: 'marco-logico', label: 'Marco lógico', path: 'marco-logico' },
      { key: 'actividades', label: 'Actividades', path: 'actividades' },
      { key: 'cronograma', label: 'Cronograma', path: 'cronograma' },
      { key: 'presupuesto', label: 'Presupuesto', path: 'presupuesto' },
    ],
  },
  {
    label: 'Entrega',
    items: [
      { key: 'resumen', label: 'Resumen', path: '' },
      { key: 'informe', label: 'Informe', path: 'informe' },
    ],
  },
  {
    label: 'Financiación',
    items: [
      { key: 'financiadores', label: 'Financiadores', path: 'financiadores' },
      { key: 'conciliacion', label: 'Conciliación', path: 'conciliacion' },
      { key: 'dofa', label: 'DOFA', path: 'dofa' },
      { key: 'informe-financiacion', label: 'Informe de financiación', path: 'financiacion/informe' },
    ],
  },
];

const STAGE_BY_SECTION: Partial<Record<SectionKey, BuildStage>> = {
  involucrados: 'stakeholders',
  'arbol-problemas': 'trees',
  'arbol-soluciones': 'trees',
  'marco-logico': 'logframe',
  actividades: 'activities',
  cronograma: 'activities',
  presupuesto: 'budget',
  resumen: 'summary',
};

function hasTree(tree: { central: string; children?: unknown } | null, items: unknown[] | undefined): boolean {
  return Boolean(tree && tree.central.trim() && items && items.length > 0);
}

/** Estado de una sección para el punto de la cadena causal en la barra lateral. */
export function sectionStatus(project: Project, key: SectionKey): SectionDot {
  if (key === 'informe') {
    return project.stage === 'ready' ? 'done' : 'todo';
  }

  if (key === 'financiadores' || key === 'conciliacion' || key === 'dofa' || key === 'informe-financiacion') {
    const funding = project.funding;
    if (key === 'financiadores') {
      const st = funding.stages.funders;
      if (st.status === 'error') return 'error';
      if (st.status === 'running') return 'running';
      return funding.funders.length > 0 ? 'done' : 'todo';
    }
    if (key === 'conciliacion') {
      const st = funding.stages.reconcile;
      if (st.status === 'error') return 'error';
      if (st.status === 'running') return 'running';
      if (!funding.reconciliation) return 'todo';
      return isReconciliationStale(project) ? 'partial' : 'done';
    }
    if (key === 'dofa') {
      const st = funding.stages.dofa;
      if (st.status === 'error') return 'error';
      if (st.status === 'running') return 'running';
      if (!funding.dofa) return 'todo';
      return isDofaStale(project) || isDofaOlderThanReconciliation(project) ? 'partial' : 'done';
    }
    return funding.funders.length > 0 && funding.stages.funders.status === 'done' ? 'done' : 'todo';
  }

  const stageId = STAGE_BY_SECTION[key];
  if (stageId) {
    const st = project.build.stages[stageId];
    const current = project.build.currentStage === stageId;
    if (st.status === 'error') return 'error';
    if (st.status === 'running' || (current && project.build.status === 'running' && st.status !== 'done')) {
      return 'running';
    }
  }

  const budget = () =>
    computeBudget({
      activities: project.activities,
      components: project.logframe?.components ?? [],
      contingencyPct: project.budgetSettings.contingencyPct,
      startDate: project.meta.startDate,
    });

  switch (key) {
    case 'alternativas': {
      if (project.selectedAlternativeId || project.stage !== 'brief') return 'done';
      return project.alternatives.length > 0 ? 'partial' : 'todo';
    }
    case 'involucrados': {
      if (project.stakeholders.length >= 3) return 'done';
      return project.stakeholders.length > 0 ? 'partial' : 'todo';
    }
    case 'arbol-problemas': {
      if (hasTree(project.problemTree, project.problemTree?.causes) && hasTree(project.problemTree, project.problemTree?.effects)) {
        return 'done';
      }
      return project.problemTree ? 'partial' : 'todo';
    }
    case 'arbol-soluciones': {
      if (hasTree(project.objectiveTree, project.objectiveTree?.means) && hasTree(project.objectiveTree, project.objectiveTree?.ends)) {
        return 'done';
      }
      return project.objectiveTree ? 'partial' : 'todo';
    }
    case 'marco-logico': {
      const lf = project.logframe;
      if (!lf) return 'todo';
      const ok = lf.fin.statement.trim() && lf.proposito.statement.trim() && lf.components.length > 0;
      return ok ? 'done' : 'partial';
    }
    case 'actividades': {
      if (project.activities.length === 0) return 'todo';
      const complete = project.activities.every((a) => a.responsible.trim() && a.resultIndicators.some((t) => t.trim()));
      return complete ? 'done' : 'partial';
    }
    case 'cronograma': {
      if (project.activities.length === 0) return 'todo';
      const ok = project.activities.every((a) => a.startMonth >= 1 && a.durationMonths >= 1);
      return ok ? 'done' : 'partial';
    }
    case 'presupuesto': {
      const b = budget();
      if (b.total > 0) return 'done';
      return b.itemCount > 0 ? 'partial' : 'todo';
    }
    case 'resumen': {
      const s = project.summary;
      if (s && s.problemStatement.trim() && s.generalObjective.trim()) return 'done';
      return 'todo';
    }
  }
}

export const SECTION_LABEL: Record<SectionKey, string> = {
  alternativas: 'Alternativas',
  involucrados: 'Matriz de involucrados',
  'arbol-problemas': 'Árbol de problemas',
  'arbol-soluciones': 'Árbol de soluciones',
  'marco-logico': 'Marco lógico',
  actividades: 'Actividades',
  cronograma: 'Cronograma',
  presupuesto: 'Presupuesto',
  resumen: 'Resumen del expediente',
  informe: 'Informe',
  financiadores: 'Financiadores',
  conciliacion: 'Conciliación',
  dofa: 'DOFA',
  'informe-financiacion': 'Informe de financiación',
};

export function sectionKeyFromSegment(segment: string): SectionKey {
  const clean = segment.replace(/\/+$/, '');
  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      if (item.path === clean) return item.key;
    }
  }
  return 'resumen';
}

export function projectPath(id: string, item: NavItem): string {
  return item.path ? `/proyecto/${id}/${item.path}` : `/proyecto/${id}`;
}
