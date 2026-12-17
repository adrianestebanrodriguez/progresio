'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { BUILD_STAGES } from '@/lib/constants';
import { firstPendingStage } from '@/lib/project';
import { useProjectStore } from '@/lib/store/projectStore';
import { buildStagePayload, type AiStage, type StagePayloadMap } from '@/lib/ai/payloads';
import { callAiStage } from '@/lib/ai/client';
import { applyBuildStage } from '@/lib/ai/apply';
import type { BuildStage, Project } from '@/lib/types';

interface BuildContextValue {
  /** Etapa que se está regenerando manualmente (null si ninguna). */
  regenerating: BuildStage | null;
  regenError: { stage: AiStage; message: string } | null;
  clearRegenError(): void;
  /** Regenera una sola sección con IA (con indicación opcional). Devuelve true si tuvo éxito. */
  regenerate(stage: BuildStage, instruction?: string): Promise<boolean>;
  /** Reanuda la construcción autónoma desde la primera etapa pendiente. */
  resumeBuild(): void;
  /** True mientras corre el pipeline completo. */
  busy: boolean;
  /** True mientras se generan las 4 alternativas. */
  alternativesBusy: boolean;
  /** Genera las 4 alternativas a partir del brief. */
  generateAlternatives(instruction?: string): Promise<boolean>;
}

const BuildContext = createContext<BuildContextValue | null>(null);

export function useBuild(): BuildContextValue {
  const ctx = useContext(BuildContext);
  if (!ctx) throw new Error('useBuild debe usarse dentro de <BuildRunner>.');
  return ctx;
}

function stageErrMessage(err: unknown): string {
  return err instanceof Error && err.message ? err.message : 'Ocurrió un error inesperado.';
}

