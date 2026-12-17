import { NextResponse, type NextRequest } from 'next/server';
import { getSessionUser } from '@/lib/supabase/server';
import { AiError, generateStructured } from '@/lib/ai/gemini';
import {
  activitiesJsonSchema,
  alternativesJsonSchema,
  budgetJsonSchema,
  logframeJsonSchema,
  stakeholdersJsonSchema,
  summaryJsonSchema,
  treesJsonSchema,
} from '@/lib/ai/geminiSchemas';
import {
  activitiesResponseSchema,
  alternativesResponseSchema,
  budgetResponseSchema,
  logframeResponseSchema,
  stakeholdersResponseSchema,
  summaryResponseSchema,
  treesResponseSchema,
} from '@/lib/ai/schemas';
import {
  buildActivitiesPrompt,
  buildAlternativesPrompt,
  buildBudgetPrompt,
  buildLogframePrompt,
  buildStakeholdersPrompt,
  buildSummaryPrompt,
  buildTreesPrompt,
} from '@/lib/ai/prompts';
import {
  normalizeActivities,
  normalizeAlternatives,
  normalizeBudget,
  normalizeLogframe,
  normalizeStakeholders,
  normalizeSummary,
  normalizeTrees,
} from '@/lib/ai/apply';
import type {
  ActivitiesPayload,
  AlternativesPayload,
  BudgetPayload,
  LogframePayload,
  StakeholdersPayload,
  SummaryPayload,
  TreesPayload,
} from '@/lib/ai/payloads';

export const runtime = 'nodejs';
// Cada etapa llama a Gemini una vez; con demanda alta puede tardar más de 60 s.
// En Vercel se permite hasta 300 s con Fluid Compute (predeterminado en proyectos nuevos).
export const maxDuration = 300;
export const dynamic = 'force-dynamic';

const STAGES = ['alternatives', 'stakeholders', 'trees', 'logframe', 'activities', 'budget', 'summary'] as const;
type Stage = (typeof STAGES)[number];

function isStage(value: string): value is Stage {
  return (STAGES as readonly string[]).includes(value);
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
    }
  } catch (err) {
    return errorResponse(err);
  }
}
