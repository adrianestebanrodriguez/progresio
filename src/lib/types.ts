export type Currency = 'COP' | 'USD' | 'EUR';

export type BuildStage =
  | 'stakeholders'
  | 'trees'
  | 'logframe'
  | 'activities'
  | 'budget'
  | 'summary';

export type StageStatus = 'idle' | 'running' | 'done' | 'error';

export type ProjectStage = 'brief' | 'alternatives' | 'building' | 'ready';

export interface ProjectBrief {
  /** Campo 1: situación problemática, población objetivo y ubicación. */
  situation: string;
  /** Campo 2: soluciones actuales y resultados o cambios en la población. */
  currentSolutions: string;
}

export interface ProjectMeta {
  title: string;
  currency: Currency;
  /** Primer día del mes de inicio del cronograma (YYYY-MM-01). */
  startDate: string;
  location: string;
  population: string;
  sector: string;
  organization: string;
}

export interface Alternative {
  id: string;
  title: string;
  approach: string;
  mechanism: string;
  summary: string;
  targetFocus: string;
  keyActions: string[];
  expectedChange: string;
  whyDifferent: string;
  novelty: string;
  risks: string[];
  feasibility: 'Alta' | 'Media' | 'Baja';
  timeToResultsMonths: number;
  estimatedDurationMonths: number;
  estimatedBudgetLevel: 'Bajo' | 'Medio' | 'Alto';
}

export interface StageState {
  status: StageStatus;
  error?: string;
}

export interface BuildState {
  status: 'idle' | 'running' | 'error' | 'done';
  currentStage: BuildStage | null;
  stages: Record<BuildStage, StageState>;
}

export interface TreeNode {
  id: string;
  text: string;
  children: TreeNode[];
}

export interface ProblemTree {
  central: string;
  causes: TreeNode[];
  effects: TreeNode[];
}

export interface ObjectiveTree {
  central: string;
  means: TreeNode[];
  ends: TreeNode[];
}

export interface Stakeholder {
  id: string;
  name: string;
  type: string;
  role: string;
  expectation: string;
  power: 'Alto' | 'Medio' | 'Bajo';
  position: 'A favor' | 'Neutral' | 'En contra';
  strategy: string;
}

export interface Indicator {
  id: string;
  name: string;
  baseline: string;
  target: string;
}

export interface LogframeLevel {
  statement: string;
  indicators: Indicator[];
  meansOfVerification: string[];
  assumptions: string[];
}

export interface LogframeComponent extends LogframeLevel {
  id: string;
  code: string;
  name: string;
}

export interface Logframe {
  fin: LogframeLevel;
  proposito: LogframeLevel;
  components: LogframeComponent[];
}

export type BudgetCategory =
  | 'talento'
  | 'equipos'
  | 'materiales'
  | 'servicios'
  | 'tecnologia';

export interface BudgetItem {
  id: string;
  category: BudgetCategory;
  description: string;
  unit: string;
  quantity: number;
  /** Tiempo de uso en meses. */
  months: number;
  /** Costo por mes por unidad, en la moneda del proyecto. */
  monthlyCost: number;
}

export interface Activity {
  id: string;
  componentId: string;
  code: string;
  name: string;
  description: string;
  responsible: string;
  resultIndicators: string[];
  assumptions: string[];
  startMonth: number;
  durationMonths: number;
  budgetItems: BudgetItem[];
}

export interface ExecutiveSummary {
  problemStatement: string;
  justification: string;
  generalObjective: string;
  expectedResults: string[];
  sustainability: string;
  risks: string[];
}

export interface BudgetSettings {
  contingencyPct: number;
}

export interface Project {
  id: string;
  createdAt: string;
  updatedAt: string;
  stage: ProjectStage;
  brief: ProjectBrief;
  meta: ProjectMeta;
  build: BuildState;
  alternatives: Alternative[];
  selectedAlternativeId: string | null;
  summary: ExecutiveSummary | null;
  stakeholders: Stakeholder[];
  problemTree: ProblemTree | null;
  objectiveTree: ObjectiveTree | null;
  logframe: Logframe | null;
  activities: Activity[];
  budgetSettings: BudgetSettings;
}
