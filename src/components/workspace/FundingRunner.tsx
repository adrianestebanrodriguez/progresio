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
import { FUNDING_STAGES } from '@/lib/constants';
import { useProjectStore } from '@/lib/store/projectStore';
import {
  buildDofaPayload,
  buildFundersPayload,
  buildReconcilePayload,
  buildThesesPayload,
} from '@/lib/ai/payloads';
import { callAiStage } from '@/lib/ai/client';
import { applyFundingStage } from '@/lib/ai/apply';
import type { FundingMode, FundingStage, Project } from '@/lib/types';

interface FundingContextValue {
  /** Etapa de financiación en ejecución (null si ninguna). */
  runningStage: FundingStage | null;
  /** true mientras corre cualquier etapa de financiación. */
  busy: boolean;
  /** Último modo usado en el radar (para reintentos). */
  lastFundersMode: FundingMode;
  runFunders(mode: FundingMode, instruction?: string): Promise<boolean>;
  runTheses(instruction?: string): Promise<boolean>;
  runReconcile(instruction?: string): Promise<boolean>;
  runDofa(instruction?: string): Promise<boolean>;
  /** Reintenta la etapa con el mismo modo si es el radar. */
  retryStage(stage: FundingStage): Promise<boolean>;
  clearStageError(stage: FundingStage): void;
}

const FundingContext = createContext<FundingContextValue | null>(null);

export function useFunding(): FundingContextValue {
  const ctx = useContext(FundingContext);
  if (!ctx) throw new Error('useFunding debe usarse dentro de <FundingRunner>.');
  return ctx;
}

function errMessage(err: unknown): string {
  return err instanceof Error && err.message ? err.message : 'Ocurrió un error inesperado.';
}

export function fundingStageLabel(stage: FundingStage): string {
  return FUNDING_STAGES.find((s) => s.id === stage)?.short ?? stage;
}

export function FundingRunner({ children }: { children: ReactNode }) {
  const projectId = useProjectStore((s) => s.project?.id ?? null);
  const [runningStage, setRunningStage] = useState<FundingStage | null>(null);
  const busyRef = useRef(false);
  const lastModeRef = useRef<FundingMode>('catalog');
  const [lastFundersMode, setLastFundersMode] = useState<FundingMode>('catalog');

  const clearStageError = useCallback((stage: FundingStage) => {
    useProjectStore.getState().update((d) => {
      if (d.funding.stages[stage].status === 'error') {
        d.funding.stages[stage] = { status: 'idle' };
      }
    });
  }, []);

  const execute = useCallback(
    async (stage: FundingStage, mode: FundingMode | undefined, instruction?: string): Promise<boolean> => {
      if (busyRef.current) return false;
      busyRef.current = true;
      const current = useProjectStore.getState().project;
      let payload: unknown;
      try {
        if (!current) throw new Error('No hay un proyecto cargado.');
        if (stage === 'funders') {
          if (mode) {
            lastModeRef.current = mode;
            setLastFundersMode(mode);
          }
          payload = buildFundersPayload(current, mode ?? lastModeRef.current, instruction);
        } else if (stage === 'theses') {
          payload = buildThesesPayload(current, instruction);
        } else if (stage === 'reconcile') {
          payload = buildReconcilePayload(current, instruction);
        } else {
          payload = buildDofaPayload(current, instruction);
        }
      } catch (err) {
        busyRef.current = false;
        const message = errMessage(err);
        useProjectStore.getState().update((d) => {
          d.funding.stages[stage] = { status: 'error', error: message };
        });
        return false;
      }

      setRunningStage(stage);
      useProjectStore.getState().update((d) => {
        d.funding.stages[stage] = { status: 'running' };
      });
      try {
        const data = await callAiStage(stage, payload as never);
        useProjectStore.getState().update((d) => {
          applyFundingStage(d, stage, data as never);
          d.funding.stages[stage] = { status: 'done' };
        });
        return true;
      } catch (err) {
        const message = errMessage(err);
        useProjectStore.getState().update((d) => {
          d.funding.stages[stage] = { status: 'error', error: message };
        });
        return false;
      } finally {
        busyRef.current = false;
        setRunningStage(null);
      }
    },
    [],
  );

  const runFunders = useCallback(
    (mode: FundingMode, instruction?: string) => execute('funders', mode, instruction),
    [execute],
  );
  const runTheses = useCallback((instruction?: string) => execute('theses', undefined, instruction), [execute]);
  const runReconcile = useCallback(
    (instruction?: string) => execute('reconcile', undefined, instruction),
    [execute],
  );
  const runDofa = useCallback((instruction?: string) => execute('dofa', undefined, instruction), [execute]);
  const retryStage = useCallback(
    (stage: FundingStage) => execute(stage, stage === 'funders' ? lastModeRef.current : undefined),
    [execute],
  );

  useEffect(() => {
    if (!projectId) return;
    const loadedMode = useProjectStore.getState().project?.funding.research.mode;
    if (loadedMode) {
      lastModeRef.current = loadedMode;
      setLastFundersMode(loadedMode);
    }
  }, [projectId]);

  const value = useMemo<FundingContextValue>(
    () => ({
      runningStage,
      busy: runningStage !== null,
      lastFundersMode,
      runFunders,
      runTheses,
      runReconcile,
      runDofa,
      retryStage,
      clearStageError,
    }),
    [
      runningStage,
      lastFundersMode,
      runFunders,
      runTheses,
      runReconcile,
      runDofa,
      retryStage,
      clearStageError,
    ],
  );

  return <FundingContext.Provider value={value}>{children}</FundingContext.Provider>;
}

/** Bloquea el contenido si el módulo aún no está habilitado (expediente listo o radar existente). */
export function fundingUnlocked(project: Project): boolean {
  return project.stage === 'ready' || project.funding.funders.length > 0;
}
