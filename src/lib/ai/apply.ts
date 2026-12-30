import { computeFit, rankFunders, selectDefaultShortlist } from '../funding/score';
import type { CatalogFunder } from '../funding/catalog';
import { funderDedupeKey } from '../funding/discovery';
import { projectBasisHash } from '../funding/hash';
import { dedupeSources, isValidSourceUrl } from '../funding/sources';
import { isBeforeCutoff } from '../funding/recency';
import type { GroundedSource } from './gemini';
import { uid } from '../id';
import { STAKEHOLDER_TYPES } from '../constants';
import type {
  Activity,
  Alternative,
  BudgetItem,
  BuildStage,
  Dofa,
  ExecutiveSummary,
  FitAssessment,
  FundingMode,
  FundingResearch,
  FundingStage,
  Funder,
  FunderCriterion,
  FunderReconciliation,
  FunderSource,
  FunderType,
  ImprovementSection,
  Indicator,
  Logframe,
  LogframeComponent,
  LogframeLevel,
  ObjectiveTree,
  ProblemTree,
  Project,
  QuickWin,
  Reconciliation,
  Stakeholder,
  TreeNode,
} from '../types';
import type {
  ActivitiesResponse,
  AlternativesResponse,
  BudgetResponse,
  CatalogAssessmentsResponse,
  DofaResponse,
  FitOutput,
  LogframeResponse,
  ReconcileResponse,
  StakeholdersResponse,
  SummaryResponse,
  ThesesResponse,
  TreesResponse,
  WebFundersResponse,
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

/* ---------- Financiación: normalizadores ---------- */

const FUNDER_TYPES: readonly FunderType[] = [
  'Cooperación',
  'Multilateral',
  'Público',
  'Filantropía',
  'Banca de desarrollo',
  'VC impacto',
  'Aceleradora',
];

function uniqueTexts(values: string[], max: number): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of values) {
    const t = typeof raw === 'string' ? raw.trim() : '';
    const key = t.toLowerCase();
    if (!t || seen.has(key)) continue;
    seen.add(key);
    out.push(t);
    if (out.length >= max) break;
  }
  return out;
}

function clampWeight(value: number): number {
  if (!Number.isFinite(value)) return 0.15;
  return Math.min(1, Math.max(0, value));
}

interface RawCriterion {
  label: string;
  requirement: string;
  evidenceRequired: string;
  weight: number;
}

function normalizeCriteria(raw: RawCriterion[], existing?: FunderCriterion[]): FunderCriterion[] {
  const used = new Set<string>();
  return raw.slice(0, 6).map((c, i) => {
    let id = existing?.[i]?.id && !used.has(existing[i].id) ? existing[i].id : `crit-${i + 1}`;
    while (used.has(id)) id = `${id}-${i + 1}`;
    used.add(id);
    return {
      id,
      label: c.label.trim(),
      weight: clampWeight(c.weight),
      requirement: c.requirement.trim(),
      evidenceRequired: c.evidenceRequired.trim(),
    };
  });
}

function validSources(sources: Array<Partial<FunderSource> | null | undefined>): FunderSource[] {
  return dedupeSources(sources);
}

function normalizeFitOutput(fit: FitOutput, sourceCount: number): FitAssessment {
  return computeFit({
    ratings: fit.ratings.map((r) => ({ id: r.id, rating: r.rating, note: r.note })),
    blockers: fit.blockers,
    confidence: fit.confidence,
    rationale: fit.rationale,
    sourceCount,
  });
}

function baseFunder(input: {
  id: string;
  name: string;
  type: FunderType;
  country: string;
  region: string;
  website: string;
  thesis: string;
  thesisBasis: 'declarada' | 'inferida';
  focusAreas: string[];
  instruments: string[];
  ticket: Funder['ticket'];
  deadline: string | null;
  eligibility: string[];
  criteria: FunderCriterion[];
  documents: string[];
  sources: FunderSource[];
  fit: FitAssessment;
}): Funder {
  const sources = validSources(input.sources);
  return {
    ...input,
    type: (FUNDER_TYPES as readonly string[]).includes(input.type) ? input.type : 'Cooperación',
    focusAreas: uniqueTexts(input.focusAreas, 5),
    instruments: uniqueTexts(input.instruments, 4),
    eligibility: uniqueTexts(input.eligibility, 5),
    documents: uniqueTexts(input.documents, 6),
    sources,
    verified: sources.length > 0 && isValidSourceUrl(sources[0].url),
    fit: input.fit,
    status: 'evaluar',
    selected: false,
  };
}

