import type {
  BuildStage,
  BudgetCategory,
  Currency,
  FundingFilters,
  FundingGeography,
  FundingStage,
  FunderType,
  StageState,
} from './types';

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

/* ------------------------------- Financiación ------------------------------ */

export const FUNDING_STAGES: Array<{
  id: FundingStage;
  label: string;
  short: string;
  description: string;
}> = [
  {
    id: 'funders',
    label: 'Radar de financiadores',
    short: 'Financiadores',
    description: 'Buscando fondos, tesis de inversión y criterios de elegibilidad.',
  },
  {
    id: 'theses',
    label: 'Análisis de tesis y criterios',
    short: 'Tesis',
    description: 'Profundizando en los criterios de evaluación de los fondos seleccionados.',
  },
  {
    id: 'reconcile',
    label: 'Conciliación del expediente',
    short: 'Conciliación',
    description: 'Contrastando el expediente con cada tesis y proponiendo mejoras.',
  },
  {
    id: 'dofa',
    label: 'DOFA para el analista',
    short: 'DOFA',
    description: 'Sintetizando fortalezas, debilidades, oportunidades, amenazas y estrategias.',
  },
];

export const FUNDER_TYPES: FunderType[] = [
  'Cooperación',
  'Multilateral',
  'Público',
  'Filantropía',
  'Banca de desarrollo',
  'VC impacto',
  'Aceleradora',
];

export const FUNDING_GEOGRAPHIES: Array<{ id: FundingGeography; label: string }> = [
  { id: 'proyecto', label: 'País y región del proyecto + fondos globales' },
  { id: 'latam', label: 'Latinoamérica y fondos globales' },
  { id: 'global', label: 'Cobertura global' },
];

export const DEFAULT_FUNDING_FILTERS: FundingFilters = {
  types: [],
  geography: 'proyecto',
  onlyVerified: false,
};

export function emptyFundingStageStates(): Record<FundingStage, StageState> {
  return {
    funders: { status: 'idle' },
    theses: { status: 'idle' },
    reconcile: { status: 'idle' },
    dofa: { status: 'idle' },
  };
}
