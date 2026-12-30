import { describe, expect, it } from 'vitest';
import { produce } from 'immer';
import {
  applyFundingStage,
  mergeFunders,
  normalizeCatalogFunders,
  normalizeDofa,
  normalizeReconciliation,
  normalizeTheses,
  normalizeWebFunders,
} from '../ai/apply';
import type {
  CatalogAssessmentsResponse,
  DofaResponse,
  ReconcileResponse,
  ThesesResponse,
  WebFundersResponse,
} from '../ai/schemas';
import { reconcileResponseSchema, thesesResponseSchema } from '../ai/schemas';
import { DEFAULT_FUNDING_FILTERS } from '../constants';
import { demoProject } from '../demo';
import { buildFundingMarkdown } from '../export/fundingMarkdown';
import { parseProjectBackup } from '../export/json';
import { FUNDER_CATALOG, type CatalogFunder } from '../funding/catalog';
import { isDofaOlderThanReconciliation, isDofaStale } from '../funding/dofa';
import { funderDedupeKey, selectCatalogCandidates } from '../funding/discovery';
import { isReconciliationStale, projectBasisHash } from '../funding/hash';
import { buildFunderProfile, buildSearchQueries } from '../funding/profile';
import {
  computeFit,
  computeFitScore,
  FIT_DIMENSIONS,
  rankFunders,
  selectDefaultShortlist,
  shortlistFunders,
} from '../funding/score';
import { normalizeFunding, normalizeProject } from '../project';
import type {
  Dofa,
  FitAssessment,
  FundingFilters,
  FundingResearch,
  Funder,
  FunderCriterion,
} from '../types';

/* -------------------------------- Fixtures -------------------------------- */

const CRITERIA: FunderCriterion[] = [
  {
    id: 'crit-1',
    label: 'Alineación temática',
    weight: 0.6,
    requirement: 'Trabajo en seguridad alimentaria rural.',
    evidenceRequired: 'Marco lógico con indicadores nutricionales.',
  },
  {
    id: 'crit-2',
    label: 'Capacidad de ejecución',
    weight: 0.4,
    requirement: 'Experiencia mínima de dos años.',
    evidenceRequired: 'Informes de proyectos anteriores.',
  },
];

function fitOf(rating: 0 | 1 | 2 | 3, blockers: string[] = []): FitAssessment {
  return computeFit({
    ratings: FIT_DIMENSIONS.map((d) => ({ id: d.id, rating, note: `Nota ${d.id}` })),
    blockers,
    confidence: 'Alta',
    rationale: 'Evaluación de prueba.',
    sourceCount: 1,
  });
}

function makeFunder(overrides: Partial<Funder> & Pick<Funder, 'id' | 'name'>): Funder {
  const base: Funder = {
    id: overrides.id,
    name: overrides.name,
    type: 'Cooperación',
    country: 'Colombia',
    region: 'Latinoamérica',
    website: `https://${overrides.id}.example.org`,
    thesis: 'Financia seguridad alimentaria y primera infancia en zonas rurales.',
    thesisBasis: 'declarada',
    focusAreas: ['seguridad alimentaria y nutrición'],
    instruments: ['subvención'],
    ticket: { min: 10000, max: 50000, currency: 'USD' },
    deadline: null,
    eligibility: ['Organización legalmente constituida en Colombia'],
    criteria: CRITERIA,
    documents: ['RUT', 'Certificado de existencia'],
    sources: [
      {
        title: `Fuente ${overrides.id}`,
        url: `https://${overrides.id}.example.org/convocatoria`,
        accessedAt: '2026-01-15',
      },
    ],
    verified: true,
    fit: fitOf(3),
    status: 'evaluar',
    selected: false,
  };
  return { ...base, ...overrides };
}

