import { beforeAll, describe, expect, it } from 'vitest';
import { produce } from 'immer';
import { buildStagePayload, buildAlternativesPayload } from '../ai/payloads';
import {
  buildAlternativesPrompt,
  buildStakeholdersPrompt,
  buildTreesPrompt,
  buildLogframePrompt,
  buildActivitiesPrompt,
  buildBudgetPrompt,
  buildSummaryPrompt,
} from '../ai/prompts';
import {
  alternativesJsonSchema,
  stakeholdersJsonSchema,
  treesJsonSchema,
  logframeJsonSchema,
  activitiesJsonSchema,
  budgetJsonSchema,
  summaryJsonSchema,
} from '../ai/geminiSchemas';
import {
  alternativesResponseSchema,
  stakeholdersResponseSchema,
  treesResponseSchema,
  logframeResponseSchema,
  activitiesResponseSchema,
  budgetResponseSchema,
  summaryResponseSchema,
} from '../ai/schemas';
import { generateStructured } from '../ai/gemini';
import {
  applyBuildStage,
  normalizeActivities,
  normalizeAlternatives,
  normalizeBudget,
  normalizeLogframe,
  normalizeStakeholders,
  normalizeSummary,
  normalizeTrees,
} from '../ai/apply';
import { newProject } from '../project';
import { computeBudget, computeCoherence } from '../budget';
import type { Activity, Project } from '../types';

beforeAll(() => {
  process.loadEnvFile('.env.local');
});

// Prueba de integración real con Gemini: solo corre con LIVE_AI=1 (consume cuota y tarda minutos).
describe.runIf(process.env.LIVE_AI === '1')('pipeline de IA en vivo', () => {
  it('genera alternativas y construye el expediente completo', async () => {
    let project: Project = newProject({
      brief: {
        situation:
          'En tres veredas del municipio de Quibdó (Chocó), unas 180 familias afrodescendientes dependen de cultivos de pancoger y de la venta informal de plátano. Las cosechas se pierden por falta de vías y de centros de acopio, los suelos están degradados y las mujeres jóvenes migran a la ciudad. Los hogares tienen inseguridad alimentaria y bajos ingresos.',
        currentSolutions:
          'La alcaldía entrega kits de semillas una vez al año y una ONG dictó talleres de huertas caseras en 2024. Tras los talleres, 40 familias mantuvieron huertas por seis meses, pero las abandonaron al no tener acompañamiento ni compradores estables; la asistencia técnica no volvió.',
      },
      currency: 'COP',
      startDate: '2027-03-01',
    });

    /* Alternativas */
    let t0 = Date.now();
    const altPrompt = buildAlternativesPrompt(buildAlternativesPayload(project));
    const altRes = await generateStructured({
      ...altPrompt,
      jsonSchema: alternativesJsonSchema,
      zod: alternativesResponseSchema,
    });
    const alternatives = normalizeAlternatives(altRes);
    console.log(`alternativas: ${alternatives.length} en ${Date.now() - t0} ms →`, alternatives.map((a) => a.title).join(' | '));
    expect(alternatives).toHaveLength(4);
    expect(new Set(alternatives.map((a) => a.title.toLowerCase())).size).toBe(4);

    project = produce(project, (d) => {
      d.alternatives = alternatives;
      d.selectedAlternativeId = alternatives[0].id;
      d.meta.title = alternatives[0].title;
      d.stage = 'building';
      d.build.status = 'running';
    });

    /* Involucrados */
    t0 = Date.now();
    {
      const payload = buildStagePayload(project, 'stakeholders');
      const res = await generateStructured({
        ...buildStakeholdersPrompt(payload),
        jsonSchema: stakeholdersJsonSchema,
        zod: stakeholdersResponseSchema,
      });
      const data = { stakeholders: normalizeStakeholders(res) };
      project = produce(project, (d) => {
        applyBuildStage(d, 'stakeholders', data);
        d.build.stages.stakeholders = { status: 'done' };
      });
      console.log(`stakeholders: ${data.stakeholders.length} en ${Date.now() - t0} ms`);
      expect(data.stakeholders.length).toBeGreaterThanOrEqual(3);
    }

    /* Árboles */
    t0 = Date.now();
    {
      const payload = buildStagePayload(project, 'trees');
      const res = await generateStructured({
        ...buildTreesPrompt(payload),
        jsonSchema: treesJsonSchema,
        zod: treesResponseSchema,
      });
      const data = normalizeTrees(res);
      project = produce(project, (d) => {
        applyBuildStage(d, 'trees', data);
        d.build.stages.trees = { status: 'done' };
      });
      console.log(
        `trees: ${data.problemTree.causes.length} causas, ${data.problemTree.effects.length} efectos en ${Date.now() - t0} ms`,
      );
      expect(data.problemTree.causes.length).toBeGreaterThanOrEqual(3);
      expect(data.objectiveTree.means.length).toBeGreaterThanOrEqual(3);
    }

    /* Marco lógico */
    t0 = Date.now();
    {
      const payload = buildStagePayload(project, 'logframe');
      const res = await generateStructured({
        ...buildLogframePrompt(payload),
        jsonSchema: logframeJsonSchema,
        zod: logframeResponseSchema,
      });
      const data = { logframe: normalizeLogframe(res) };
      project = produce(project, (d) => {
        applyBuildStage(d, 'logframe', data);
        d.build.stages.logframe = { status: 'done' };
      });
      console.log(`logframe: ${data.logframe.components.length} componentes en ${Date.now() - t0} ms`);
      expect(data.logframe.components.length).toBeGreaterThanOrEqual(3);
    }

    /* Actividades */
    t0 = Date.now();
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
      expect(data.activities.length).toBeGreaterThanOrEqual(data.activities.length > 0 ? 1 : 1);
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

    /* Verificación final del expediente construido */
    const acts: Activity[] = project.activities;
    const components = project.logframe?.components ?? [];
    const orphan = acts.filter((a) => !components.some((c) => c.id === a.componentId));
    expect(orphan).toHaveLength(0);
    const budget = computeBudget({
      activities: acts,
      components,
      contingencyPct: project.budgetSettings.contingencyPct,
      startDate: project.meta.startDate,
    });
    console.log(
      `total presupuesto: ${budget.total} ${project.meta.currency}, ${budget.totalMonths} meses, ${budget.itemCount} partidas`,
    );
    expect(budget.total).toBeGreaterThan(0);
    const checks = computeCoherence(project);
    const failed = checks.filter((c) => !c.ok);
    console.log(`coherencia: ${checks.length - failed.length}/${checks.length} OK`, failed.map((f) => `${f.id}: ${f.detail}`));
    expect(failed).toHaveLength(0);
  }, 600_000);
});
