import { describe, expect, it } from 'vitest';
import { computeBudget, computeCoherence, computeSchedule, itemTotal } from '../budget';
import { demoProject } from '../demo';
import type { Activity, BudgetItem, LogframeComponent } from '../types';

function item(partial: Partial<BudgetItem> = {}): BudgetItem {
  return {
    id: 'bi-1',
    category: 'materiales',
    description: 'Ítem',
    unit: 'unidad',
    quantity: 1,
    months: 1,
    monthlyCost: 100,
    ...partial,
  };
}

function activity(partial: Partial<Activity> & Pick<Activity, 'id' | 'code'>): Activity {
  return {
    componentId: 'comp-1',
    name: partial.name ?? 'Actividad',
    description: '',
    responsible: 'Coordinación',
    resultIndicators: ['Indicador'],
    assumptions: ['Supuesto'],
    startMonth: 1,
    durationMonths: 1,
    budgetItems: [],
    ...partial,
  };
}

function component(id: string, code: string, name: string): LogframeComponent {
  return {
    id,
    code,
    name,
    statement: '',
    indicators: [],
    meansOfVerification: [],
    assumptions: [],
  };
}

describe('itemTotal', () => {
  it('multiplica cantidad × meses × costo mensual', () => {
    expect(itemTotal(item({ quantity: 2, months: 3, monthlyCost: 100 }))).toBe(600);
  });

  it('trata valores inválidos o negativos como cero', () => {
    expect(itemTotal(item({ quantity: -2, months: 3, monthlyCost: 100 }))).toBe(0);
    expect(itemTotal(item({ quantity: 2, months: Number.NaN, monthlyCost: 100 }))).toBe(0);
    expect(itemTotal(item({ quantity: 2, months: 3, monthlyCost: -5 }))).toBe(0);
  });
});

describe('computeSchedule', () => {
  it('deriva los meses del proyecto a partir de la actividad más tardía', () => {
    const schedule = computeSchedule(
      [
        activity({ id: 'a1', code: '1.1', startMonth: 1, durationMonths: 3 }),
        activity({ id: 'a2', code: '1.2', startMonth: 4, durationMonths: 2 }),
      ],
      '2027-02-01',
    );
    expect(schedule.totalMonths).toBe(5);
    expect(schedule.months.map((m) => m.index)).toEqual([1, 2, 3, 4, 5]);
    expect(schedule.months[0].key).toBe('2027-02');
    expect(schedule.months[4].key).toBe('2027-06');
  });

  it('usa al menos un mes cuando no hay actividades', () => {
    const schedule = computeSchedule([], '2027-02-01');
    expect(schedule.totalMonths).toBe(1);
    expect(schedule.months).toHaveLength(1);
  });

  it('ignora fechas inválidas y límites fuera de rango', () => {
    const schedule = computeSchedule(
      [activity({ id: 'a1', code: '1.1', startMonth: 0, durationMonths: 0 })],
      '2027-02-01',
    );
    expect(schedule.totalMonths).toBe(1);
  });
});

