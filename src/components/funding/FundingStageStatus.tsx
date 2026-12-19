'use client';

import { AlertCircle, RefreshCw, X } from 'lucide-react';
import { FUNDING_STAGES } from '@/lib/constants';
import { useCurrentProject } from '@/lib/store/projectStore';
import type { FundingStage } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { useFunding } from '@/components/workspace/FundingRunner';

/** Tarjeta de estado de una etapa de financiación: en curso o error con reintento. */
export function FundingStageStatus({ stage, hint }: { stage: FundingStage; hint?: string }) {
  const project = useCurrentProject();
  const { retryStage, busy, clearStageError } = useFunding();
  const st = project.funding.stages[stage];
  const def = FUNDING_STAGES.find((s) => s.id === stage);

  if (st.status === 'running') {
    return (
      <section className="card mb-6" role="status" aria-live="polite">
        <div className="card-body flex items-start gap-3">
          <span className="mt-0.5 text-accent">
            <Spinner />
          </span>
          <div className="min-w-0">
            <p className="text-[13.5px] font-medium">{def?.label ?? stage} en curso…</p>
            <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted">
              {hint ?? def?.description ?? 'La IA está trabajando con el expediente.'} Esto puede tardar hasta un par de minutos; el avance se guarda al terminar.
            </p>
          </div>
        </div>
      </section>
    );
  }

  if (st.status === 'error') {
    return (
      <section className="card mb-6" role="alert">
        <div className="card-body flex flex-col gap-3 sm:flex-row sm:items-start">
          <AlertCircle size={18} className="mt-0.5 shrink-0 text-negative" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px] font-medium">No se pudo completar {def?.label.toLowerCase() ?? stage}</p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
              {st.error || 'Ocurrió un error inesperado al consultar la IA.'}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Button variant="primary" size="sm" onClick={() => void retryStage(stage)} loading={busy}>
              {!busy ? <RefreshCw size={13} aria-hidden="true" /> : null}
              Reintentar
            </Button>
            <Button
              variant="ghost"
              size="sm"
              iconOnly
              aria-label="Descartar error"
              title="Descartar error"
              onClick={() => clearStageError(stage)}
            >
              <X size={14} aria-hidden="true" />
            </Button>
          </div>
        </div>
      </section>
    );
  }

  return null;
}