function fundingProject(): typeof demoProject {
  const project = structuredClone(demoProject);
  const f1 = makeFunder({ id: 'f-1', name: 'Fondo Alto', selected: true });
  const f2 = makeFunder({ id: 'f-2', name: 'Fondo Medio', fit: fitOf(2) });
  const research: FundingResearch = {
    lastRunAt: '2026-01-15T10:00:00.000Z',
    mode: 'catalog',
    queries: [],
    sources: [],
  };
  project.funding = {
    version: 1,
    filters: { ...DEFAULT_FUNDING_FILTERS, types: [] },
    stages: {
      funders: { status: 'done' },
      theses: { status: 'done' },
      reconcile: { status: 'done' },
      dofa: { status: 'done' },
    },
    research,
    funders: [f1, f2],
    reconciliation: {
      basisHash: projectBasisHash(project),
      lastRunAt: '2026-01-15T11:00:00.000Z',
      byFunder: [
        {
          funderId: 'f-1',
          tailoredSummary: 'Buen encaje general.',
          cofinancingNotes: ['Aporta contrapartida en especie.'],
          alignment: [
            {
              criterionId: 'crit-1',
              criterionLabel: 'Alineación temática',
              requirement: 'Trabajo en seguridad alimentaria rural.',
              projectEvidence: 'Componente 1 de huertas comunitarias.',
              status: 'cumple',
              gap: '',
              improvement: {
                action: 'Agregar indicador de anemia en el resumen.',
                section: 'resumen',
                suggestedText: 'Indicador: prevalencia de anemia en menores de 5 años.',
                impact: 'Alto',
                effort: 'Bajo',
              },
            },
          ],
        },
      ],
      quickWins: [
        {
          action: 'Reforzar indicadores de anemia en el resumen.',
          section: 'resumen',
          impact: 'Alto',
          effort: 'Bajo',
          funderIds: ['f-1'],
        },
      ],
      missingEvidence: ['Cartas de compromiso de la ESE.'],
    },
    dofa: {
      strengths: [
        {
          id: 'f-1',
          statement: 'Marco lógico con indicadores medibles.',
          evidence: 'Indicadores de propósito con línea base.',
          priority: 'Alta',
          action: 'Mantener el sistema de monitoreo.',
          source: 'Marco lógico',
        },
      ],
      weaknesses: [
        {
          id: 'd-1',
          statement: 'Evidencia de sostenibilidad incompleta.',
          evidence: 'No hay cartas de la ESE.',
          priority: 'Media',
          action: 'Gestionar cartas de compromiso.',
          source: 'Resumen',
        },
      ],
      opportunities: [
        {
          id: 'o-1',
          statement: 'Fondo Alto prioriza primera infancia.',
          evidence: 'Tesis declarada del fondo.',
          priority: 'Alta',
          action: 'Preparar propuesta.',
          source: 'Fondo Alto',
        },
      ],
      threats: [
        {
          id: 'a-1',
          statement: 'Cierre de convocatorias sin aviso.',
          evidence: 'Plazos por confirmar.',
          priority: 'Baja',
          action: 'Monitorear fuentes.',
          source: 'Fondo Medio',
        },
      ],
      strategies: [
        { type: 'FO', statement: 'Usar el monitoreo para postular a Fondo Alto.', actions: ['Preparar anexo técnico.'] },
      ],
      plan: [
        { horizon: '30 días', action: 'Cartas de compromiso', owner: 'Dirección', result: 'Dos cartas firmadas.' },
      ],
      openQuestions: ['¿Hay contrapartida en efectivo?'],
      basisHash: projectBasisHash(project),
      lastRunAt: '2026-01-15T12:00:00.000Z',
    },
  };
  return project;
}

function fitOutput(rating: 0 | 1 | 2 | 3 = 3, blockers: string[] = []) {
  return {
    ratings: FIT_DIMENSIONS.map((d) => ({ id: d.id, rating, note: `Nota ${d.id}` })),
    blockers,
    confidence: 'Alta' as const,
    rationale: 'Evaluación generada.',
  };
}

function webFunder(overrides: Record<string, unknown> = {}) {
  return {
    name: 'Fondo Web',
    type: 'Cooperación' as const,
    country: 'Colombia',
    region: 'Latinoamérica',
    website: 'https://fundoweb.org',
    thesis: 'Apoya proyectos de seguridad alimentaria.',
    thesisBasis: 'declarada' as const,
    focusAreas: ['seguridad alimentaria'],
    instruments: ['subvención'],
    ticket: { min: '10.000', max: '50.000', currency: 'usd' },
    deadline: 'Por confirmar',
    eligibility: ['Organizaciones legalmente constituidas'],
    documents: ['RUT'],
    sourceIndexes: [1],
    criteria: [
      { label: 'Alineación', requirement: 'Trabajo rural.', evidenceRequired: 'Marco lógico.', weight: 0.5 },
      { label: 'Capacidad', requirement: 'Experiencia.', evidenceRequired: 'Informes.', weight: 0.5 },
    ],
    fit: fitOutput(3),
    ...overrides,
  };
}

/* --------------------------------- Scoring -------------------------------- */