/** Financiadores del catálogo curado evaluados por la IA. */
export function normalizeCatalogFunders(
  res: CatalogAssessmentsResponse,
  candidates: CatalogFunder[],
): Funder[] {
  const byId = new Map(candidates.map((c) => [c.id, c]));
  const seen = new Set<string>();
  const out: Funder[] = [];
  for (const assessment of res.assessments) {
    const id = assessment.catalogId.trim();
    if (seen.has(id)) continue;
    const candidate = byId.get(id);
    if (!candidate) continue;
    seen.add(id);
    const sources = validSources(candidate.sources);
    out.push(
      baseFunder({
        id: candidate.id,
        name: candidate.name,
        type: candidate.type,
        country: candidate.country,
        region: candidate.region,
        website: candidate.website,
        thesis: candidate.thesis,
        thesisBasis: candidate.thesisBasis,
        focusAreas: candidate.focusAreas,
        instruments: candidate.instruments,
        ticket: { ...candidate.ticket },
        deadline: candidate.deadline,
        eligibility: candidate.eligibility,
        criteria: normalizeCriteria(candidate.criteria, candidate.criteria),
        documents: candidate.documents,
        sources,
        fit: normalizeFitOutput(assessment.fit, sources.length),
      }),
    );
  }
  return out;
}

