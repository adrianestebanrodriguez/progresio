import { describe, expect, it } from 'vitest';
import { produce } from 'immer';
import {
  applyBuildStage,
  normalizeActivities,
  normalizeAlternatives,
  normalizeBudget,
  normalizeStakeholders,
  normalizeTrees,
} from '../ai/apply';
import { demoProject } from '../demo';
import type { Activity, Logframe, LogframeComponent, Project } from '../types';

function act(partial: Partial<Activity> & Pick<Activity, 'id' | 'code' | 'componentId' | 'name'>): Activity {
  return {
    description: '',
    responsible: 'Equipo',
    resultIndicators: [],
    assumptions: [],
    startMonth: 1,
    durationMonths: 6,
    budgetItems: [],
    ...partial,
  };
}

function comp(id: string, code: string, name: string): LogframeComponent {
  return { id, code, name, statement: '', indicators: [], meansOfVerification: [], assumptions: [] };
}

describe('normalizeAlternatives', () => {
  it('asigna ids alt-1..alt-4', () => {
    const alt = {
      title: 'T',
      approach: 'A',
      mechanism: 'M',
      summary: 'S',
      targetFocus: 'P',
      keyActions: ['a'],
      expectedChange: 'C',
      whyDifferent: 'D',
      novelty: 'N',
      risks: ['r'],
      feasibility: 'Alta' as const,
      timeToResultsMonths: 12,
      estimatedDurationMonths: 18,
      estimatedBudgetLevel: 'Medio' as const,
    };
    const out = normalizeAlternatives({ alternatives: [alt, alt, alt, alt] });
    expect(out.map((a) => a.id)).toEqual(['alt-1', 'alt-2', 'alt-3', 'alt-4']);
  });
});

describe('normalizeStakeholders', () => {
  it('traduce tipos libres a las categorías internas', () => {
    const base = {
      role: 'r',
      expectation: 'e',
      power: 'Alto' as const,
      position: 'A favor' as const,
      strategy: 's',
    };
    const out = normalizeStakeholders({
      stakeholders: [
        { ...base, name: 'a', type: 'Empresa privada' },
        { ...base, name: 'b', type: 'Junta de acción comunal' },
        { ...base, name: 'c', type: 'Organización no gubernamental' },
        { ...base, name: 'd', type: 'Cooperación internacional' },
        { ...base, name: 'e', type: 'Fundación local' },
        { ...base, name: 'f', type: 'Persona natural' },
      ],
    });
    expect(out.map((s) => s.type)).toEqual(['Privado', 'Comunitario', 'Social', 'Cooperación', 'Social', 'Otro']);
    expect(out[0].id).toBe('s1');
    expect(out[4].id).toBe('s5');
  });
});

describe('normalizeTrees', () => {
  it('construye nodos de dos niveles con ids legibles', () => {
    const out = normalizeTrees({
      problemTree: {
        central: 'Problema',
        causes: [{ text: 'Causa 1', subcauses: ['Sub 1', 'Sub 2'] }, { text: 'Causa 2', subcauses: [] }],
        effects: [{ text: 'Efecto 1', subeffects: ['Sub efecto'] }],
      },
      objectiveTree: {
        central: 'Objetivo',
        means: [{ text: 'Medio 1', submeans: ['Sub medio'] }],
        ends: [{ text: 'Fin 1', subends: [] }],
      },
    });
    expect(out.problemTree.causes.map((n) => n.id)).toEqual(['c1', 'c2']);
    expect(out.problemTree.causes[0].children.map((n) => n.id)).toEqual(['c1.1', 'c1.2']);
    expect(out.problemTree.effects[0].id).toBe('e1');
    expect(out.objectiveTree.means[0].children[0].id).toBe('m1.1');
    expect(out.objectiveTree.ends[0].id).toBe('f1');
  });
});