describe('scoring de financiadores', () => {
  it('calcula el encaje 0–100 con pesos y redondeo deterministas', () => {
    const allMax = FIT_DIMENSIONS.map((d) => ({ id: d.id, rating: 3 }));
    const allMid = FIT_DIMENSIONS.map((d) => ({ id: d.id, rating: 2 }));
    const allLow = FIT_DIMENSIONS.map((d) => ({ id: d.id, rating: 0 }));
    expect(computeFitScore(allMax)).toBe(100);
    // Cada dimensión en 2/3: (2/3)*100 = 66.67 -> 67.
    expect(computeFitScore(allMid)).toBe(67);
    expect(computeFitScore(allLow)).toBe(0);
    expect(computeFitScore([])).toBe(0);
    // Dimensiones desconocidas o duplicadas no inflan el puntaje.
    expect(computeFitScore([...(allMax as Array<{ id: string; rating: number }>), { id: 'desconocida', rating: 3 }])).toBe(100);
  });

  it('ignora calificaciones fuera de rango y normaliza a 0–3', () => {
    const fit = computeFit({
      ratings: [
        { id: 'thesis', rating: 99, note: 'alta' },
        { id: 'thesis', rating: 0, note: 'duplicada' },
        { id: 'eligibility', rating: -4, note: 'negativa' },
        { id: 'inventada', rating: 3, note: 'no existe' },
      ],
      blockers: [],
      confidence: 'Alta',
      rationale: '  justificación  ',
      sourceCount: 2,
    });
    expect(fit.dimensions).toHaveLength(FIT_DIMENSIONS.length);
    expect(fit.dimensions.find((d) => d.id === 'thesis')?.rating).toBe(3);
    expect(fit.dimensions.find((d) => d.id === 'eligibility')?.rating).toBe(0);
    expect(fit.rationale).toBe('justificación');
    expect(fit.score).toBe(15);
    expect(fit.eligible).toBe(true);
  });

  it('un requisito duro incumplido vuelve no elegible independientemente del puntaje', () => {
    const fit = computeFit({
      ratings: FIT_DIMENSIONS.map((d) => ({ id: d.id, rating: 3 })),
      blockers: ['Solo financia organizaciones con 5 años de operación.'],
      confidence: 'Alta',
      rationale: 'Buen encaje temático.',
      sourceCount: 1,
    });
    expect(fit.score).toBe(100);
    expect(fit.eligible).toBe(false);
    expect(fit.blockers).toHaveLength(1);
  });

  it('limita la confianza a Baja si no hay fuentes', () => {
    const fit = computeFit({
      ratings: [{ id: 'thesis', rating: 3 }],
      confidence: 'Alta',
      sourceCount: 0,
    });
    expect(fit.confidence).toBe('Baja');
  });

  it('ordena por elegibilidad, verificación, encaje y confianza; cupo de prioridad', () => {
    const high = makeFunder({ id: 'high', name: 'Alto', fit: fitOf(3) });
    const mid = makeFunder({ id: 'mid', name: 'Medio', fit: fitOf(2) });
    const unverified = makeFunder({
      id: 'unv',
      name: 'Sin verificar',
      verified: false,
      fit: fitOf(3),
    });
    const ineligible = makeFunder({
      id: 'inelig',
      name: 'No elegible',
      fit: fitOf(3, ['No opera en el país.']),
    });
    const ranked = rankFunders([ineligible, mid, unverified, high], 1);
    expect(ranked.map((f) => f.id)).toEqual(['high', 'mid', 'unv', 'inelig']);
    expect(ranked[0].status).toBe('prioridad');
    expect(ranked[1].status).toBe('evaluar');
    expect(ranked[1].discardReason).toBeUndefined();
    expect(ranked[2].status).toBe('evaluar');
    expect(ranked[2].discardReason).toBe('Sin fuente verificable.');
    expect(ranked[3].status).toBe('descartado');
    expect(ranked[3].discardReason).toContain('No opera en el país.');
    // Solo un cupo de prioridad.
    expect(ranked.filter((f) => f.status === 'prioridad')).toHaveLength(1);
  });

  it('descarta por encaje bajo y nunca prioriza fondos no verificados', () => {
    const low = makeFunder({ id: 'low', name: 'Bajo', fit: fitOf(0) });
    const unverified = makeFunder({ id: 'unv', name: 'Sin verificar', verified: false });
    const ranked = rankFunders([low, unverified]);
    expect(ranked.find((f) => f.id === 'low')?.status).toBe('descartado');
    expect(ranked.find((f) => f.id === 'low')?.discardReason).toContain('Encaje bajo');
    expect(ranked.find((f) => f.id === 'unv')?.status).toBe('evaluar');
  });

  it('selecciona shortlist por defecto solo entre elegibles y respeta selección manual', () => {
    const a = makeFunder({ id: 'a', name: 'A', fit: fitOf(3) });
    const b = makeFunder({ id: 'b', name: 'B', fit: fitOf(2) });
    const c = makeFunder({ id: 'c', name: 'C', fit: fitOf(3, ['No elegible']) });
    const d = makeFunder({ id: 'd', name: 'D', fit: fitOf(1) });
    const defaults = selectDefaultShortlist([c, d, b, a], 2);
    expect(defaults.filter((f) => f.selected).map((f) => f.id).sort()).toEqual(['a', 'b']);

    const manual = shortlistFunders(
      [
        { ...a, selected: false, status: 'evaluar' },
        { ...b, selected: true, status: 'evaluar' },
        { ...c, selected: true, status: 'descartado' },
        { ...d, selected: false },
      ],
      5,
    );
    expect(manual.map((f) => f.id).sort()).toEqual(['b', 'c']);
    // Sin selección manual usa elegibles mejor puntuados.
    const fallback = shortlistFunders([
      { ...a, selected: false, fit: fitOf(2) },
      { ...b, selected: false, fit: fitOf(3) },
      { ...c, selected: false, fit: fitOf(3, ['bloqueo']) },
    ]);
    expect(fallback[0].id).toBe('b');
    expect(fallback.map((f) => f.id)).not.toContain('c');
  });
});

/* ------------------------------ Perfil y filtros --------------------------- */

