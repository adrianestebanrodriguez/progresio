'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, RefreshCw, Sparkles } from 'lucide-react';
import { cn } from '@/lib/cn';
import { dofaPriorityTone, formatRunDate } from '@/lib/funding/display';
import { isDofaOlderThanReconciliation, isDofaStale } from '@/lib/funding/dofa';
import { useCurrentProject } from '@/lib/store/projectStore';
import type { Dofa, DofaHorizon, DofaItem, DofaStrategyType } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pill } from '@/components/ui/Pill';
import { RegenerateDialog } from '@/components/ui/RegenerateDialog';
import { FundingStageStatus } from '@/components/funding/FundingStageStatus';
import { InfoNotice, StaleNotice } from '@/components/funding/Notices';
import { PageHeader } from '@/components/workspace/PageHeader';
import { fundingUnlocked, useFunding } from '@/components/workspace/FundingRunner';

const QUADRANTS: Array<{
  key: keyof Pick<Dofa, 'strengths' | 'weaknesses' | 'opportunities' | 'threats'>;
  code: 'F' | 'D' | 'O' | 'A';
  label: string;
  hint: string;
  className: string;
}> = [
  {
    key: 'strengths',
    code: 'F',
    label: 'Fortalezas',
    hint: 'Capacidades y atributos internos del expediente.',
    className: 'dofa-cell dofa-cell-f',
  },
  {
    key: 'weaknesses',
    code: 'D',
    label: 'Debilidades',
    hint: 'Brechas internas frente a criterios de financiación.',
    className: 'dofa-cell dofa-cell-d',
  },
  {
    key: 'opportunities',
    code: 'O',
    label: 'Oportunidades',
    hint: 'Fondos, convocatorias y ventanas externas.',
    className: 'dofa-cell dofa-cell-o',
  },
  {
    key: 'threats',
    code: 'A',
    label: 'Amenazas',
    hint: 'Riesgos y barreras externas para acceder al financiamiento.',
    className: 'dofa-cell dofa-cell-a',
  },
];

const STRATEGY_META: Record<DofaStrategyType, { label: string; hint: string }> = {
  FO: { label: 'FO · Fortalezas + Oportunidades', hint: 'Ofensivas: usar fortalezas para aprovechar oportunidades.' },
  FA: { label: 'FA · Fortalezas + Amenazas', hint: 'Defensivas: usar fortalezas para neutralizar amenazas.' },
  DO: { label: 'DO · Debilidades + Oportunidades', hint: 'Reorientación: superar debilidades para aprovechar oportunidades.' },
  DA: { label: 'DA · Debilidades + Amenazas', hint: 'Supervivencia: reducir debilidades y evitar amenazas.' },
};

const STRATEGY_ORDER: DofaStrategyType[] = ['FO', 'FA', 'DO', 'DA'];
const HORIZONS: DofaHorizon[] = ['30 días', '60 días', '90 días'];

function DofaItemRow({ item }: { item: DofaItem }) {
  return (
    <li className="rounded-md border border-border bg-surface px-3 py-2.5">
      <p className="text-[13px] font-medium leading-snug">{item.statement}</p>
      {item.evidence ? (
        <p className="mt-1 text-[12.5px] leading-relaxed">
          <span className="text-muted">Evidencia:</span> {item.evidence}
        </p>
      ) : null}
      {item.action ? (
        <p className="mt-1 text-[12.5px] leading-relaxed">
          <span className="text-muted">Acción sugerida:</span> {item.action}
        </p>
      ) : null}
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <Pill tone={dofaPriorityTone(item.priority)}>Prioridad {item.priority.toLowerCase()}</Pill>
        {item.source ? <span className="text-[11.5px] text-muted">Fuente: {item.source}</span> : null}
      </div>
    </li>
  );
}

