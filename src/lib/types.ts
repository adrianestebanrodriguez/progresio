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

/* ------------------------------- Financiación ------------------------------ */

export type FunderType =
  | 'Cooperación'
  | 'Multilateral'
  | 'Público'
  | 'Filantropía'
  | 'Banca de desarrollo'
  | 'VC impacto'
  | 'Aceleradora';

export type FundingStage = 'funders' | 'theses' | 'reconcile' | 'dofa';
export type FundingMode = 'catalog' | 'web';
export type FundingGeography = 'proyecto' | 'latam' | 'global';

export interface FundingFilters {
  /** Tipos priorizados; una lista vacía incluye todos. */
  types: FunderType[];
  geography: FundingGeography;
  /** Solo fuentes verificadas o catálogo curado. */
  onlyVerified: boolean;
}

export interface FunderSource {
  title: string;
  url: string;
  /** Fecha ISO en que se consultó la fuente; vacía si proviene de un catálogo sin consulta. */
  accessedAt: string;
}

export interface FunderTicket {
  min: number | null;
  max: number | null;
  /** Moneda original del rango; no se convierte. */
  currency: string;
}

export interface FunderCriterion {
  id: string;
  label: string;
  /** Peso relativo; se normaliza en código. */
  weight: number;
  requirement: string;
  evidenceRequired: string;
}

export type FitRating = 0 | 1 | 2 | 3;
export type FitConfidence = 'Alta' | 'Media' | 'Baja';

export interface FitDimension {
  id: string;
  label: string;
  rating: FitRating;
  note: string;
}

export interface FitAssessment {
  /** 0–100, calculado en código a partir de las dimensiones. */
  score: number;
  eligible: boolean;
  blockers: string[];
  confidence: FitConfidence;
  dimensions: FitDimension[];
  rationale: string;
}

export type FunderStatus = 'prioridad' | 'evaluar' | 'descartado';

export interface Funder {
  id: string;
  name: string;
  type: FunderType;
  country: string;
  region: string;
  website: string;
  /** Tesis de inversión o lineamientos de evaluación priorizados. */
  thesis: string;
  thesisBasis: 'declarada' | 'inferida';
  focusAreas: string[];
  instruments: string[];
  ticket: FunderTicket;
  /** Fecha o periodo de la convocatoria; null si no hay fuente o está por confirmar. */
  deadline: string | null;
  eligibility: string[];
  criteria: FunderCriterion[];
  documents: string[];
  sources: FunderSource[];
  /** Tiene al menos una fuente válida registrada. */
  verified: boolean;
  fit: FitAssessment;
  status: FunderStatus;
  /** Elegido por el analista para análisis profundo. */
  selected: boolean;
  discardReason?: string;
}

export type ImprovementSection =
  | 'resumen'
  | 'marco-logico'
  | 'actividades'
  | 'cronograma'
  | 'presupuesto'
  | 'involucrados';

export type GapStatus = 'cumple' | 'parcial' | 'no cumple' | 'sin evidencia';

export interface GapImprovement {
  action: string;
  section: ImprovementSection;
  suggestedText: string;
  impact: 'Alto' | 'Medio' | 'Bajo';
  effort: 'Alto' | 'Medio' | 'Bajo';
}

export interface ReconciliationGap {
  criterionId: string;
  criterionLabel: string;
  requirement: string;
  projectEvidence: string;
  status: GapStatus;
  gap: string;
  improvement: GapImprovement;
}

export interface FunderReconciliation {
  funderId: string;
  alignment: ReconciliationGap[];
  tailoredSummary: string;
  cofinancingNotes: string[];
}

export interface QuickWin {
  action: string;
  section: ImprovementSection;
  impact: 'Alto' | 'Medio' | 'Bajo';
  effort: 'Alto' | 'Medio' | 'Bajo';
  funderIds: string[];
}

export interface Reconciliation {
  /** Hash del expediente sobre el que se calculó la conciliación. */
  basisHash: string;
  lastRunAt: string;
  byFunder: FunderReconciliation[];
  quickWins: QuickWin[];
  missingEvidence: string[];
}

export interface DofaItem {
  id: string;
  statement: string;
  evidence: string;
  priority: 'Alta' | 'Media' | 'Baja';
  action: string;
  /** Referencia breve: sección del expediente o financiador. */
  source: string;
}

export type DofaStrategyType = 'FO' | 'FA' | 'DO' | 'DA';

export interface DofaStrategy {
  type: DofaStrategyType;
  statement: string;
  actions: string[];
}

export type DofaHorizon = '30 días' | '60 días' | '90 días';

export interface DofaPlanItem {
  horizon: DofaHorizon;
  action: string;
  owner: string;
  result: string;
}

export interface Dofa {
  strengths: DofaItem[];
  weaknesses: DofaItem[];
  opportunities: DofaItem[];
  threats: DofaItem[];
  strategies: DofaStrategy[];
  plan: DofaPlanItem[];
  openQuestions: string[];
  /** Hash del expediente sobre el que se calculó la DOFA. */
  basisHash?: string;
  lastRunAt?: string;
}

export interface FundingResearch {
  lastRunAt: string | null;
  mode: FundingMode | null;
  queries: string[];
  sources: FunderSource[];
  warning?: string;
}

export interface FundingState {
  version: 1;
  filters: FundingFilters;
  stages: Record<FundingStage, StageState>;
  research: FundingResearch;
  funders: Funder[];
  reconciliation: Reconciliation | null;
  dofa: Dofa | null;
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
  funding: FundingState;
}