describe('perfil saneado y consultas de búsqueda', () => {
  it('construye el perfil sin incluir textos del brief', () => {
    const profile = buildFunderProfile(demoProject);
    expect(profile.country).toBe('Colombia');
    expect(profile.sector).toBe('Salud y seguridad alimentaria');
    expect(profile.focusAreas.length).toBeGreaterThan(0);
    expect(profile.focusAreas.length).toBeLessThanOrEqual(6);
    expect(profile.budgetTotal).toBeGreaterThan(0);
    expect(profile.durationMonths).toBeGreaterThan(0);
    const serialized = JSON.stringify(profile);
    expect(serialized).not.toContain('jornadas de desparasitación');
    expect(serialized).not.toContain('ingresos inestables');
    expect(serialized).not.toContain('currentSolutions');
  });

  it('las consultas de búsqueda salen solo del perfil y respetan filtros', () => {
    const profile = buildFunderProfile(demoProject);
    const filters: FundingFilters = { types: ['VC impacto'], geography: 'proyecto', onlyVerified: false };
    const queries = buildSearchQueries(profile, filters);
    expect(queries.length).toBeGreaterThan(0);
    expect(queries.length).toBeLessThanOrEqual(10);
    const joined = queries.join(' ');
    expect(joined).toContain('impact VC');
    expect(joined).not.toContain('desparasitación');
    expect(joined).not.toContain('ingresos inestables');
    expect(joined).not.toContain('paquetes alimentarios');
    // Con geografía ampliada agrega consultas globales.
    const globalQueries = buildSearchQueries(profile, { ...filters, geography: 'global' });
    expect(globalQueries.length).toBeGreaterThan(queries.length);
    expect(globalQueries.join(' ')).toContain('global fund');
  });

  it('selecciona candidatos del catálogo según tipo, cobertura y afinidad', () => {
    const profile = buildFunderProfile(demoProject);
    const byType = selectCatalogCandidates(
      FUNDER_CATALOG,
      profile,
      { ...DEFAULT_FUNDING_FILTERS, types: ['Filantropía'], geography: 'global' },
      20,
    );
    expect(byType.length).toBeGreaterThan(0);
    expect(byType.every((f) => f.type === 'Filantropía')).toBe(true);

    const local = selectCatalogCandidates(
      FUNDER_CATALOG,
      profile,
      { ...DEFAULT_FUNDING_FILTERS, geography: 'proyecto' },
      FUNDER_CATALOG.length,
    );
    expect(local.length).toBeGreaterThan(0);
    expect(
      local.every(
        (f) =>
          f.country === profile.country ||
          f.region === profile.country ||
          f.region === 'Latinoamérica' ||
          f.region === 'Global',
      ),
    ).toBe(true);
    // Incluye cooperación bilateral acreditada en Colombia aunque su país de origen sea otro.
    expect(local.some((f) => f.country !== 'Colombia' && f.region === 'Colombia')).toBe(true);
    // Cobertura global excluye cualquier restricción y respeta el filtro de tipo.
    const globalFiltered = selectCatalogCandidates(FUNDER_CATALOG, profile, {
      ...DEFAULT_FUNDING_FILTERS,
      types: ['Aceleradora'],
      geography: 'global',
    }, 50);
    expect(globalFiltered.length).toBe(FUNDER_CATALOG.filter((f) => f.type === 'Aceleradora').length);

    const capped = selectCatalogCandidates(FUNDER_CATALOG, profile, DEFAULT_FUNDING_FILTERS, 3);
    expect(capped).toHaveLength(3);

    expect(funderDedupeKey('Fondo Ñandú, A.C.', 'https://x.org')).toBe(funderDedupeKey('fondo nandu a c', 'https://y.org'));
  });
});

/* ------------------------------- Normalizadores ---------------------------- */

describe('normalizeCatalogFunders', () => {
  it('evalúa solo candidatos conocidos, sin duplicados, con encaje calculado en código', () => {
    const candidates: CatalogFunder[] = FUNDER_CATALOG.slice(0, 2);
    const res: CatalogAssessmentsResponse = {
      assessments: [
        { catalogId: candidates[0].id, fit: fitOutput(3) },
        { catalogId: 'inexistente', fit: fitOutput(3) },
        { catalogId: candidates[0].id, fit: fitOutput(0) },
        { catalogId: candidates[1].id, fit: fitOutput(2, ['Solo para mayores de 18.']) },
      ],
    };
    const out = normalizeCatalogFunders(res, candidates);
    expect(out).toHaveLength(2);
    const first = out.find((f) => f.id === candidates[0].id)!;
    const second = out.find((f) => f.id === candidates[1].id)!;
    expect(first.fit.score).toBe(100);
    expect(first.fit.eligible).toBe(true);
    expect(first.sources.length).toBeGreaterThan(0);
    expect(first.verified).toBe(true);
    expect(first.status).toBe('evaluar');
    expect(first.selected).toBe(false);
    expect(second.fit.score).toBe(67);
    expect(second.fit.eligible).toBe(false);
    expect(second.fit.blockers).toEqual(['Solo para mayores de 18.']);
  });
});