export function DofaView() {
  const project = useCurrentProject();
  const funding = project.funding;
  const dofa = funding.dofa;
  const base = `/proyecto/${project.id}`;
  const { busy, runningStage, runDofa } = useFunding();
  const [dialogOpen, setDialogOpen] = useState(false);

  const unlocked = fundingUnlocked(project);

  if (!unlocked) {
    return (
      <div className="page">
        <PageHeader
          title="DOFA de financiación"
          description="Módulo opcional de financiación: sintetiza fortalezas, debilidades, oportunidades y amenazas del expediente frente al financiamiento."
        />
        <EmptyState
          title="Disponible cuando el expediente esté listo"
          description="La financiación es un módulo opcional posterior a la construcción del expediente. Primero completa las etapas del proyecto; después podrás generar la DOFA con IA."
          action={
            <Link href={base} className="btn btn-primary">
              Ver resumen del expediente
            </Link>
          }
        />
      </div>
    );
  }

  if (funding.funders.length === 0) {
    return (
      <div className="page">
        <PageHeader
          title="DOFA de financiación"
          description="Módulo opcional de financiación: sintetiza fortalezas, debilidades, oportunidades y amenazas del expediente frente al financiamiento."
        />
        <EmptyState
          title="Primero genera el radar de financiadores"
          description="La DOFA se construye a partir de los financiadores del shortlist, sus tesis y la conciliación del expediente. Empieza por el radar."
          action={
            <Link href={`${base}/financiadores`} className="btn btn-primary">
              Ir a financiadores
            </Link>
          }
        />
      </div>
    );
  }

  const stale = isDofaStale(project);
  const olderThanReconciliation = isDofaOlderThanReconciliation(project);
  const hasReconciliation = Boolean(funding.reconciliation);

  const allQuadrants = dofa
    ? QUADRANTS.reduce((sum, q) => sum + dofa[q.key].length, 0)
    : 0;
  const strategyCount = dofa ? dofa.strategies.length : 0;

  const handleRunClick = () => {
    if (dofa) {
      setDialogOpen(true);
      return;
    }
    void runDofa();
  };

  return (
    <div className="page">
      <PageHeader
        title="DOFA de financiación"
        meta={
          dofa ? (
            <>
              <Pill tone="accent">{strategyCount} estrategias</Pill>
              <Pill>{allQuadrants} observaciones</Pill>
              {dofa.lastRunAt ? (
                <span className="text-[12.5px] text-muted">
                  Generada el {formatRunDate(dofa.lastRunAt)}
                </span>
              ) : null}
            </>
          ) : undefined
        }
        description="Diagnóstico cruzado del expediente y del radar de financiadores: fortalezas, debilidades, oportunidades y amenazas, con estrategias FO/FA/DO/DA y plan de acción a 30, 60 y 90 días. Es un insumo para el analista, no una decisión automática."
        actions={
          <>
            <Link href={`${base}/conciliacion`} className="btn btn-secondary">
              Ver conciliación
            </Link>
            <Button
              variant="primary"
              onClick={handleRunClick}
              loading={runningStage === 'dofa'}
              disabled={busy}
            >
              {runningStage !== 'dofa' ? <Sparkles size={14} aria-hidden="true" /> : null}
              {dofa ? 'Regenerar DOFA' : 'Generar DOFA'}
            </Button>
          </>
        }
      />

      {olderThanReconciliation ? (
        <StaleNotice href={`${base}/conciliacion`} linkLabel="Revisar conciliación">
          La conciliación se actualizó después de esta DOFA. Regenera la DOFA para que las estrategias reflejen
          las brechas y propuestas vigentes.
        </StaleNotice>
      ) : stale ? (
        <StaleNotice>
          El expediente cambió después de esta DOFA. Regenera la DOFA para que refleje la versión actual.
        </StaleNotice>
      ) : null}

      {!hasReconciliation ? (
        <InfoNotice className="mb-5" tone="warning">
          Aún no has conciliado el expediente con los financiadores.{' '}
          <Link href={`${base}/conciliacion`} className="font-medium text-accent hover:underline">
            Ejecutar la conciliación
          </Link>{' '}
          mejora la DOFA; puedes generarla ahora con los criterios del radar.
        </InfoNotice>
      ) : null}

      <FundingStageStatus
        stage="dofa"
        hint="Cruzando fortalezas, debilidades, oportunidades y amenazas del expediente y el radar."
      />

      {!dofa ? (
        <EmptyState
          title="Aún no has generado la DOFA"
          description="La IA sintetiza la evidencia del expediente y de los financiadores del shortlist (hasta 5) en una matriz DOFA, estrategias cruzadas y un plan de acción. Tarda hasta un par de minutos."
        />
      ) : (
        <>
          <InfoNotice className="mb-6">
            <span className="font-medium text-text">Insumo para el analista.</span> Cada observación cita su
            evidencia o fuente; las acciones y el plan son recomendaciones que requieren revisión humana antes de
            ejecutarse.
          </InfoNotice>

          <section className="dofa-grid mb-6" aria-label="Matriz DOFA">
            {QUADRANTS.map((q) => {
              const items = dofa[q.key];
              return (
                <div key={q.key} className={q.className}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                        {q.code} · {q.label}
                      </p>
                      <p className="mt-0.5 text-[12px] leading-snug text-muted">{q.hint}</p>
                    </div>
                    <span className="dofa-code" aria-hidden="true">
                      {q.code}
                    </span>
                  </div>
                  {items.length === 0 ? (
                    <p className="mt-3 text-[12.5px] text-muted">Sin observaciones registradas.</p>
                  ) : (
                    <ul className="mt-3 flex flex-col gap-2">
                      {items.map((item) => (
                        <DofaItemRow key={item.id} item={item} />
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </section>

          <section className="mb-6" aria-labelledby="dofa-strategies-title">
            <div className="mb-3">
              <h2 id="dofa-strategies-title" className="section-title">
                Estrategias cruzadas
              </h2>
              <p className="mt-1 text-[13px] leading-relaxed text-muted">
                Lectura combinada de los cuatro cuadrantes para priorizar el relacionamiento y la preparación de
                propuestas.
              </p>
            </div>
            {dofa.strategies.length === 0 ? (
              <EmptyState title="Sin estrategias registradas" description="Regenera la DOFA para obtener estrategias cruzadas." />
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {STRATEGY_ORDER.map((type) => {
                  const list = dofa.strategies.filter((s) => s.type === type);
                  if (list.length === 0) return null;
                  const meta = STRATEGY_META[type];
                  return (
                    <section key={type} className="card">
                      <div className="card-head">
                        <div className="min-w-0">
                          <h3 className="section-title">{meta.label}</h3>
                          <p className="mt-0.5 text-[12px] leading-snug text-muted">{meta.hint}</p>
                        </div>
                        <Pill tone="accent">{list.length}</Pill>
                      </div>
                      <div className="card-body flex flex-col gap-3">
                        {list.map((s, i) => (
                          <div key={`${type}-${i}`} className={i > 0 ? 'border-t border-rule pt-3' : undefined}>
                            <p className="text-[13px] font-medium leading-relaxed">{s.statement}</p>
                            {s.actions.length > 0 ? (
                              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[12.5px] leading-relaxed text-muted">
                                {s.actions.map((a) => (
                                  <li key={a}>{a}</li>
                                ))}
                              </ul>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    </section>
                  );
                })}
              </div>
            )}
          </section>

          <section className="mb-6" aria-labelledby="dofa-plan-title">
            <div className="mb-3">
              <h2 id="dofa-plan-title" className="section-title">
                Plan de acción 30 / 60 / 90 días
              </h2>
              <p className="mt-1 text-[13px] leading-relaxed text-muted">
                Acciones concretas para el equipo del proyecto, con responsable sugerido y resultado esperado.
              </p>
            </div>
            {dofa.plan.length === 0 ? (
              <EmptyState title="Sin plan registrado" description="Regenera la DOFA para obtener el plan de acción." />
            ) : (
              <div className="grid gap-3 md:grid-cols-3">
                {HORIZONS.map((horizon) => {
                  const items = dofa.plan.filter((p) => p.horizon === horizon);
                  if (items.length === 0) return null;
                  return (
                    <section key={horizon} className="card">
                      <div className="card-head">
                        <h3 className="section-title">{horizon}</h3>
                        <Pill>{items.length}</Pill>
                      </div>
                      <div className="card-body flex flex-col gap-3">
                        {items.map((p, i) => (
                          <div key={`${horizon}-${i}`} className={i > 0 ? 'border-t border-rule pt-3' : undefined}>
                            <p className="text-[13px] font-medium leading-snug">{p.action}</p>
                            {p.owner ? (
                              <p className="mt-1 text-[12px] leading-relaxed text-muted">
                                <span className="font-medium text-text">Responsable sugerido:</span> {p.owner}
                              </p>
                            ) : null}
                            {p.result ? (
                              <p className="mt-0.5 text-[12px] leading-relaxed text-muted">
                                <span className="font-medium text-text">Resultado:</span> {p.result}
                              </p>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    </section>
                  );
                })}
              </div>
            )}
          </section>

          {dofa.openQuestions.length > 0 ? (
            <section className="card mb-6" aria-labelledby="dofa-questions-title">
              <div className="card-head">
                <h2 id="dofa-questions-title" className="section-title">
                  Preguntas abiertas para el analista
                </h2>
                <Pill tone="warning">{dofa.openQuestions.length}</Pill>
              </div>
              <div className="card-body">
                <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-[13px] leading-relaxed">
                  {dofa.openQuestions.map((q, i) => (
                    <li key={`${i}-${q}`}>{q}</li>
                  ))}
                </ol>
              </div>
            </section>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            <Link href={`${base}/financiacion/informe`} className="btn btn-secondary">
              Ver dossier de financiación
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <Button variant="secondary" onClick={() => setDialogOpen(true)} disabled={busy}>
              <RefreshCw size={14} aria-hidden="true" />
              Regenerar con indicación
            </Button>
          </div>
        </>
      )}

      <RegenerateDialog
        open={dialogOpen}
        sectionLabel="DOFA de financiación"
        loading={busy}
        onClose={() => setDialogOpen(false)}
        onConfirm={(instruction) => {
          setDialogOpen(false);
          void runDofa(instruction || undefined);
        }}
      />
    </div>
  );
}
