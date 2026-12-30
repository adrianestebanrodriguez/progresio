import { NextResponse, type NextRequest } from 'next/server';
import { getSessionUser } from '@/lib/supabase/server';
import { AiError, generateStructured } from '@/lib/ai/gemini';
import { generateStructuredNvidia } from '@/lib/ai/nvidia';
import { searchFundingWeb } from '@/lib/ai/websearch';
import {
  activitiesJsonSchema,
  alternativesJsonSchema,
  budgetJsonSchema,
  catalogAssessmentsJsonSchema,
  dofaJsonSchema,
  logframeJsonSchema,
  reconcileJsonSchema,
  stakeholdersJsonSchema,
  summaryJsonSchema,
  thesesJsonSchema,
  treesJsonSchema,
  webFundersJsonSchema,
} from '@/lib/ai/geminiSchemas';
import {
  activitiesResponseSchema,
  alternativesResponseSchema,
  budgetResponseSchema,
  catalogAssessmentsResponseSchema,
  dofaResponseSchema,
  logframeResponseSchema,
  reconcileResponseSchema,
  stakeholdersResponseSchema,
  summaryResponseSchema,
  thesesResponseSchema,
  treesResponseSchema,
  webFundersResponseSchema,
} from '@/lib/ai/schemas';
import {
  buildActivitiesPrompt,
  buildAlternativesPrompt,
  buildBudgetPrompt,
  buildCatalogAssessmentPrompt,
  buildDofaPrompt,
  buildLogframePrompt,
  buildReconcilePrompt,
  buildStakeholdersPrompt,
  buildSummaryPrompt,
  buildThesesPrompt,
  buildTreesPrompt,
  buildWebExtractionPrompt,
} from '@/lib/ai/prompts';
import {
  mergeFunders,
  normalizeActivities,
  normalizeAlternatives,
  normalizeBudget,
  normalizeCatalogFunders,
  normalizeDofa,
  normalizeLogframe,
  normalizeReconciliation,
  normalizeStakeholders,
  normalizeSummary,
  normalizeTheses,
  normalizeTrees,
  normalizeWebFunders,
} from '@/lib/ai/apply';
import type {
  ActivitiesPayload,
  AlternativesPayload,
  BudgetPayload,
  DofaPayload,
  FundersPayload,
  LogframePayload,
  ReconcilePayload,
  StakeholdersPayload,
  SummaryPayload,
  ThesesPayload,
  TreesPayload,
} from '@/lib/ai/payloads';
import { FUNDER_CATALOG } from '@/lib/funding/catalog';
import { selectCatalogCandidates } from '@/lib/funding/discovery';
import { buildSearchQueries } from '@/lib/funding/profile';
import { fundingCutoffISODate } from '@/lib/funding/recency';
import { dedupeSources, normalizeSource } from '@/lib/funding/sources';
import type { Funder, FunderSource } from '@/lib/types';

export const runtime = 'nodejs';
// Cada etapa llama a Gemini una vez; con demanda alta puede tardar más de 60 s.
// En Vercel se permite hasta 300 s con Fluid Compute (predeterminado en proyectos nuevos).
export const maxDuration = 300;
export const dynamic = 'force-dynamic';

const STAGES = [
  'alternatives',
  'stakeholders',
  'trees',
  'logframe',
  'activities',
  'budget',
  'summary',
  'funders',
  'theses',
  'reconcile',
  'dofa',
] as const;
type Stage = (typeof STAGES)[number];

function isStage(value: string): value is Stage {
  return (STAGES as readonly string[]).includes(value);
}

function maxFunders(): number {
  const n = Number(process.env.FUNDING_MAX_FUNDERS);
  if (!Number.isFinite(n)) return 8;
  return Math.min(12, Math.max(1, Math.round(n)));
}

function webSearchEnabled(): boolean {
  const raw = (process.env.FUNDING_WEB_SEARCH ?? '').trim().toLowerCase();
  return !['off', 'false', '0', 'no'].includes(raw);
}

function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

function hasBrief(body: unknown): body is { brief: { situation: string; currentSolutions: string } } {
  if (!body || typeof body !== 'object') return false;
  const brief = (body as { brief?: unknown }).brief;
  if (!brief || typeof brief !== 'object') return false;
  const b = brief as Record<string, unknown>;
  return typeof b.situation === 'string' && b.situation.trim().length > 0 && typeof b.currentSolutions === 'string';
}