describe('normalizeWebFunders', () => {
  const sources = [
    { title: 'Convocatoria oficial', url: 'https://fundoweb.org/convocatoria' },
    { title: 'URL inválida', url: 'javascript:alert(1)' },
    { title: 'Otra fuente', url: 'https://otra.org/nota' },
  ];

  it('descarta fichas sin una fuente real citada (anti-alucinación)', () => {
    const res: WebFundersResponse = {
      funders: [
        webFunder({ name: 'Fondo Válido', sourceIndexes: [1] }),
        webFunder({ name: 'Fondo Índice Inválido', sourceIndexes: [99] }),
        webFunder({ name: 'Fondo Sin Índice', sourceIndexes: [] as unknown as [number] }),
        webFunder({ name: 'Fondo Tercera Fuente', sourceIndexes: [3] }),
      ],
    };
    const out = normalizeWebFunders(res, sources, '2026-02-01T00:00:00.000Z');
    expect(out.map((f) => f.name)).toEqual(['Fondo Válido', 'Fondo Tercera Fuente']);
    expect(out[0].sources[0].url).toBe('https://fundoweb.org/convocatoria');
    expect(out[0].sources[0].accessedAt).toBe('2026-02-01T00:00:00.000Z');
    expect(out[0].verified).toBe(true);
    // El índice 3 sigue apuntando a la tercera fuente original aunque la segunda sea inválida.
    expect(out[1].sources[0].url).toBe('https://otra.org/nota');
  });

  it('descarta fichas con deadline anterior al corte de vigencia (18 meses)', () => {
    const res: WebFundersResponse = {
      funders: [
        webFunder({ name: 'Fondo Viejo', sourceIndexes: [1], deadline: '2020-01-15' }),
        webFunder({ name: 'Fondo Reciente', sourceIndexes: [1], deadline: '2027-01-15' }),
        webFunder({ name: 'Fondo Sin Plazo', sourceIndexes: [1], deadline: 'sin dato' }),
        webFunder({ name: 'Fondo Plazo Largo', sourceIndexes: [1], deadline: '15 de enero de 2020' }),
      ],
    };
    const out = normalizeWebFunders(res, sources, '2026-02-01T00:00:00.000Z', 8, '2025-06-30');
    expect(out.map((f) => f.name)).toEqual(['Fondo Reciente', 'Fondo Sin Plazo']);
  });

  it('usa el índice de la fuente como accessedAt si viene y mapea ticket/moneda/plazo', () => {
    const res: WebFundersResponse = {
      funders: [
        webFunder({
          name: '   ',
          sourceIndexes: [1],
        }),
        webFunder({
          name: 'Fondo Dos',
          website: 'not-a-url',
          sourceIndexes: [2],
          ticket: { min: 'US$ 10.000', max: '', currency: 'usd' },
          deadline: '2027-03-15',
        }),
        webFunder({
          name: 'Fondo Tres',
          sourceIndexes: [2],
          deadline: 'sin dato',
          ticket: { min: '', max: '', currency: '' },
        }),
      ],
    };
    const withAccessed = [
      { title: 'A', url: 'https://a.org', accessedAt: '2025-12-01T00:00:00.000Z' },
      { title: 'Solo título', url: 'https://b.org' },
    ];
    const out = normalizeWebFunders(res, withAccessed, '2026-02-01T00:00:00.000Z', 5);
    expect(out.map((f) => f.name)).toEqual(['Fondo Dos', 'Fondo Tres']);
    const dos = out[0];
    expect(dos.website).toBe('https://b.org');
    expect(dos.ticket).toEqual({ min: 10000, max: null, currency: 'USD' });
    expect(dos.deadline).toBe('2027-03-15');
    expect(dos.sources[0].accessedAt).toBe('2026-02-01T00:00:00.000Z');
    expect(dos.sources.some((s) => s.url === 'https://b.org')).toBe(true);
    const tres = out[1];
    expect(tres.ticket).toEqual({ min: null, max: null, currency: '' });
    expect(tres.deadline).toBeNull();
    expect(tres.verified).toBe(true);
  });

  it('respeta el máximo y deduplica por nombre', () => {
    const res: WebFundersResponse = {
      funders: [
        webFunder({ name: 'Fondo Ñandú', sourceIndexes: [1] }),
        webFunder({ name: 'fondo nandu', sourceIndexes: [1] }),
        webFunder({ name: 'Fondo Dos', sourceIndexes: [1] }),
      ],
    };
    const out = normalizeWebFunders(res, sources, '2026-02-01T00:00:00.000Z', 8);
    expect(out.map((f) => f.name)).toEqual(['Fondo Ñandú', 'Fondo Dos']);
    const capped = normalizeWebFunders(res, sources, '2026-02-01T00:00:00.000Z', 1);
    expect(capped).toHaveLength(1);
  });
});

describe('mergeFunders', () => {
  it('deduplica y conserva el de mayor encaje con el id y selección previos', () => {
    const prev = makeFunder({ id: 'fun-prev', name: 'Fondo Ñandú', selected: true, fit: fitOf(2) });
    const better = makeFunder({ id: 'fun-new', name: 'fondo nandu', fit: fitOf(3) });
    const worse = makeFunder({ id: 'fun-worse', name: 'FONDO NANDU', fit: fitOf(1) });
    const merged = mergeFunders([prev], [better], [worse]);
    expect(merged).toHaveLength(1);
    expect(merged[0].id).toBe('fun-prev');
    expect(merged[0].selected).toBe(true);
    expect(merged[0].fit.score).toBe(100);
  });
});

describe('normalizeTheses', () => {
  it('actualiza solo financiadores existentes y conserva ids de criterios', () => {
    const existing = [makeFunder({ id: 'f-1', name: 'Fondo Uno' }), makeFunder({ id: 'f-2', name: 'Fondo Dos' })];
    const res: ThesesResponse = {
      theses: [
        {
          funderId: 'f-1',
          thesis: 'Nueva tesis profunda.',
          thesisBasis: 'inferida',
          focusAreas: ['salud', 'salud', 'nutrición'],
          instruments: ['subvención', 'asistencia técnica'],
          criteria: [
            { label: 'Criterio A', requirement: 'Req A', evidenceRequired: 'Ev A', weight: 0.7 },
            { label: 'Criterio B', requirement: 'Req B', evidenceRequired: 'Ev B', weight: 0.3 },
          ],
          documents: ['Documento 1', 'Documento 1', 'Documento 2'],
          fit: fitOutput(2),
        },
        { ...{ funderId: 'no-existe' }, thesis: 'x', thesisBasis: 'declarada', focusAreas: ['salud'], instruments: ['subvención'], criteria: [{ label: 'A', requirement: 'r', evidenceRequired: 'e', weight: 0.5 }, { label: 'B', requirement: 'r', evidenceRequired: 'e', weight: 0.5 }], documents: ['d'], fit: fitOutput(3) },
      ],
    };
    const out = normalizeTheses(res, existing);
    expect(out).toHaveLength(1);
    const f = out[0];
    expect(f.id).toBe('f-1');
    expect(f.thesis).toBe('Nueva tesis profunda.');
    expect(f.thesisBasis).toBe('inferida');
    expect(f.focusAreas).toEqual(['salud', 'nutrición']);
    expect(f.documents).toEqual(['Documento 1', 'Documento 2']);
    expect(f.criteria.map((c) => c.id)).toEqual(['crit-1', 'crit-2']);
    expect(f.criteria[0].label).toBe('Criterio A');
    expect(f.fit.score).toBe(67);
  });
});