describe('normalizeActivities', () => {
  const components = [
    { id: 'comp-1', code: 'C1', name: 'Nutrición comunitaria' },
    { id: 'comp-2', code: 'C2', name: 'Producción agroecológica' },
  ];
  const base = {
    name: 'Actividad',
    description: 'Desc',
    responsible: 'Equipo',
    resultIndicators: ['Indicador'],
    assumptions: ['Supuesto'],
    startMonth: 1,
    durationMonths: 3,
  };

  it('resuelve el componente por código, número o nombre y asigna códigos por componente', () => {
    const out = normalizeActivities(
      {
        activities: [
          { ...base, componentCode: 'C2' },
          { ...base, componentCode: '1' },
          { ...base, componentCode: 'Componente 2' },
          { ...base, componentCode: 'Producción agroecológica' },
          { ...base, componentCode: 'desconocido' },
        ],
      },
      components,
    );
    expect(out.map((a) => a.componentId)).toEqual(['comp-2', 'comp-1', 'comp-2', 'comp-2', 'comp-1']);
    expect(out.map((a) => a.code)).toEqual(['2.1', '1.1', '2.2', '2.3', '1.2']);
  });

  it('inicia sin partidas presupuestarias', () => {
    const out = normalizeActivities({ activities: [{ ...base, componentCode: 'C1' }] }, components);
    expect(out[0].budgetItems).toEqual([]);
  });
});

describe('normalizeBudget', () => {
  it('descarta códigos desconocidos, limita meses a la duración y sanea valores negativos', () => {
    const out = normalizeBudget(
      {
        activities: [
          {
            activityCode: '1.1',
            items: [
              {
                category: 'talento',
                description: 'Capacitador',
                unit: 'persona',
                quantity: -2,
                months: 12,
                monthlyCost: -10,
              },
              {
                category: 'equipos',
                description: 'Báscula',
                unit: 'unidad',
                quantity: 2,
                months: 0,
                monthlyCost: 100,
              },
            ],
          },
          { activityCode: '9.9', items: [] },
        ],
      },
      [{ code: '1.1', durationMonths: 4 }],
    );
    expect(out).toHaveLength(1);
    expect(out[0].activityCode).toBe('1.1');
    expect(out[0].budgetItems).toHaveLength(2);
    expect(out[0].budgetItems[0]).toMatchObject({ category: 'talento', quantity: 0, months: 4, monthlyCost: 0 });
    expect(out[0].budgetItems[1]).toMatchObject({ category: 'equipos', quantity: 2, months: 1, monthlyCost: 100 });
    expect(out[0].budgetItems[0].id).toMatch(/^bi-/);
  });
});