function parseTicketAmount(value: string | number | null | undefined): number | null {
  if (typeof value === 'number') return Number.isFinite(value) && value > 0 ? value : null;
  const raw = String(value ?? '').trim();
  if (!raw) return null;
  const compact = raw.replace(/\s/g, '');
  const match = compact.match(/\d[\d.,]*/);
  if (!match) return null;
  let num = match[0];
  const lastDot = num.lastIndexOf('.');
  const lastComma = num.lastIndexOf(',');
  if (lastDot >= 0 && lastComma >= 0) {
    if (lastComma > lastDot) num = num.replace(/\./g, '').replace(',', '.');
    else num = num.replace(/,/g, '');
  } else if (lastComma >= 0) {
    num = /,\d{3}$/.test(num) ? num.replace(/,/g, '') : num.replace(',', '.');
  } else if (lastDot >= 0) {
    if (/\.\d{3}(?:\.\d{3})*$/.test(num)) num = num.replace(/\./g, '');
  }
  const parsed = Number(num.replace(/[^\d.]/g, ''));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function normalizeTicket(raw: { min: string; max: string; currency: string }): Funder['ticket'] {
  const min = parseTicketAmount(raw.min);
  const max = parseTicketAmount(raw.max);
  const currency = raw.currency.trim().toUpperCase();
  const code = /^[A-Z]{3}$/.test(currency) ? currency : '';
  if (min === null && max === null) return { min: null, max: null, currency: '' };
  return { min, max, currency: code };
}

function normalizeDeadline(raw: string): string | null {
  const t = raw.trim();
  if (!t) return null;
  if (/^(sin dato|no consta|por confirmar|desconocid[oa]|n\/a|none|null|-|—)$/i.test(t)) return null;
  return t.slice(0, 120);
}

/** Financiadores descubiertos en la web; cada ficha exige al menos una fuente real citada. */
export function normalizeWebFunders(
  res: WebFundersResponse,
  sources: Array<FunderSource | GroundedSource>,
  accessedAt: string,
  max = 8,
  minDate?: string,
): Funder[] {
  // Se conserva la posición original de cada fuente para que los índice citados
  // por la IA sigan apuntando a la misma URL aunque alguna entrada sea inválida.
  const pool: Array<FunderSource | null> = sources.map((s) => {
    if (!isValidSourceUrl(s.url)) return null;
    return {
      title: (s.title ?? '').trim() || new URL(s.url).hostname.replace(/^www\./, ''),
      url: s.url.trim(),
      accessedAt: 'accessedAt' in s && s.accessedAt ? s.accessedAt : accessedAt,
    };
  });
  const out: Funder[] = [];
  const seenKeys = new Set<string>();
  for (const raw of res.funders) {
    if (out.length >= max) break;
    const cited: FunderSource[] = [];
    const seenIdx = new Set<number>();
    for (const idx of raw.sourceIndexes) {
      if (!Number.isInteger(idx) || idx < 1 || idx > pool.length) continue;
      if (seenIdx.has(idx)) continue;
      const source = pool[idx - 1];
      if (!source) continue;
      seenIdx.add(idx);
      cited.push(source);
    }
    if (cited.length === 0) continue; // Sin fuente real: se descarta (anti-alucinación).
    // Vigencia: un plazo ya vencido antes del corte de 18 meses no se entrega.
    if (minDate && isBeforeCutoff(raw.deadline, minDate)) continue;
    const website = isValidSourceUrl(raw.website) ? raw.website.trim() : cited[0].url;
    const name = raw.name.trim();
    if (!name) continue;
    const key = funderDedupeKey(name, website);
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    const sources = validSources([...cited, { title: name, url: website, accessedAt }]);
    const criteria = normalizeCriteria(raw.criteria);
    const fit = normalizeFitOutput(raw.fit, sources.length);
    out.push(
      baseFunder({
        id: uid('fun'),
        name,
        type: raw.type,
        country: raw.country.trim(),
        region: raw.region.trim(),
        website,
        thesis: raw.thesis.trim(),
        thesisBasis: raw.thesisBasis,
        focusAreas: raw.focusAreas,
        instruments: raw.instruments,
        ticket: normalizeTicket(raw.ticket),
        deadline: normalizeDeadline(raw.deadline),
        eligibility: raw.eligibility,
        criteria,
        documents: raw.documents,
        sources,
        fit,
      }),
    );
  }
  return out;
}

/** Combina listas de financiadores deduplicando por nombre/dominio; ante duplicado conserva el de mayor encaje. */
export function mergeFunders(...lists: Funder[][]): Funder[] {
  const byKey = new Map<string, Funder>();
  for (const list of lists) {
    for (const f of list) {
      const key = funderDedupeKey(f.name, f.website);
      const prev = byKey.get(key);
      if (!prev) {
        byKey.set(key, f);
        continue;
      }
      const better = f.fit.score > prev.fit.score || (f.fit.score === prev.fit.score && f.fit.eligible && !prev.fit.eligible);
      if (better) byKey.set(key, { ...f, id: prev.id, selected: prev.selected });
    }
  }
  return Array.from(byKey.values());
}

/** Aplica el análisis profundo de tesis a los financiadores existentes. */
export function normalizeTheses(res: ThesesResponse, existing: Funder[]): Funder[] {
  const byId = new Map(existing.map((f) => [f.id, f]));
  const out: Funder[] = [];
  const seen = new Set<string>();
  for (const t of res.theses) {
    const id = t.funderId.trim();
    if (seen.has(id)) continue;
    const prev = byId.get(id);
    if (!prev) continue;
    seen.add(id);
    const fit = normalizeFitOutput(t.fit, prev.sources.length);
    out.push({
      ...prev,
      thesis: t.thesis.trim(),
      thesisBasis: t.thesisBasis,
      focusAreas: uniqueTexts(t.focusAreas, 5),
      instruments: uniqueTexts(t.instruments, 4),
      criteria: normalizeCriteria(t.criteria, prev.criteria),
      documents: uniqueTexts(t.documents, 6),
      fit,
    });
  }
  return out;
}

export interface ReconciliationData {
  byFunder: FunderReconciliation[];
  quickWins: QuickWin[];
  missingEvidence: string[];
}

/** Normaliza la conciliación validando referencias a financiadores y criterios existentes. */
export function normalizeReconciliation(res: ReconcileResponse, funders: Funder[]): ReconciliationData {
  const funderById = new Map(funders.map((f) => [f.id, f]));
  const byFunder: FunderReconciliation[] = [];
  const seenFunders = new Set<string>();
  const validSections = new Set<string>([
    'resumen',
    'marco-logico',
    'actividades',
    'cronograma',
    'presupuesto',
    'involucrados',
  ]);

  for (const rawFunder of res.funders) {
    const funderId = rawFunder.funderId.trim();
    if (seenFunders.has(funderId)) continue;
    const funder = funderById.get(funderId);
    if (!funder) continue;
    const criterionIds = new Set(funder.criteria.map((c) => c.id));
    const alignment = rawFunder.alignment
      .filter((g) => criterionIds.size === 0 || criterionIds.has(g.criterionId.trim()))
      .map((g) => ({
        criterionId: g.criterionId.trim(),
        criterionLabel: g.criterionLabel.trim(),
        requirement: g.requirement.trim(),
        projectEvidence: g.projectEvidence.trim(),
        status: g.status,
        gap: g.gap.trim(),
        improvement: {
          action: g.improvement.action.trim(),
          section: (validSections.has(g.improvement.section) ? g.improvement.section : 'resumen') as ImprovementSection,
          suggestedText: g.improvement.suggestedText.trim(),
          impact: g.improvement.impact,
          effort: g.improvement.effort,
        },
      }));
    if (alignment.length === 0) continue;
    seenFunders.add(funderId);
    byFunder.push({
      funderId,
      alignment,
      tailoredSummary: rawFunder.tailoredSummary.trim(),
      cofinancingNotes: uniqueTexts(rawFunder.cofinancingNotes, 4),
    });
  }

  const quickWins: QuickWin[] = [];
  for (const w of res.quickWins) {
    const funderIds = Array.from(new Set(w.funderIds.filter((id) => funderById.has(id))));
    if (funderIds.length === 0) continue;
    quickWins.push({
      action: w.action.trim(),
      section: (validSections.has(w.section) ? w.section : 'resumen') as ImprovementSection,
      impact: w.impact,
      effort: w.effort,
      funderIds,
    });
    if (quickWins.length >= 8) break;
  }

  return {
    byFunder,
    quickWins,
    missingEvidence: uniqueTexts(res.missingEvidence, 10),
  };
}

/** Normaliza la DOFA asignando identificadores estables por cuadrante. */
export function normalizeDofa(res: DofaResponse): Dofa {
  const mapItems = (items: DofaResponse['strengths'], prefix: string): Dofa['strengths'] =>
    items.map((item, i) => ({
      id: `${prefix}-${i + 1}`,
      statement: item.statement.trim(),
      evidence: item.evidence.trim(),
      priority: item.priority === 'Alto' ? ('Alta' as const) : item.priority === 'Bajo' ? ('Baja' as const) : ('Media' as const),
      action: item.action.trim(),
      source: item.source.trim(),
    }));
  return {
    strengths: mapItems(res.strengths, 'f'),
    weaknesses: mapItems(res.weaknesses, 'd'),
    opportunities: mapItems(res.opportunities, 'o'),
    threats: mapItems(res.threats, 'a'),
    strategies: res.strategies.map((s) => ({
      type: s.type,
      statement: s.statement.trim(),
      actions: uniqueTexts(s.actions, 4),
    })),
    plan: res.plan.map((p) => ({
      horizon: p.horizon,
      action: p.action.trim(),
      owner: p.owner.trim(),
      result: p.result.trim(),
    })),
    openQuestions: uniqueTexts(res.openQuestions, 6),
  };
}

/* ---------- Resultados de cada etapa (lo que devuelve la API) ---------- */

export interface FundingResearchResult {
  lastRunAt: string;
  mode: FundingMode;
  queries: string[];
  sources: FunderSource[];
  warning?: string;
}

export interface FundingStageResults {
  funders: { funders: Funder[]; research: FundingResearch };
  theses: { funders: Funder[] };
  reconcile: { reconciliation: ReconciliationData };
  dofa: { dofa: Dofa };
}

export interface StageResults extends FundingStageResults {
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

/** Aplica el resultado de una etapa de financiación al borrador del proyecto. */
export function applyFundingStage<S extends FundingStage>(
  draft: Project,
  stage: S,
  data: FundingStageResults[S],
): void {
  switch (stage) {
    case 'funders': {
      const d = data as FundingStageResults['funders'];
      draft.funding.funders = selectDefaultShortlist(rankFunders(d.funders));
      draft.funding.research = d.research;
      // Un radar nuevo invalida la conciliación y la DOFA anteriores.
      draft.funding.reconciliation = null;
      draft.funding.dofa = null;
      draft.funding.stages.reconcile = { status: 'idle' };
      draft.funding.stages.dofa = { status: 'idle' };
      break;
    }
    case 'theses': {
      const updates = (data as FundingStageResults['theses']).funders;
      const byId = new Map(updates.map((u) => [u.id, u]));
      draft.funding.funders = rankFunders(
        draft.funding.funders.map((f) => {
          const u = byId.get(f.id);
          if (!u) return f;
          return { ...u, selected: f.selected };
        }),
      );
      // Los criterios actualizados invalidan la conciliación y la DOFA previas.
      draft.funding.reconciliation = null;
      draft.funding.dofa = null;
      draft.funding.stages.reconcile = { status: 'idle' };
      draft.funding.stages.dofa = { status: 'idle' };
      break;
    }
    case 'reconcile': {
      const rec = (data as FundingStageResults['reconcile']).reconciliation;
      const next: Reconciliation = {
        ...rec,
        basisHash: projectBasisHash(draft),
        lastRunAt: new Date().toISOString(),
      };
      draft.funding.reconciliation = next;
      break;
    }
    case 'dofa': {
      const dofa = (data as FundingStageResults['dofa']).dofa;
      draft.funding.dofa = {
        ...dofa,
        basisHash: projectBasisHash(draft),
        lastRunAt: new Date().toISOString(),
      };
      break;
    }
  }
}