describe('normalizeReconciliation', () => {
  const f1 = makeFunder({ id: 'f-1', name: 'Fondo Uno' });
  const f2 = makeFunder({ id: 'f-2', name: 'Fondo Dos', criteria: [] });

  function rawReconcile(): ReconcileResponse {
    const gap = {
      criterionId: 'crit-1',
      criterionLabel: 'Alineación temática',
      requirement: 'Req',
      projectEvidence: 'Evidencia',
      status: 'parcial' as const,
      gap: 'Falta indicador.',
      improvement: {
        action: 'Agregar indicador.',
        section: 'marco-logico' as const,
        suggestedText: 'Texto sugerido.',
        impact: 'Alto' as const,
        effort: 'Medio' as const,
      },
    };
    return {
      funders: [
        {
          funderId: 'f-1',
          alignment: [
            gap,
            { ...gap, criterionId: 'inventado' },
            { ...gap, criterionId: 'crit-1', improvement: { ...gap.improvement, section: 'seccion-invalida' as unknown as 'resumen' } },
          ],
          tailoredSummary: 'Resumen ajustado.',
          cofinancingNotes: ['Nota 1', 'Nota 1', 'Nota 2'],
        },
        { ...{ funderId: 'f-2' }, alignment: [{ ...gap, criterionId: 'cualquiera' }], tailoredSummary: 'x', cofinancingNotes: [] },
        { funderId: 'f-inexistente', alignment: [gap], tailoredSummary: 'x', cofinancingNotes: [] },
        { funderId: 'f-1', alignment: [gap], tailoredSummary: 'duplicado', cofinancingNotes: [] },
      ],
      quickWins: [
        { action: 'Acción 1', section: 'resumen', impact: 'Alto', effort: 'Bajo', funderIds: ['f-1', 'f-inexistente', 'f-1'] },
        { action: 'Acción sin financiador', section: 'resumen', impact: 'Alto', effort: 'Bajo', funderIds: ['f-inexistente'] },
      ],
      missingEvidence: ['Evidencia A', 'Evidencia A', 'Evidencia B'],
    };
  }

  it('valida referencias a financiadores y criterios y repara secciones inválidas', () => {
    const out = normalizeReconciliation(rawReconcile(), [f1, f2]);
    // f-1 y f-2 son válidos; se descartan el funder inexistente y el duplicado.
    expect(out.byFunder).toHaveLength(2);
    expect(out.byFunder.map((b) => b.funderId)).toEqual(['f-1', 'f-2']);
    const bf = out.byFunder[0];
    expect(bf.funderId).toBe('f-1');
    // Se conservan ambos criterios válidos y se descarta el inventado.
    expect(bf.alignment.map((g) => g.criterionId)).toEqual(['crit-1', 'crit-1']);
    expect(bf.alignment[1].improvement.section).toBe('resumen');
    expect(bf.cofinancingNotes).toEqual(['Nota 1', 'Nota 2']);
    expect(out.quickWins).toHaveLength(1);
    expect(out.quickWins[0].funderIds).toEqual(['f-1']);
    expect(out.missingEvidence).toEqual(['Evidencia A', 'Evidencia B']);
  });

  it('con un financiador sin criterios permite cualquier criterio reportado', () => {
    const out = normalizeReconciliation(rawReconcile(), [f2]);
    expect(out.byFunder).toHaveLength(1);
    expect(out.byFunder[0].alignment[0].criterionId).toBe('cualquiera');
    expect(out.quickWins).toHaveLength(0);
  });
});

describe('normalizeDofa', () => {
  it('asigna ids estables por cuadrante, mapea prioridades y deduplica acciones', () => {
    const item = {
      statement: '  Enunciado  ',
      evidence: 'Evidencia',
      priority: 'Alto' as const,
      action: 'Acción',
      source: 'Fuente',
    };
    const res: DofaResponse = {
      strengths: [item, { ...item, priority: 'Bajo' }],
      weaknesses: [{ ...item, priority: 'Medio' }],
      opportunities: [item],
      threats: [{ ...item, priority: 'Bajo' }],
      strategies: [
        { type: 'FO', statement: ' Estrategia ', actions: ['A', 'A', 'B', 'C', 'D', 'E'] },
      ],
      plan: [{ horizon: '30 días', action: ' Hacer ', owner: ' Equipo ', result: ' Resultado ' }],
      openQuestions: ['P1', 'P1', 'P2'],
    };
    const out = normalizeDofa(res);
    expect(out.strengths.map((i) => i.id)).toEqual(['f-1', 'f-2']);
    expect(out.weaknesses[0].id).toBe('d-1');
    expect(out.opportunities[0].id).toBe('o-1');
    expect(out.threats[0].id).toBe('a-1');
    expect(out.strengths.map((i) => i.priority)).toEqual(['Alta', 'Baja']);
    expect(out.weaknesses[0].priority).toBe('Media');
    expect(out.strengths[0].statement).toBe('Enunciado');
    expect(out.strategies[0].statement).toBe('Estrategia');
    expect(out.strategies[0].actions).toEqual(['A', 'B', 'C', 'D']);
    expect(out.plan[0]).toEqual({ horizon: '30 días', action: 'Hacer', owner: 'Equipo', result: 'Resultado' });
    expect(out.openQuestions).toEqual(['P1', 'P2']);
  });
});

