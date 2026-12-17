import type {
  Activity,
  BudgetCategory,
  BudgetItem,
  LogframeComponent,
  Project,
} from './types';
import { BUDGET_CATEGORIES } from './constants';
import { addMonthsIso, monthKey, monthLabel, monthLabelShort } from './format';

function positive(n: number): number {
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function clampInt(n: number, min: number, max: number): number {
  const v = Number.isFinite(n) ? Math.round(n) : min;
  return Math.min(Math.max(v, min), Math.max(min, max));
}

/** Costo total de una partida = cantidad × tiempo de uso (meses) × costo por mes. */
export function itemTotal(item: BudgetItem): number {
  return positive(item.quantity) * positive(item.months) * positive(item.monthlyCost);
}

export interface MonthInfo {
  index: number;
  key: string;
  label: string;
  short: string;
}

export interface ScheduleInfo {
  totalMonths: number;
  months: MonthInfo[];
}

/** Cronograma derivado de las actividades: meses del proyecto a partir de la fecha de inicio. */
export function computeSchedule(activities: Activity[], startDate: string): ScheduleInfo {
  const maxEnd = activities.reduce(
    (max, a) => Math.max(max, clampInt(a.startMonth, 1, 120) + clampInt(a.durationMonths, 1, 120) - 1),
    0,
  );
  const totalMonths = Math.max(1, maxEnd);
  const months: MonthInfo[] = Array.from({ length: totalMonths }, (_, i) => {
    const d = addMonthsIso(startDate || '2027-01-01', i);
    return { index: i + 1, key: monthKey(d), label: monthLabel(d), short: monthLabelShort(d) };
  });
  return { totalMonths, months };
}

export interface ActivityBudgetRow {
  activity: Activity;
  items: Array<{ item: BudgetItem; total: number }>;
  subtotal: number;
}

export interface ComponentBudgetGroup {
  componentId: string;
  code: string;
  name: string;
  subtotal: number;
  activities: ActivityBudgetRow[];
}

export interface CategoryBudgetRow {
  category: BudgetCategory;
  label: string;
  subtotal: number;
  share: number;
}

export interface MonthlyRow extends MonthInfo {
  amount: number;
  cumulative: number;
}

export interface BudgetComputation {
  activities: ActivityBudgetRow[];
  components: ComponentBudgetGroup[];
  categories: CategoryBudgetRow[];
  itemCount: number;
  subtotal: number;
  contingencyPct: number;
  contingency: number;
  total: number;
  monthly: MonthlyRow[];
  totalMonths: number;
}

export interface BudgetInput {
  activities: Activity[];
  components: LogframeComponent[];
  contingencyPct: number;
  startDate: string;
}

export function computeBudget(input: BudgetInput): BudgetComputation {
  const { activities, components, startDate } = input;
  const schedule = computeSchedule(activities, startDate);
  const totalMonths = schedule.totalMonths;
  const contingencyPct = Number.isFinite(input.contingencyPct)
    ? Math.max(0, input.contingencyPct)
    : 0;

  const activityRows: ActivityBudgetRow[] = activities.map((activity) => {
    const items = (activity.budgetItems || []).map((item) => ({ item, total: itemTotal(item) }));
    const subtotal = items.reduce((sum, r) => sum + r.total, 0);
    return { activity, items, subtotal };
  });

  const byId = new Map(activityRows.map((r) => [r.activity.id, r]));
  const used = new Set<string>();

  const groups: ComponentBudgetGroup[] = components.map((component) => {
    const rows = activityRows.filter((r) => r.activity.componentId === component.id);
    rows.forEach((r) => used.add(r.activity.id));
    return {
      componentId: component.id,
      code: component.code,
      name: component.name,
      subtotal: rows.reduce((sum, r) => sum + r.subtotal, 0),
      activities: rows,
    };
  });

  const orphans = activityRows.filter((r) => !used.has(r.activity.id));
  if (orphans.length > 0) {
    groups.push({
      componentId: '__none__',
      code: '—',
      name: 'Sin componente',
      subtotal: orphans.reduce((sum, r) => sum + r.subtotal, 0),
      activities: orphans,
    });
  }

  const allItems = activityRows.flatMap((r) => r.items);
  const subtotal = allItems.reduce((sum, r) => sum + r.total, 0);

  const categories: CategoryBudgetRow[] = BUDGET_CATEGORIES.map((c) => {
    const catSubtotal = allItems
      .filter((r) => r.item.category === c.id)
      .reduce((sum, r) => sum + r.total, 0);
    return {
      category: c.id,
      label: c.label,
      subtotal: catSubtotal,
      share: subtotal > 0 ? catSubtotal / subtotal : 0,
    };
  });

  const contingency = (subtotal * contingencyPct) / 100;
  const total = subtotal + contingency;

  // Desembolso mensual: cada partida se reparte linealmente entre los meses de su actividad.
  const amounts = new Array<number>(totalMonths).fill(0);
  for (const activity of activities) {
    const start = clampInt(activity.startMonth, 1, totalMonths);
    const duration = clampInt(activity.durationMonths, 1, 120);
    for (const item of activity.budgetItems || []) {
      const totalItem = itemTotal(item);
      if (totalItem <= 0) continue;
      const spread = clampInt(item.months, 1, duration);
      const perMonth = totalItem / spread;
      for (let k = 0; k < spread; k += 1) {
        const idx = start + k;
        if (idx <= totalMonths) amounts[idx - 1] += perMonth;
      }
    }
  }

  let cumulative = 0;
  const monthly: MonthlyRow[] = schedule.months.map((m, i) => {
    const amount = amounts[i] || 0;
    cumulative += amount;
    return { ...m, amount, cumulative };
  });

  return {
    activities: activityRows,
    components: groups,
    categories,
    itemCount: allItems.length,
    subtotal,
    contingencyPct,
    contingency,
    total,
    monthly,
    totalMonths,
  };
}

export interface CoherenceCheck {
  id: string;
  label: string;
  ok: boolean;
  detail: string;
}

/** Verificación en vivo de la consistencia interna del expediente. */
export function computeCoherence(project: Project): CoherenceCheck[] {
  const { stakeholders, problemTree, objectiveTree, logframe, activities, summary } = project;
  const components = logframe?.components ?? [];
  const checks: CoherenceCheck[] = [];

  checks.push({
    id: 'stakeholders',
    label: 'Matriz de involucrados identificada',
    ok: stakeholders.length >= 3,
    detail:
      stakeholders.length >= 3
        ? `${stakeholders.length} actores registrados`
        : 'Registra al menos 3 actores relevantes',
  });

  const treesOk = Boolean(
    problemTree?.central &&
      problemTree.causes.length > 0 &&
      problemTree.effects.length > 0 &&
      objectiveTree?.central &&
      objectiveTree.means.length > 0 &&
      objectiveTree.ends.length > 0,
  );
  checks.push({
    id: 'trees',
    label: 'Árbol de problemas y árbol de soluciones completos',
    ok: treesOk,
    detail: treesOk
      ? `${problemTree?.causes.length ?? 0} causas y ${problemTree?.effects.length ?? 0} efectos con su espejo en medios y fines`
      : 'Falta completar alguno de los árboles',
  });

  const compsWithIndicator = components.filter((c) =>
    c.indicators.some((i) => i.name.trim() && i.baseline.trim() && i.target.trim()),
  ).length;
  checks.push({
    id: 'component-indicators',
    label: 'Cada componente tiene indicador con línea base y meta',
    ok: components.length > 0 && compsWithIndicator === components.length,
    detail:
      components.length === 0
        ? 'Aún no hay componentes en el marco lógico'
        : compsWithIndicator === components.length
          ? `${components.length} de ${components.length} componentes con indicador completo`
          : `${components.length - compsWithIndicator} de ${components.length} componentes sin indicador completo`,
  });

  const levelsOk =
    Boolean(logframe?.fin.statement.trim() && logframe?.proposito.statement.trim()) &&
    Boolean(
      logframe &&
        logframe.fin.indicators.length > 0 &&
        logframe.fin.meansOfVerification.length > 0 &&
        logframe.fin.assumptions.length > 0 &&
        logframe.proposito.indicators.length > 0 &&
        logframe.proposito.meansOfVerification.length > 0 &&
        logframe.proposito.assumptions.length > 0,
    );
  checks.push({
    id: 'fin-proposito',
    label: 'Fin y propósito con indicadores, medios de verificación y supuestos',
    ok: levelsOk,
    detail: levelsOk ? 'Niveles superiores completos' : 'Completa fin y propósito en el marco lógico',
  });

  const missingResponsible = activities.filter((a) => !a.responsible.trim()).length;
  checks.push({
    id: 'responsible',
    label: 'Todas las actividades tienen responsable',
    ok: activities.length > 0 && missingResponsible === 0,
    detail:
      activities.length === 0
        ? 'Aún no hay actividades'
        : missingResponsible === 0
          ? `${activities.length} actividades con responsable asignado`
          : `${missingResponsible} de ${activities.length} actividades sin responsable`,
  });

  const missingResult = activities.filter(
    (a) => a.resultIndicators.filter((t) => t.trim()).length === 0,
  ).length;
  checks.push({
    id: 'result-indicators',
    label: 'Cada actividad tiene indicador de resultado',
    ok: activities.length > 0 && missingResult === 0,
    detail:
      activities.length === 0
        ? 'Aún no hay actividades'
        : missingResult === 0
          ? 'Todas las actividades tienen al menos un indicador'
          : `${missingResult} de ${activities.length} actividades sin indicador de resultado`,
  });

  const missingAssumption = activities.filter(
    (a) => a.assumptions.filter((t) => t.trim()).length === 0,
  ).length;
  checks.push({
    id: 'activity-assumptions',
    label: 'Cada actividad tiene al menos un supuesto',
    ok: activities.length > 0 && missingAssumption === 0,
    detail:
      activities.length === 0
        ? 'Aún no hay actividades'
        : missingAssumption === 0
          ? 'Supuestos definidos para todas las actividades'
          : `${missingAssumption} de ${activities.length} actividades sin supuestos`,
  });

  const missingBudget = activities.filter((a) => a.budgetItems.length === 0).length;
  checks.push({
    id: 'activity-budget',
    label: 'Cada actividad tiene partidas presupuestarias',
    ok: activities.length > 0 && missingBudget === 0,
    detail:
      activities.length === 0
        ? 'Aún no hay actividades'
        : missingBudget === 0
          ? 'Todas las actividades están presupuestadas'
          : `${missingBudget} de ${activities.length} actividades sin partidas`,
  });

  const badDates = activities.filter(
    (a) => !(a.startMonth >= 1) || !(a.durationMonths >= 1),
  ).length;
  const schedule = computeSchedule(activities, project.meta.startDate);
  checks.push({
    id: 'dates',
    label: 'Cronograma con fechas válidas',
    ok: activities.length > 0 && badDates === 0,
    detail:
      activities.length === 0
        ? 'Aún no hay actividades programadas'
        : badDates === 0
          ? `${activities.length} actividades en ${schedule.totalMonths} meses`
          : `${badDates} actividades con fechas incompletas`,
  });

  const budget = computeBudget({
    activities,
    components,
    contingencyPct: project.budgetSettings.contingencyPct,
    startDate: project.meta.startDate,
  });
  checks.push({
    id: 'budget-total',
    label: 'Presupuesto calculado',
    ok: budget.total > 0,
    detail:
      budget.total > 0
        ? `${budget.itemCount} partidas en ${budget.components.length} componentes`
        : 'Agrega partidas al presupuesto',
  });

  const summaryOk = Boolean(
    summary &&
      summary.problemStatement.trim() &&
      summary.generalObjective.trim() &&
      summary.expectedResults.length > 0,
  );
  checks.push({
    id: 'summary',
    label: 'Resumen ejecutivo redactado',
    ok: summaryOk,
    detail: summaryOk ? 'Problema, objetivo y resultados esperados definidos' : 'Completa el resumen ejecutivo',
  });

  return checks;
}

/** Devuelve las actividades de un componente en el orden actual. */
export function activitiesOf(project: Project, componentId: string): Activity[] {
  return project.activities.filter((a) => a.componentId === componentId);
}
