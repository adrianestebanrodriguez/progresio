import { beforeAll, describe, expect, it } from 'vitest';
import { produce } from 'immer';
import { buildStagePayload } from '../ai/payloads';
import { buildActivitiesPrompt, buildBudgetPrompt, buildSummaryPrompt } from '../ai/prompts';
import { activitiesJsonSchema, budgetJsonSchema, summaryJsonSchema } from '../ai/geminiSchemas';
import { activitiesResponseSchema, budgetResponseSchema, summaryResponseSchema } from '../ai/schemas';
import { generateStructured } from '../ai/gemini';
import { applyBuildStage, normalizeActivities, normalizeBudget, normalizeSummary } from '../ai/apply';
import { demoProject } from '../demo';
import { computeBudget, computeCoherence } from '../budget';
import type { Project } from '../types';

beforeAll(() => {
  process.loadEnvFile('.env.local');
});

function buildCopy(): Project {
  const base = structuredClone(demoProject);
  base.build.status = 'idle';
  base.build.stages = {
    stakeholders: { status: 'done' },
    trees: { status: 'done' },
    logframe: { status: 'done' },
    activities: { status: 'idle' },
    budget: { status: 'idle' },
    summary: { status: 'idle' },
  };
  base.stage = 'building';
  base.selectedAlternativeId = base.alternatives[0]?.id ?? null;
  return base;
}

// Prueba de integración real con Gemini: solo corre con LIVE_AI=1 (consume cuota y tarda minutos).
describe.runIf(process.env.LIVE_AI === '1')('pipeline de IA en vivo: actividades, presupuesto y resumen', () => {
  it('genera las tres etapas restantes sobre un expediente existente', async () => {
    let project = buildCopy();

    /* Actividades */
    let t0 = Date.now();
    {
      const payload = buildStagePayload(project, 'activities');
      const res = await generateStructured({
        ...buildActivitiesPrompt(payload),
        jsonSchema: activitiesJsonSchema,
        zod: activitiesResponseSchema,
      });
      const components = payload.components.map((c) => ({ id: c.code, code: c.code, name: c.name }));
      const data = { activities: normalizeActivities(res, components) };
      project = produce(project, (d) => {
        applyBuildStage(d, 'activities', data);
        d.build.stages.activities = { status: 'done' };
      });
      console.log(`activities: ${data.activities.length} en ${Date.now() - t0} ms`);
      expect(data.activities.length).toBeGreaterThanOrEqual(6);
    }

    /* Presupuesto */
    t0 = Date.now();
    {
      const payload = buildStagePayload(project, 'budget');
      const res = await generateStructured({
        ...buildBudgetPrompt(payload),
        jsonSchema: budgetJsonSchema,
        zod: budgetResponseSchema,
      });
      const durations = payload.activities.map((a) => ({ code: a.activityCode, durationMonths: a.durationMonths }));
      const assignments = normalizeBudget(res, durations);
      project = produce(project, (d) => {
        applyBuildStage(d, 'budget', { assignments });
        d.build.stages.budget = { status: 'done' };
      });
      const totalItems = project.activities.reduce((n, a) => n + a.budgetItems.length, 0);
      console.log(`budget: ${assignments.length} actividades con partidas, ${totalItems} partidas en ${Date.now() - t0} ms`);
      expect(totalItems).toBeGreaterThan(0);
    }

    /* Resumen */
    t0 = Date.now();
    {
      const payload = buildStagePayload(project, 'summary');
      const res = await generateStructured({
        ...buildSummaryPrompt(payload),
        jsonSchema: summaryJsonSchema,
        zod: summaryResponseSchema,
      });
      const data = { summary: normalizeSummary(res) };
      project = produce(project, (d) => {
        applyBuildStage(d, 'summary', data);
        d.build.stages.summary = { status: 'done' };
        d.build.status = 'done';
        d.build.currentStage = null;
        d.stage = 'ready';
      });
      console.log(`summary: ${data.summary.expectedResults.length} resultados en ${Date.now() - t0} ms`);
      expect(data.summary.problemStatement.length).toBeGreaterThan(20);
    }

    const components = project.logframe?.components ?? [];
    const orphan = project.activities.filter((a) => !components.some((c) => c.id === a.componentId));
    expect(orphan).toHaveLength(0);
    const budget = computeBudget({
      activities: project.activities,
      components,
      contingencyPct: project.budgetSettings.contingencyPct,
      startDate: project.meta.startDate,
    });
    console.log(`total presupuesto: ${budget.total} ${project.meta.currency}, ${budget.totalMonths} meses, ${budget.itemCount} partidas`);
    expect(budget.total).toBeGreaterThan(0);
    const checks = computeCoherence(project);
    const failed = checks.filter((c) => !c.ok);
    console.log(`coherencia: ${checks.length - failed.length}/${checks.length} OK`, failed.map((f) => `${f.id}: ${f.detail}`));
  }, 900_000);
});