/* -------------------------- Aplicación de etapas y frescura ----------------- */

describe('applyFundingStage', () => {
  const research: FundingResearch = {
    lastRunAt: '2026-03-01T10:00:00.000Z',
    mode: 'catalog',
    queries: [],
    sources: [],
  };

  it('funders reemplaza el radar, selecciona shortlist y limpia conciliación y DOFA', () => {
    const base = fundingProject();
    const next = produce(base, (draft) => {
      applyFundingStage(draft, 'funders', {
        funders: [
          makeFunder({ id: 'n1', name: 'Nuevo Alto', fit: fitOf(3) }),
          makeFunder({ id: 'n2', name: 'Nuevo Medio', fit: fitOf(2) }),
        ],
        research,
      });
    });
    expect(next.funding.funders.map((f) => f.name)).toEqual(['Nuevo Alto', 'Nuevo Medio']);
    expect(next.funding.funders[0].status).toBe('prioridad');
    expect(next.funding.funders[0].selected).toBe(true);
    expect(next.funding.research).toEqual(research);
    expect(next.funding.reconciliation).toBeNull();
    expect(next.funding.dofa).toBeNull();
    expect(next.funding.stages.reconcile.status).toBe('idle');
    expect(next.funding.stages.dofa.status).toBe('idle');
  });

  it('theses actualiza fichas del shortlist, conserva selección y limpia conciliación y DOFA', () => {
    const base = fundingProject();
    const next = produce(base, (draft) => {
      applyFundingStage(draft, 'theses', {
        funders: [
          {
            ...makeFunder({ id: 'f-1', name: 'Fondo Alto', fit: fitOf(2) }),
            thesis: 'Tesis actualizada',
            selected: false,
          },
        ],
      });
    });
    expect(next.funding.funders).toHaveLength(2);
    const f1 = next.funding.funders.find((f) => f.id === 'f-1')!;
    expect(f1.thesis).toBe('Tesis actualizada');
    expect(f1.selected).toBe(true);
    expect(f1.status).toBe('prioridad'); // 67/100 con elegibilidad y cupo de prioridad disponible
    expect(next.funding.reconciliation).toBeNull();
    expect(next.funding.dofa).toBeNull();
    expect(next.funding.stages.reconcile.status).toBe('idle');
    expect(next.funding.stages.dofa.status).toBe('idle');
  });

  it('reconcile registra basisHash y lastRunAt y luego el expediente queda obsoleto al cambiar', () => {
    const base = fundingProject();
    const data = {
      reconciliation: {
        byFunder: [],
        quickWins: [],
        missingEvidence: ['Falta algo.'],
      },
    };
    const next = produce(base, (draft) => {
      applyFundingStage(draft, 'reconcile', data);
    });
    expect(next.funding.reconciliation).not.toBeNull();
    expect(next.funding.reconciliation!.basisHash).toBe(projectBasisHash(next));
    expect(next.funding.reconciliation!.lastRunAt).toBeTruthy();
    expect(isReconciliationStale(next)).toBe(false);

    const edited = produce(next, (draft) => {
      draft.meta.title = 'Título editado';
    });
    expect(isReconciliationStale(edited)).toBe(true);
  });

  it('dofa registra basisHash y lastRunAt, y detecta DOFA anterior a conciliación', () => {
    const base = fundingProject();
    const next = produce(base, (draft) => {
      applyFundingStage(draft, 'dofa', {
        dofa: {
          strengths: [],
          weaknesses: [],
          opportunities: [],
          threats: [],
          strategies: [],
          plan: [],
          openQuestions: [],
        },
      });
      draft.funding.stages.dofa = { status: 'done' };
    });
    expect(next.funding.dofa!.basisHash).toBe(projectBasisHash(next));
    expect(next.funding.dofa!.lastRunAt).toBeTruthy();
    expect(isDofaStale(next)).toBe(false);

    const older = produce(next, (draft) => {
      draft.funding.reconciliation = {
        ...draft.funding.reconciliation!,
        lastRunAt: new Date(Date.now() + 60_000).toISOString(),
      };
    });
    expect(isDofaOlderThanReconciliation(older)).toBe(true);

    const edited = produce(next, (draft) => {
      draft.brief.situation = 'Nueva situación.';
    });
    expect(isDofaStale(edited)).toBe(true);
  });
});

/* ----------------------- Persistencia, importación y export ----------------- */