function errorResponse(err: unknown) {
  if (err instanceof AiError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  console.error('[api/ai] error inesperado:', err);
  return NextResponse.json(
    { error: 'Ocurrió un error inesperado al generar la sección. Inténtalo de nuevo.' },
    { status: 500 },
  );
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ stage: string }> }) {
  const { stage } = await ctx.params;
  if (!isStage(stage)) {
    return badRequest('Etapa de IA desconocida.');
  }

  // La sesión se verifica siempre en el servidor: la URL pública no permite consumir cuota de IA.
  let session;
  try {
    session = await getSessionUser();
  } catch {
    return NextResponse.json({ error: 'No se pudo verificar la sesión.' }, { status: 500 });
  }
  if (!session) {
    return NextResponse.json({ error: 'Tu sesión expiró. Vuelve a iniciar sesión.' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequest('Cuerpo de la petición inválido.');
  }

  try {
    switch (stage) {
      case 'alternatives': {
        if (!hasBrief(body)) return badRequest('Falta el brief del proyecto.');
        const payload = body as AlternativesPayload;
        const prompt = buildAlternativesPrompt(payload);
        const res = await generateStructured({
          ...prompt,
          jsonSchema: alternativesJsonSchema,
          zod: alternativesResponseSchema,
        });
        return NextResponse.json({ data: { alternatives: normalizeAlternatives(res) } });
      }

      case 'stakeholders': {
        if (!hasBrief(body) || !(body as StakeholdersPayload).alternative) {
          return badRequest('Falta el brief o la alternativa elegida.');
        }
        const payload = body as StakeholdersPayload;
        const prompt = buildStakeholdersPrompt(payload);
        const res = await generateStructured({
          ...prompt,
          jsonSchema: stakeholdersJsonSchema,
          zod: stakeholdersResponseSchema,
        });
        return NextResponse.json({ data: { stakeholders: normalizeStakeholders(res) } });
      }

      case 'trees': {
        if (!hasBrief(body) || !(body as TreesPayload).alternative) {
          return badRequest('Falta el brief o la alternativa elegida.');
        }
        const payload = body as TreesPayload;
        const prompt = buildTreesPrompt(payload);
        const res = await generateStructured({
          ...prompt,
          jsonSchema: treesJsonSchema,
          zod: treesResponseSchema,
        });
        return NextResponse.json({ data: normalizeTrees(res) });
      }

      case 'logframe': {
        const payload = body as LogframePayload;
        if (!hasBrief(body) || !payload.alternative || !payload.problemTree || !payload.objectiveTree) {
          return badRequest('Falta el brief, la alternativa o los árboles.');
        }
        const prompt = buildLogframePrompt(payload);
        const res = await generateStructured({
          ...prompt,
          jsonSchema: logframeJsonSchema,
          zod: logframeResponseSchema,
        });
        return NextResponse.json({ data: { logframe: normalizeLogframe(res) } });
      }

      case 'activities': {
        const payload = body as ActivitiesPayload;
        if (!Array.isArray(payload.components) || payload.components.length === 0 || !payload.alternative) {
          return badRequest('Faltan los componentes del marco lógico.');
        }
        const prompt = buildActivitiesPrompt(payload);
        const res = await generateStructured({
          ...prompt,
          jsonSchema: activitiesJsonSchema,
          zod: activitiesResponseSchema,
        });
        const components = payload.components.map((c) => ({ id: c.code, code: c.code, name: c.name }));
        return NextResponse.json({ data: { activities: normalizeActivities(res, components) } });
      }

      case 'budget': {
        const payload = body as BudgetPayload;
        if (!Array.isArray(payload.activities) || payload.activities.length === 0) {
          return badRequest('Faltan las actividades a presupuestar.');
        }
        const prompt = buildBudgetPrompt(payload);
        const res = await generateStructured({
          ...prompt,
          jsonSchema: budgetJsonSchema,
          zod: budgetResponseSchema,
        });
        const durations = payload.activities.map((a) => ({
          code: a.activityCode,
          durationMonths: a.durationMonths,
        }));
        return NextResponse.json({ data: { assignments: normalizeBudget(res, durations) } });
      }

      case 'summary': {
        if (!hasBrief(body) || !(body as SummaryPayload).alternative) {
          return badRequest('Falta el brief o la alternativa elegida.');
        }
        const payload = body as SummaryPayload;
        const prompt = buildSummaryPrompt(payload);
        const res = await generateStructured({
          ...prompt,
          jsonSchema: summaryJsonSchema,
          zod: summaryResponseSchema,
        });
        return NextResponse.json({ data: { summary: normalizeSummary(res) } });
      }

      case 'funders': {
        const payload = body as FundersPayload;
        if (
          !payload.profile ||
          !payload.context ||
          !payload.filters ||
          !Array.isArray(payload.profile.focusAreas) ||
          !Array.isArray(payload.filters.types)
        ) {
          return badRequest('Falta el perfil o los filtros del radar de financiadores.');
        }
        if (payload.mode !== 'catalog' && payload.mode !== 'web') {
          return badRequest('Modo de búsqueda de financiadores inválido.');
        }
        const max = maxFunders();
        const candidates = selectCatalogCandidates(FUNDER_CATALOG, payload.profile, payload.filters, max);
        const now = new Date().toISOString();

        if (payload.mode === 'catalog') {
          if (candidates.length === 0) {
            return NextResponse.json(
              {
                error:
                  'Ningún fondo del catálogo coincide con los filtros. Amplía la cobertura geográfica o los tipos de financiador.',
              },
              { status: 404 },
            );
          }
          const res = await generateStructuredNvidia({
            ...buildCatalogAssessmentPrompt(payload, candidates),
            jsonSchema: catalogAssessmentsJsonSchema,
            zod: catalogAssessmentsResponseSchema,
            deadlineMs: Date.now() + 270_000,
          });
          const funders = normalizeCatalogFunders(res, candidates);
          if (funders.length === 0) {
            throw new AiError('La IA no devolvió evaluación para los candidatos del catálogo.', 502);
          }
          return NextResponse.json({
            data: {
              funders,
              research: { lastRunAt: now, mode: 'catalog', queries: [], sources: [] },
            },
          });
        }

        if (!webSearchEnabled()) {
          return NextResponse.json(
            {
              error:
                'La búsqueda web está desactivada en este servidor. Usa el catálogo curado o habilita FUNDING_WEB_SEARCH.',
            },
            { status: 403 },
          );
        }

        const started = Date.now();
        // Presupuesto compartido para Tavily + extracción + catálogo híbrido,
        // con margen de 40 s sobre el presupuesto interno y 300 s de la ruta.
        const sharedDeadline = Date.now() + 260_000;
        const queries = buildSearchQueries(payload.profile, payload.filters);
        // Búsqueda web real con Tavily (fuentes + extractos); la extracción
        // estructurada y el resto del módulo corren en NVIDIA, no en Gemini.
        const web = await searchFundingWeb(queries, { deadlineMs: sharedDeadline });
        const groundedSources: FunderSource[] = dedupeSources(
          web.sources.map((s) => normalizeSource({ title: s.title, url: s.url, accessedAt: now })),
        );
        if (groundedSources.length === 0) {
          throw new AiError(
            'La búsqueda web no devolvió fuentes citables. Inténtalo de nuevo o usa el catálogo curado.',
            502,
          );
        }
        const extraction = await generateStructuredNvidia({
          ...buildWebExtractionPrompt(payload, groundedSources, web.digest),
          jsonSchema: webFundersJsonSchema,
          zod: webFundersResponseSchema,
          deadlineMs: sharedDeadline,
        });
        const webFunders = normalizeWebFunders(extraction, groundedSources, now, max, fundingCutoffISODate());
        const warnings: string[] = [];
        if (webFunders.length === 0) {
          warnings.push('La búsqueda web no produjo fichas con fuente verificable.');
        }

        // Híbrido: además de la búsqueda web se evalúa el shortlist del catálogo curado.
        let catalogFunders: Funder[] = [];
        const elapsed = Date.now() - started;
        const remainingForCatalog = Math.max(0, sharedDeadline - Date.now());
        if (candidates.length > 0 && remainingForCatalog > 30_000) {
          try {
            const res = await generateStructuredNvidia({
              ...buildCatalogAssessmentPrompt(payload, candidates),
              jsonSchema: catalogAssessmentsJsonSchema,
              zod: catalogAssessmentsResponseSchema,
              deadlineMs: sharedDeadline,
            });
            catalogFunders = normalizeCatalogFunders(res, candidates);
          } catch (err) {
            console.warn(
              '[api/ai] evaluación híbrida de catálogo falló:',
              err instanceof Error ? err.message.slice(0, 200) : err,
            );
            warnings.push('No se pudo evaluar el catálogo curado en esta corrida; se muestran solo los resultados web.');
          }
        } else if (candidates.length > 0) {
          warnings.push('Se omitió el catálogo curado por tiempo; se muestran solo los resultados web.');
        }
        const funders = mergeFunders(webFunders, catalogFunders);
        if (funders.length === 0) {
          throw new AiError(
            'No se obtuvieron financiadores con fuente verificable. Ajusta los filtros o inténtalo de nuevo.',
            502,
          );
        }
        const warning = warnings.length > 0 ? warnings.join(' ') : undefined;
        return NextResponse.json({
          data: {
            funders,
            research: {
              lastRunAt: now,
              mode: 'web',
              queries: web.queries.length > 0 ? web.queries : queries,
              sources: groundedSources,
              ...(warning ? { warning } : {}),
            },
          },
        });
      }

      case 'theses': {
        const payload = body as ThesesPayload;
        if (!payload.context || !Array.isArray(payload.funders) || payload.funders.length === 0) {
          return badRequest('Faltan el expediente o los financiadores seleccionados.');
        }
        // Una llamada por financiador: la salida conjunta de hasta 5 tesis
        // completas no cabe en el presupuesto de generación de NVIDIA.
        // Si un financiador falla, se conservan los demás (degradación parcial).
        const deadlineMs = Date.now() + 270_000;
        const updatedById = new Map<string, Funder>();
        let lastError: unknown = null;
        for (const funder of payload.funders) {
          if (Date.now() > deadlineMs - 5_000) break;
          try {
            const res = await generateStructuredNvidia({
              ...buildThesesPrompt({ ...payload, funders: [funder] }),
              jsonSchema: thesesJsonSchema,
              zod: thesesResponseSchema,
              deadlineMs,
            });
            for (const updated of normalizeTheses(res, [funder])) {
              updatedById.set(updated.id, updated);
            }
          } catch (err) {
            lastError = err;
            console.warn(
              '[api/ai] tesis falló para un financiador:',
              funder.name,
              err instanceof Error ? err.message.slice(0, 200) : err,
            );
          }
        }
        const funders = payload.funders
          .map((f) => updatedById.get(f.id))
          .filter((f): f is Funder => Boolean(f));
        if (funders.length === 0) {
          if (lastError instanceof AiError) throw lastError;
          throw new AiError('La IA no devolvió análisis para los financiadores seleccionados.', 502);
        }
        return NextResponse.json({ data: { funders } });
      }

      case 'reconcile': {
        const payload = body as ReconcilePayload;
        if (!payload.context || !Array.isArray(payload.funders) || payload.funders.length === 0) {
          return badRequest('Faltan el expediente o los financiadores a conciliar.');
        }
        // Una llamada por financiador y fusión de resultados: la conciliación
        // conjunta (alignment por criterio de todos) excede con mucho el
        // presupuesto de generación. Si uno falla, se conservan los demás.
        const deadlineMs = Date.now() + 270_000;
        const merged: ReturnType<typeof normalizeReconciliation> = {
          byFunder: [],
          quickWins: [],
          missingEvidence: [],
        };
        const seenQuickWins = new Set<string>();
        const seenMissing = new Set<string>();
        let lastError: unknown = null;
        for (const funder of payload.funders) {
          if (Date.now() > deadlineMs - 5_000) break;
          try {
            const res = await generateStructuredNvidia({
              ...buildReconcilePrompt({ ...payload, funders: [funder] }),
              jsonSchema: reconcileJsonSchema,
              zod: reconcileResponseSchema,
              deadlineMs,
            });
            const rec = normalizeReconciliation(res, [funder]);
            merged.byFunder.push(...rec.byFunder);
            for (const w of rec.quickWins) {
              const key = `${w.section}|${w.action}`;
              if (seenQuickWins.has(key) || merged.quickWins.length >= 8) continue;
              seenQuickWins.add(key);
              merged.quickWins.push(w);
            }
            for (const item of rec.missingEvidence) {
              if (seenMissing.has(item) || merged.missingEvidence.length >= 10) continue;
              seenMissing.add(item);
              merged.missingEvidence.push(item);
            }
          } catch (err) {
            lastError = err;
            console.warn(
              '[api/ai] conciliación falló para un financiador:',
              funder.name,
              err instanceof Error ? err.message.slice(0, 200) : err,
            );
          }
        }
        if (merged.byFunder.length === 0) {
          if (lastError instanceof AiError) throw lastError;
          throw new AiError('La IA no devolvió una conciliación válida para los financiadores.', 502);
        }
        return NextResponse.json({ data: { reconciliation: merged } });
      }

      case 'dofa': {
        const payload = body as DofaPayload;
        if (!payload.context) return badRequest('Falta el expediente para elaborar la DOFA.');
        const res = await generateStructuredNvidia({
          ...buildDofaPrompt(payload),
          jsonSchema: dofaJsonSchema,
          zod: dofaResponseSchema,
          deadlineMs: Date.now() + 270_000,
        });
        return NextResponse.json({ data: { dofa: normalizeDofa(res) } });
      }
    }
  } catch (err) {
    return errorResponse(err);
  }
}