describe('applyBuildStage', () => {
  it('activities: traduce componentCode (C1/C2) al id real y conserva partidas por nombre', () => {
    const base: Project = structuredClone(demoProject);
    base.logframe = { ...(base.logframe as Logframe), components: [comp('comp-1', 'C1', 'Uno'), comp('comp-2', 'C2', 'Dos')] };
    base.activities = [
      act({
        id: 'old',
        code: '1.1',
        componentId: 'comp-1',
        name: 'Capacitar familias',
        budgetItems: [
          {
            id: 'bi-x',
            category: 'materiales',
            description: 'Cartillas',
            unit: 'unidad',
            quantity: 10,
            months: 1,
            monthlyCost: 5000,
          },
        ],
      }),
    ];
    const incoming = [
      act({ id: 'new-1', code: '2.1', componentId: 'C2', name: '  capacitar familias ' }),
      act({ id: 'new-2', code: '1.1', componentId: 'C1', name: 'Otra actividad' }),
      act({ id: 'new-3', code: '3.1', componentId: 'C9', name: 'Sin coincidencia' }),
    ];
    const next = produce(base, (d) => {
      applyBuildStage(d, 'activities', { activities: incoming });
    });
    expect(next.activities.map((a) => a.componentId)).toEqual(['comp-2', 'comp-1', 'comp-1']);
    expect(next.activities[0].budgetItems).toHaveLength(1);
    expect(next.activities[0].budgetItems[0].id).toBe('bi-x');
    expect(next.activities[1].budgetItems).toEqual([]);
  });

  it('logframe: remapea actividades al nuevo componente con el mismo código y usa el primero como respaldo', () => {
    const base: Project = structuredClone(demoProject);
    base.logframe = {
      fin: { statement: 'Fin', indicators: [], meansOfVerification: [], assumptions: [] },
      proposito: { statement: 'Propósito', indicators: [], meansOfVerification: [], assumptions: [] },
      components: [comp('old-1', 'C1', 'Uno'), comp('old-2', 'C2', 'Dos')],
    };
    base.activities = [
      act({ id: 'a1', code: '1.1', componentId: 'old-1', name: 'A1' }),
      act({ id: 'a2', code: '2.1', componentId: 'old-2', name: 'A2' }),
      act({ id: 'a3', code: '9.1', componentId: 'old-inexistente', name: 'A3' }),
    ];
    const nextLogframe: Logframe = {
      fin: { statement: 'Fin nuevo', indicators: [], meansOfVerification: [], assumptions: [] },
      proposito: { statement: 'Propósito nuevo', indicators: [], meansOfVerification: [], assumptions: [] },
      components: [comp('new-1', 'C1', 'Uno nuevo'), comp('new-2', 'C2', 'Dos nuevo'), comp('new-3', 'C3', 'Tres')],
    };
    const next = produce(base, (d) => {
      applyBuildStage(d, 'logframe', { logframe: nextLogframe });
    });
    expect(next.activities.map((a) => a.componentId)).toEqual(['new-1', 'new-2', 'new-1']);
    expect(next.activities[0].name).toBe('A1');
    expect(next.logframe?.components.map((c) => c.id)).toEqual(['new-1', 'new-2', 'new-3']);
  });

  it('budget: reemplaza las partidas de las actividades incluidas y conserva las demás', () => {
    const base: Project = structuredClone(demoProject);
    base.activities = [
      act({
        id: 'a1',
        code: '1.1',
        componentId: 'comp-1',
        name: 'A1',
        budgetItems: [
          { id: 'vieja', category: 'materiales', description: 'Vieja', unit: 'u', quantity: 1, months: 1, monthlyCost: 1 },
        ],
      }),
      act({
        id: 'a2',
        code: '1.2',
        componentId: 'comp-1',
        name: 'A2',
        budgetItems: [
          { id: 'intacta', category: 'materiales', description: 'Intacta', unit: 'u', quantity: 1, months: 1, monthlyCost: 1 },
        ],
      }),
    ];
    const next = produce(base, (d) => {
      applyBuildStage(d, 'budget', {
        assignments: [
          {
            activityCode: '1.1',
            budgetItems: [
              { id: 'nueva', category: 'equipos', description: 'Nueva', unit: 'u', quantity: 2, months: 3, monthlyCost: 100 },
            ],
          },
        ],
      });
    });
    expect(next.activities[0].budgetItems.map((i) => i.id)).toEqual(['nueva']);
    expect(next.activities[1].budgetItems.map((i) => i.id)).toEqual(['intacta']);
  });

  it('stakeholders, trees y summary reemplazan su sección', () => {
    const base: Project = structuredClone(demoProject);
    const next = produce(base, (d) => {
      applyBuildStage(d, 'summary', {
        summary: {
          problemStatement: 'P',
          justification: 'J',
          generalObjective: 'O',
          expectedResults: ['R'],
          sustainability: 'S',
          risks: ['X'],
        },
      });
      applyBuildStage(d, 'trees', {
        problemTree: { central: 'PC', causes: [], effects: [] },
        objectiveTree: { central: 'OC', means: [], ends: [] },
      });
    });
    expect(next.summary?.generalObjective).toBe('O');
    expect(next.problemTree?.central).toBe('PC');
    expect(next.objectiveTree?.central).toBe('OC');
  });
});
