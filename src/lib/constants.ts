import type { BuildStage, BudgetCategory, Currency, StageState } from './types';

export const CURRENCIES: Array<{ code: Currency; label: string; hint: string }> = [
  { code: 'COP', label: 'Pesos colombianos (COP)', hint: 'Montos sin decimales' },
  { code: 'USD', label: 'Dólares estadounidenses (USD)', hint: 'Montos con centavos' },
  { code: 'EUR', label: 'Euros (EUR)', hint: 'Montos con centavos' },
];

export const CURRENCY_NAME: Record<Currency, string> = {
  COP: 'pesos colombianos (COP)',
  USD: 'dólares estadounidenses (USD)',
  EUR: 'euros (EUR)',
};

export const BUDGET_CATEGORIES: Array<{ id: BudgetCategory; label: string }> = [
  { id: 'talento', label: 'Talento humano' },
  { id: 'equipos', label: 'Equipos' },
  { id: 'materiales', label: 'Materiales' },
  { id: 'servicios', label: 'Servicios' },
  { id: 'tecnologia', label: 'Tecnologías' },
];

export function categoryLabel(id: BudgetCategory): string {
  return BUDGET_CATEGORIES.find((c) => c.id === id)?.label ?? id;
}

export const BUILD_STAGES: Array<{
  id: BuildStage;
  label: string;
  short: string;
  description: string;
}> = [
  {
    id: 'stakeholders',
    label: 'Matriz de involucrados',
    short: 'Involucrados',
    description: 'Identificando actores, intereses, poder y estrategia de participación.',
  },
  {
    id: 'trees',
    label: 'Árboles de problemas y soluciones',
    short: 'Árboles',
    description: 'Ordenando causas, efectos, medios y fines.',
  },
  {
    id: 'logframe',
    label: 'Matriz de marco lógico',
    short: 'Marco lógico',
    description: 'Redactando fin, propósito, componentes, indicadores, medios de verificación y supuestos.',
  },
  {
    id: 'activities',
    label: 'Actividades',
    short: 'Actividades',
    description: 'Definiendo actividades, responsables, indicadores de resultado y supuestos.',
  },
  {
    id: 'budget',
    label: 'Presupuesto',
    short: 'Presupuesto',
    description: 'Estimando talento humano, equipos, materiales, servicios y tecnologías.',
  },
  {
    id: 'summary',
    label: 'Resumen ejecutivo',
    short: 'Resumen',
    description: 'Integrando la síntesis del proyecto.',
  },
];

export const STAKEHOLDER_TYPES = [
  'Público',
  'Privado',
  'Social',
  'Comunitario',
  'Académico',
  'Cooperación',
  'Otro',
] as const;

export const POWER_LEVELS = ['Alto', 'Medio', 'Bajo'] as const;
export const POSITIONS = ['A favor', 'Neutral', 'En contra'] as const;

export function emptyStageStates(): Record<BuildStage, StageState> {
  return {
    stakeholders: { status: 'idle' },
    trees: { status: 'idle' },
    logframe: { status: 'idle' },
    activities: { status: 'idle' },
    budget: { status: 'idle' },
    summary: { status: 'idle' },
  };
}