describe('normalización y respaldo de financiación', () => {
  it('normaliza documentos antiguos sin funding a un estado seguro por defecto', () => {
    const old = normalizeProject(
      {
        id: 'viejo',
        brief: { situation: 'Situación', currentSolutions: 'Soluciones' },
        meta: { ...demoProject.meta },
        stage: 'ready',
      } as never,
      'viejo',
    );
    expect(old.funding.version).toBe(1);
    expect(old.funding.funders).toEqual([]);
    expect(old.funding.reconciliation).toBeNull();
    expect(old.funding.dofa).toBeNull();
    expect(old.funding.filters).toEqual(DEFAULT_FUNDING_FILTERS);
    expect(old.funding.stages.funders.status).toBe('idle');
  });

  it('repara etapas de financiación interrumpidas y filtros inválidos', () => {
    const funding = normalizeFunding({
      version: 1,
      filters: { types: ['Filantropía' as const, 'TipoInventado' as never], geography: 'latam', onlyVerified: true },
      stages: {
        funders: { status: 'running' },
        theses: { status: 'done' },
        reconcile: { status: 'error', error: 'falló' },
        dofa: { status: 'idle' },
      },
      research: { lastRunAt: null, mode: 'web', queries: ['q'], sources: [] },
      funders: [makeFunder({ id: 'f-1', name: 'Fondo Uno' })],
      reconciliation: null,
      dofa: null,
    });
    expect(funding.stages.funders.status).toBe('idle');
    expect(funding.stages.theses.status).toBe('done');
    expect(funding.stages.reconcile).toEqual({ status: 'error', error: 'falló' });
    expect(funding.filters).toEqual({ types: ['Filantropía'], geography: 'latam', onlyVerified: true });
    expect(funding.funders).toHaveLength(1);
  });

  it('el respaldo JSON conserva el módulo de financiación al importar', () => {
    const source = fundingProject();
    const text = JSON.stringify({ app: 'progresio', version: 1, project: source });
    const parsed = parseProjectBackup(text);
    expect('error' in parsed).toBe(false);
    if ('error' in parsed) return;
    const imported = parsed.project;
    expect(imported.funding.funders).toHaveLength(2);
    expect(imported.funding.funders[0].name).toBe('Fondo Alto');
    expect(imported.funding.reconciliation?.quickWins).toHaveLength(1);
    expect(imported.funding.dofa?.strengths).toHaveLength(1);
    expect(imported.funding.filters).toEqual(source.funding.filters);
    expect(imported.funding.stages.funders.status).toBe('done');
    expect(imported.funding.research.mode).toBe('catalog');
  });
});

describe('buildFundingMarkdown', () => {
  it('incluye radar, perfiles, conciliación con mejoras propuestas y DOFA', () => {
    const md = buildFundingMarkdown(fundingProject());
    expect(md).toContain('Dossier de financiación');
    expect(md).toContain('Radar exploratorio, no exhaustivo');
    expect(md).toContain('Fondo Alto');
    expect(md).toContain('USD 10.000 – 50.000');
    expect(md).toContain('Mejora propuesta (no aplicada)');
    expect(md).toContain('Reforzar indicadores de anemia');
    expect(md).toContain('Fortalezas');
    expect(md).toContain('Estrategias cruzadas');
    expect(md).toContain('Plan de acción 30 / 60 / 90 días');
    expect(md).toContain('Solo propuestas');
  });

  it('funciona sin financiación y no inventa secciones', () => {
    const md = buildFundingMarkdown(normalizeProject(structuredClone(demoProject), demoProject.id));
    expect(md).toContain('Aún no hay financiadores en el radar');
    expect(md).toContain('Aún no se ha ejecutado la conciliación');
    expect(md).toContain('Aún no se ha generado la DOFA');
  });
});

describe('thesesResponseSchema (alias de salida de NVIDIA)', () => {
  const entry = {
    funderId: 'fun-1',
    thesis: 'Tesis aterrizada al proyecto.',
    thesisBasis: 'inferida',
    focusAreas: ['salud'],
    instruments: ['subvención'],
    criteria: [
      { label: 'Alineación', requirement: 'Trabajo rural.', evidenceRequired: 'Marco lógico.', weight: 0.5 },
      { label: 'Capacidad', requirement: 'Experiencia.', evidenceRequired: 'Informes.', weight: 0.5 },
    ],
    documents: ['RUT'],
    fit: fitOutput(2),
  };

  it('acepta la clave raíz "analyses" y el arreglo/objeto directo', () => {
    expect(thesesResponseSchema.safeParse({ analyses: [entry] }).success).toBe(true);
    expect(thesesResponseSchema.safeParse([entry]).success).toBe(true);
    const single = thesesResponseSchema.safeParse(entry);
    expect(single.success).toBe(true);
    if (single.success) expect(single.data.theses).toHaveLength(1);
    expect(thesesResponseSchema.safeParse({ theses: [entry] }).success).toBe(true);
  });
});

describe('reconcileResponseSchema', () => {
  it('acepta gap vacío cuando el criterio cumple plenamente', () => {
    const out = reconcileResponseSchema.safeParse({
      funders: [
        {
          funderId: 'fun-1',
          alignment: [
            {
              criterionId: 'c-1',
              criterionLabel: 'Alineación',
              requirement: 'Trabajo rural.',
              projectEvidence: 'Componente 1.',
              status: 'cumple',
              gap: '',
              improvement: {
                action: 'Mantener evidencia actualizada',
                section: 'resumen',
                suggestedText: 'Texto sugerido.',
                impact: 'Medio',
                effort: 'Bajo',
              },
            },
          ],
          tailoredSummary: 'El expediente responde a la tesis.',
          cofinancingNotes: [],
        },
      ],
      quickWins: [],
      missingEvidence: [],
    });
    expect(out.success).toBe(true);
  });
});

/** Afirma que un proyecto mínimo con DOFA no falla la comprobación de frescura. */
describe('frescura sin datos', () => {
  it('no marca obsoleta una conciliación o DOFA inexistente', () => {
    const base = normalizeProject(structuredClone(demoProject), demoProject.id);
    expect(isReconciliationStale(base)).toBe(false);
    expect(isDofaStale(base)).toBe(false);
    expect(isDofaOlderThanReconciliation(base)).toBe(false);
  });
});

/** Referencia para evitar advertencia de import sin uso en algunos entornos. */
export type _DofaAlias = Dofa;