export function BuildRunner({ children }: { children: ReactNode }) {
  const projectId = useProjectStore((s) => s.project?.id ?? null);
  const stage = useProjectStore((s) => s.project?.stage ?? null);
  const buildStatus = useProjectStore((s) => s.project?.build.status ?? null);

  const runningRef = useRef(false);
  const regenRef = useRef(false);
  const altRef = useRef(false);

  const [busy, setBusy] = useState(false);
  const [regenerating, setRegenerating] = useState<BuildStage | null>(null);
  const [alternativesBusy, setAlternativesBusy] = useState(false);
  const [regenError, setRegenError] = useState<{ stage: AiStage; message: string } | null>(null);

  /* --------------------- Pipeline autónomo por etapas --------------------- */

  const runPipeline = useCallback(async () => {
    if (runningRef.current) return;
    const initial = useProjectStore.getState().project;
    if (!initial || initial.stage !== 'building' || initial.build.status !== 'running') return;

    runningRef.current = true;
    setBusy(true);
    try {
      for (const def of BUILD_STAGES) {
        const current = useProjectStore.getState().project;
        if (!current) return;
        if (current.build.stages[def.id].status === 'done') continue;

        useProjectStore.getState().update((d) => {
          d.build.status = 'running';
          d.build.currentStage = def.id;
          d.build.stages[def.id] = { status: 'running', error: undefined };
        });

        try {
          const snapshot = useProjectStore.getState().project;
          if (!snapshot) return;
          const payload = buildStagePayload(snapshot, def.id);
          const data = await callAiStage(def.id, payload as never);
          useProjectStore.getState().update((d) => {
            applyBuildStage(d, def.id, data as never);
            d.build.stages[def.id] = { status: 'done' };
          });
        } catch (err) {
          const message = stageErrMessage(err);
          useProjectStore.getState().update((d) => {
            d.build.status = 'error';
            d.build.currentStage = def.id;
            d.build.stages[def.id] = { status: 'error', error: message };
            d.stage = 'building';
          });
          return;
        }
      }

      useProjectStore.getState().update((d) => {
        d.build.status = 'done';
        d.build.currentStage = null;
        d.stage = 'ready';
      });
    } finally {
      runningRef.current = false;
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (stage === 'building' && buildStatus === 'running') {
      void runPipeline();
    }
  }, [stage, buildStatus, runPipeline]);

  const resumeBuild = useCallback(() => {
    useProjectStore.getState().update((d) => {
      for (const def of BUILD_STAGES) {
        if (d.build.stages[def.id].status === 'running') d.build.stages[def.id] = { status: 'idle' };
      }
      const pending = firstPendingStage(d as unknown as Project);
      if (!pending) {
        d.build.status = 'done';
        d.build.currentStage = null;
        d.stage = 'ready';
        return;
      }
      d.build.currentStage = pending;
      d.build.stages[pending] = { status: 'idle' };
      d.build.status = 'running';
      d.stage = 'building';
    });
  }, []);

  /* ------------------------- Regenerar una sección ------------------------ */

  const regenerate = useCallback(async (sectionStage: BuildStage, instruction?: string): Promise<boolean> => {
    if (regenRef.current) return false;
    regenRef.current = true;
    setRegenError(null);
    setRegenerating(sectionStage);
    try {
      const current = useProjectStore.getState().project;
      if (!current) throw new Error('No hay un proyecto cargado.');
      const payload = buildStagePayload(current, sectionStage, instruction);
      const data = await callAiStage(sectionStage, payload as never);
      useProjectStore.getState().update((d) => {
        applyBuildStage(d, sectionStage, data as never);
        d.build.stages[sectionStage] = { status: 'done' };
        if (d.build.status === 'idle') d.build.status = 'done';
      });
      return true;
    } catch (err) {
      setRegenError({ stage: sectionStage, message: stageErrMessage(err) });
      return false;
    } finally {
      regenRef.current = false;
      setRegenerating(null);
    }
  }, []);

  const clearRegenError = useCallback(() => setRegenError(null), []);

  /* ---------------------------- Alternativas ----------------------------- */

  const generateAlternatives = useCallback(async (instruction?: string): Promise<boolean> => {
    if (altRef.current) return false;
    altRef.current = true;
    setAlternativesBusy(true);
    setRegenError(null);
    try {
      const current = useProjectStore.getState().project;
      if (!current) throw new Error('No hay un proyecto cargado.');
      const payload: StagePayloadMap['alternatives'] = {
        brief: current.brief,
        currency: current.meta.currency,
        startDate: current.meta.startDate,
        instruction: instruction?.trim() || undefined,
      };
      const data = await callAiStage('alternatives', payload);
      useProjectStore.getState().update((d) => {
        d.alternatives = data.alternatives;
        // Si había una alternativa elegida (alt-1…alt-4), se conserva la posición equivalente.
        if (d.selectedAlternativeId && !data.alternatives.some((a) => a.id === d.selectedAlternativeId)) {
          d.selectedAlternativeId = data.alternatives[0]?.id ?? null;
        }
        if (!d.meta.title.trim() || d.meta.title === 'Proyecto sin título') {
          const chosen = data.alternatives.find((a) => a.id === d.selectedAlternativeId) ?? data.alternatives[0];
          if (chosen) d.meta.title = chosen.title;
        }
        if (d.stage === 'brief') d.stage = 'alternatives';
      });
      return true;
    } catch (err) {
      setRegenError({ stage: 'alternatives', message: stageErrMessage(err) });
      return false;
    } finally {
      altRef.current = false;
      setAlternativesBusy(false);
    }
  }, []);

  const value = useMemo<BuildContextValue>(
    () => ({
      regenerating,
      regenError,
      clearRegenError,
      regenerate,
      resumeBuild,
      busy,
      alternativesBusy,
      generateAlternatives,
    }),
    [regenerating, regenError, clearRegenError, regenerate, resumeBuild, busy, alternativesBusy, generateAlternatives],
  );

  // Si cambia el proyecto cargado, se limpian estados locales de error.
  useEffect(() => {
    setRegenError(null);
  }, [projectId]);

  return <BuildContext.Provider value={value}>{children}</BuildContext.Provider>;
}