describe('computeBudget', () => {
  const components = [component('comp-1', 'C1', 'Componente uno'), component('comp-2', 'C2', 'Componente dos')];
  const activities: Activity[] = [
    activity({
      id: 'a1',
      code: '1.1',
      componentId: 'comp-1',
      startMonth: 1,
      durationMonths: 2,
      budgetItems: [item({ id: 'b1', category: 'materiales', quantity: 2, months: 2, monthlyCost: 100 })],
    }),
    activity({
      id: 'a2',
      code: '2.1',
      componentId: 'comp-2',
      startMonth: 3,
      durationMonths: 3,
      budgetItems: [item({ id: 'b2', category: 'talento', quantity: 1, months: 3, monthlyCost: 50 })],
    }),
  ];

  it('calcula subtotales, imprevistos y total', () => {
    const b = computeBudget({ activities, components, contingencyPct: 10, startDate: '2027-02-01' });
    expect(b.subtotal).toBe(550);
    expect(b.contingency).toBe(55);
    expect(b.total).toBe(605);
    expect(b.itemCount).toBe(2);
  });

  it('agrupa por componente y conserva el orden', () => {
    const b = computeBudget({ activities, components, contingencyPct: 0, startDate: '2027-02-01' });
    expect(b.components.map((g) => g.componentId)).toEqual(['comp-1', 'comp-2']);
    expect(b.components[0].subtotal).toBe(400);
    expect(b.components[1].subtotal).toBe(150);
    expect(b.components[0].activities[0].items[0].total).toBe(400);
  });

  it('reparte cada partida linealmente entre los meses de su actividad', () => {
    const b = computeBudget({ activities, components, contingencyPct: 0, startDate: '2027-02-01' });
    expect(b.totalMonths).toBe(5);
    expect(b.monthly.map((m) => m.amount)).toEqual([200, 200, 50, 50, 50]);
    expect(b.monthly.map((m) => m.cumulative)).toEqual([200, 400, 450, 500, 550]);
  });

  it('limita el reparto mensual a la duración de la actividad sin perder el total', () => {
    const b = computeBudget({
      activities: [
        activity({
          id: 'a1',
          code: '1.1',
          startMonth: 1,
          durationMonths: 2,
          budgetItems: [item({ id: 'b1', quantity: 1, months: 4, monthlyCost: 100 })],
        }),
      ],
      components: [component('comp-1', 'C1', 'Componente uno')],
      contingencyPct: 0,
      startDate: '2027-02-01',
    });
    expect(b.subtotal).toBe(400);
    expect(b.monthly.map((m) => m.amount)).toEqual([200, 200]);
  });

  it('agrupa actividades huérfanas en "Sin componente"', () => {
    const b = computeBudget({
      activities: [
        ...activities,
        activity({
          id: 'a3',
          code: '3.1',
          componentId: 'no-existe',
          startMonth: 2,
          durationMonths: 1,
          budgetItems: [item({ id: 'b3', category: 'servicios', quantity: 1, months: 1, monthlyCost: 10 })],
        }),
      ],
      components,
      contingencyPct: 0,
      startDate: '2027-02-01',
    });
    const orphan = b.components.find((g) => g.componentId === '__none__');
    expect(orphan).toBeDefined();
    expect(orphan?.activities.map((r) => r.activity.id)).toEqual(['a3']);
    expect(orphan?.subtotal).toBe(10);
    expect(b.subtotal).toBe(560);
  });

  it('calcula participación por categoría', () => {
    const b = computeBudget({ activities, components, contingencyPct: 0, startDate: '2027-02-01' });
    const materiales = b.categories.find((c) => c.category === 'materiales');
    const talento = b.categories.find((c) => c.category === 'talento');
    expect(materiales?.subtotal).toBe(400);
    expect(materiales?.share).toBeCloseTo(400 / 550);
    expect(talento?.subtotal).toBe(150);
    expect(b.categories).toHaveLength(5);
  });

  it('normaliza imprevistos negativos o inválidos a cero', () => {
    const b = computeBudget({ activities, components, contingencyPct: -5, startDate: '2027-02-01' });
    expect(b.contingency).toBe(0);
    expect(b.total).toBe(550);
    const nan = computeBudget({ activities, components, contingencyPct: Number.NaN, startDate: '2027-02-01' });
    expect(nan.contingency).toBe(0);
  });

  it('no falla con un proyecto sin actividades ni partidas', () => {
    const b = computeBudget({ activities: [], components: [], contingencyPct: 10, startDate: '2027-02-01' });
    expect(b.subtotal).toBe(0);
    expect(b.total).toBe(0);
    expect(b.monthly).toHaveLength(1);
    expect(b.components).toHaveLength(0);
  });
});

describe('computeCoherence', () => {
  it('el proyecto de ejemplo cumple todas las verificaciones', () => {
    const checks = computeCoherence(demoProject);
    expect(checks.length).toBeGreaterThanOrEqual(10);
    expect(checks.filter((c) => !c.ok)).toEqual([]);
  });

  it('detecta actividades sin responsable', () => {
    const project = structuredClone(demoProject);
    project.activities[0].responsible = '';
    const check = computeCoherence(project).find((c) => c.id === 'responsible');
    expect(check?.ok).toBe(false);
    expect(check?.detail).toContain('sin responsable');
  });

  it('detecta un árbol incompleto', () => {
    const project = structuredClone(demoProject);
    project.problemTree = { central: '', causes: [], effects: [] };
    const check = computeCoherence(project).find((c) => c.id === 'trees');
    expect(check?.ok).toBe(false);
  });

  it('detecta partidas faltantes y presupuesto en cero', () => {
    const project = structuredClone(demoProject);
    project.budgetSettings.contingencyPct = 0;
    for (const a of project.activities) a.budgetItems = [];
    const checks = computeCoherence(project);
    expect(checks.find((c) => c.id === 'activity-budget')?.ok).toBe(false);
    expect(checks.find((c) => c.id === 'budget-total')?.ok).toBe(false);
  });

  it('falla las verificaciones dependientes de actividades cuando no hay actividades', () => {
    const project = structuredClone(demoProject);
    project.activities = [];
    const checks = computeCoherence(project);
    for (const id of ['responsible', 'result-indicators', 'activity-assumptions', 'activity-budget', 'dates']) {
      expect(checks.find((c) => c.id === id)?.ok).toBe(false);
    }
  });
});
