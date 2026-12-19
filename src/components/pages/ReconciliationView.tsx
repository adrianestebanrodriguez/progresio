'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Copy, Sparkles } from 'lucide-react';
import { formatPct } from '@/lib/format';
import {
  effortTone,
  formatRunDate,
  gapTone,
  levelTone,
} from '@/lib/funding/display';
import { isReconciliationStale } from '@/lib/funding/hash';
import {
  improvementSectionHref,
  improvementSectionLabel,
} from '@/lib/funding/sections';
import { useCurrentProject } from '@/lib/store/projectStore';
import type { GapStatus } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pill } from '@/components/ui/Pill';
import { FundingStageStatus } from '@/components/funding/FundingStageStatus';
import { InfoNotice, StaleNotice } from '@/components/funding/Notices';
import { PageHeader } from '@/components/workspace/PageHeader';
import { fundingUnlocked, useFunding } from '@/components/workspace/FundingRunner';

const STATUS_LABEL: Record<GapStatus, string> = {
  cumple: 'Cumple',
  parcial: 'Parcial',
  'no cumple': 'No cumple',
  'sin evidencia': 'Sin evidencia',
};

export function ReconciliationView() {
  const project = useCurrentProject();
  const funding = project.funding;
  const reconciliation = funding.reconciliation;
  const base = `/proyecto/${project.id}`;
  const { busy, runningStage, runReconcile } = useFunding();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const unlocked = fundingUnlocked(project);
  const funderById = useMemo(
    () => new Map(funding.funders.map((f) => [f.id, f])),
    [funding.funders],
  );

  const stats = useMemo(() => {
    if (!reconciliation) return null;
    const gaps = reconciliation.byFunder.flatMap((bf) => bf.alignment);
    const counts: Record<GapStatus, number> = {
      cumple: 0,
      parcial: 0,
      'no cumple': 0,
      'sin evidencia': 0,
    };
    for (const g of gaps) counts[g.status] += 1;
    const total = gaps.length;
    const pending = total - counts.cumple;
    return { total, counts, pending, coverage: total > 0 ? counts.cumple / total : 0 };
  }, [reconciliation]);

  const stale = isReconciliationStale(project);

  const handleRunClick = () => {
    if (reconciliation) {
      setConfirmOpen(true);
      return;
    }
    void runReconcile();
  };

  const copySuggested = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      window.setTimeout(() => setCopied((current) => (current === key ? null : current)), 1800);
    } catch {
      // El navegador puede bloquear el portapapeles; el texto sigue visible para copiarlo a mano.
    }
  };

  if (!unlocked) {
    return (
      <div className="page">
        <PageHeader
          title="Conciliación del expediente"
          description="Módulo opcional de financiación: contrasta la tesis y los criterios de cada financiador con la evidencia del expediente."
        />
        <EmptyState
          title="Disponible cuando el expediente esté listo"
          description="La financiación es un módulo opcional posterior a la construcción del expediente. Primero completa las etapas del proyecto."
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
          title="Conciliación del expediente"
          description="Módulo opcional de financiación: contrasta la tesis y los criterios de cada financiador con la evidencia del expediente."
        />
        <EmptyState
          title="Primero genera el radar de financiadores"
          description="La conciliación necesita al menos un financiador con tesis y criterios. Búscalos en el radar y, si quieres más profundidad, ejecuta el análisis de tesis y criterios."
          action={
            <Link href={`${base}/financiadores`} className="btn btn-primary">
              Ir a financiadores
            </Link>
          }
        />
      </div>
    );
  }

  const thesesDone = funding.stages.theses.status === 'done';

  return (
    <div className="page">
      <PageHeader
        title="Conciliación del expediente"
        meta={
          reconciliation && stats ? (
            <>
              <Pill tone="accent">{reconciliation.byFunder.length} financiadores</Pill>
              <Pill>{stats.total} criterios</Pill>
              <Pill tone={stats.coverage >= 0.7 ? 'positive' : stats.coverage >= 0.4 ? 'warning' : 'negative'}>
                Cobertura {formatPct(stats.coverage, 0)}
              </Pill>
              <span className="text-[12.5px] text-muted">
                Actualizada el {formatRunDate(reconciliation.lastRunAt)}
              </span>
            </>
          ) : undefined
        }
        description="Contrasta la tesis y los criterios de evaluación de los financiadores del shortlist con la evidencia real del expediente. Cada brecha trae una mejora propuesta por sección: es una propuesta para revisión humana y nunca se aplica automáticamente."
        actions={
          <>
            {funding.dofa ? (
              <Link href={`${base}/dofa`} className="btn btn-secondary">
                Ver DOFA
              </Link>
            ) : null}
            <Button
              variant="primary"
              onClick={handleRunClick}
              loading={runningStage === 'reconcile'}
              disabled={busy}
            >
              {runningStage !== 'reconcile' ? <Sparkles size={14} aria-hidden="true" /> : null}
              {reconciliation ? 'Regenerar conciliación' : 'Conciliar con IA'}
            </Button>
          </>
        }
      />

      {stale && reconciliation ? (
        <StaleNotice>
          El expediente cambió después de esta conciliación. Regenera la conciliación para que la evidencia y las
          brechas reflejen la versión actual.
        </StaleNotice>
      ) : null}

      {!thesesDone ? (
        <InfoNotice className="mb-5">
          Aún no has ejecutado el análisis profundo de tesis y criterios. La conciliación usará los criterios
          actuales del radar.{' '}
          <Link href={`${base}/financiadores`} className="font-medium text-accent hover:underline">
            Analizar tesis y criterios en el radar
          </Link>
          . Puedes conciliar ahora y volver a ejecutar ambos después.
        </InfoNotice>
      ) : null}

      <FundingStageStatus
        stage="reconcile"
        hint="Contrastando cada criterio con la evidencia del expediente y proponiendo mejoras."
      />

      {!reconciliation ? (
        <EmptyState
          title="Aún no has conciliado el expediente"
          description="La IA evaluará cada criterio de los financiadores del shortlist (hasta 5) frente a tu expediente, marcará brechas y propondrá mejoras concretas con su sección. Tarda hasta un par de minutos."
        />
      ) : stats ? (
        <>
          <InfoNotice className="mb-5">
            <span className="font-medium text-text">Solo propuestas.</span> Las mejoras sugeridas no modifican el
            expediente. Copia el texto sugerido y edítalo en la sección enlazada cuando decidas adoptarlo.
          </InfoNotice>

          <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Cifras de la conciliación">
            <div className="tile">
              <p className="kpi-label">Cobertura de criterios</p>
              <p className="kpi-value mt-1">{formatPct(stats.coverage, 0)}</p>
              <p className="mt-1 text-[12px] leading-snug text-muted">
                {stats.counts.cumple} de {stats.total} criterios cumplen con evidencia
              </p>
            </div>
            <div className="tile">
              <p className="kpi-label">Brechas por cerrar</p>
              <p className="kpi-value mt-1">{stats.pending}</p>
              <p className="mt-1 text-[12px] leading-snug text-muted">
                {stats.counts.parcial} parciales · {stats.counts['no cumple']} no cumple ·{' '}
                {stats.counts['sin evidencia']} sin evidencia
              </p>
            </div>
            <div className="tile">
              <p className="kpi-label">Mejoras rápidas</p>
              <p className="kpi-value mt-1">{reconciliation.quickWins.length}</p>
              <p className="mt-1 text-[12px] leading-snug text-muted">
                Alto impacto y esfuerzo bajo o medio
              </p>
            </div>
            <div className="tile">
              <p className="kpi-label">Evidencia faltante</p>
              <p className="kpi-value mt-1">{reconciliation.missingEvidence.length}</p>
              <p className="mt-1 text-[12px] leading-snug text-muted">
                Soportes ausentes para postular
              </p>
            </div>
          </section>

          <div className="mb-6 grid gap-6 lg:grid-cols-2">
            <section className="card" aria-labelledby="quick-wins-title">
              <div className="card-head">
                <h2 id="quick-wins-title" className="section-title">
                  Mejoras rápidas
                </h2>
                <Pill tone="accent">{reconciliation.quickWins.length}</Pill>
              </div>
              {reconciliation.quickWins.length === 0 ? (
                <div className="card-body text-[13px] text-muted">Sin mejoras rápidas registradas.</div>
              ) : (
                <ul className="flex flex-col divide-y divide-rule">
                  {reconciliation.quickWins.map((w, i) => {
                    const names = w.funderIds
                      .map((id) => funderById.get(id)?.name)
                      .filter((n): n is string => Boolean(n));
                    return (
                      <li key={`${i}-${w.action}`} className="flex flex-col gap-2 px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Pill tone="accent">
                            {improvementSectionLabel(w.section)}
                          </Pill>
                          <Pill tone={levelTone(w.impact)}>Impacto {w.impact.toLowerCase()}</Pill>
                          <Pill tone={effortTone(w.effort)}>Esfuerzo {w.effort.toLowerCase()}</Pill>
                        </div>
                        <p className="text-[13px] leading-relaxed">{w.action}</p>
                        <p className="text-[12px] text-muted">
                          Sirve a: {names.length > 0 ? names.join(', ') : 'varios financiadores'}
                        </p>
                        <div>
                          <Link
                            href={improvementSectionHref(project.id, w.section)}
                            className="btn btn-ghost btn-sm -ml-2"
                          >
                            <ArrowRight size={13} aria-hidden="true" />
                            Ir a {improvementSectionLabel(w.section)}
                          </Link>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className="card" aria-labelledby="missing-evidence-title">
              <div className="card-head">
                <h2 id="missing-evidence-title" className="section-title">
                  Evidencia faltante
                </h2>
                <Pill tone="warning">{reconciliation.missingEvidence.length}</Pill>
              </div>
              {reconciliation.missingEvidence.length === 0 ? (
                <div className="card-body text-[13px] text-muted">Sin evidencias faltantes registradas.</div>
              ) : (
                <ol className="flex list-decimal flex-col gap-2 px-4 py-3 pl-8 pr-5 text-[13px] leading-relaxed">
                  {reconciliation.missingEvidence.map((item, i) => (
                    <li key={`${i}-${item}`}>{item}</li>
                  ))}
                </ol>
              )}
            </section>
          </div>

          <div className="flex flex-col gap-5">
            {reconciliation.byFunder.map((bf) => {
              const funder = funderById.get(bf.funderId);
              return (
                <section key={bf.funderId} className="card" aria-labelledby={`recon-${bf.funderId}`}>
                  <div className="card-head flex-wrap">
                    <div className="min-w-0">
                      <h2 id={`recon-${bf.funderId}`} className="section-title">
                        {funder?.name ?? 'Financiador'}
                      </h2>
                      {funder ? (
                        <p className="mt-0.5 text-[12px] text-muted">
                          {funder.type} · {[funder.country, funder.region].filter(Boolean).join(' · ')} · Estado{' '}
                          {funder.status}
                        </p>
                      ) : null}
                    </div>
                    {funder ? (
                      <Pill tone={funder.fit.eligible ? 'positive' : 'negative'}>{funder.fit.score}/100</Pill>
                    ) : null}
                  </div>
                  <div className="card-body flex flex-col gap-4">
                    <div>
                      <p className="label">Lectura frente a la tesis del financiador</p>
                      <p className="text-[13px] leading-relaxed">{bf.tailoredSummary}</p>
                    </div>

                    {bf.cofinancingNotes.length > 0 ? (
                      <div>
                        <p className="label">Cofinanciamiento y contrapartida</p>
                        <ul className="list-disc space-y-1 pl-4 text-[12.5px] leading-relaxed text-muted">
                          {bf.cofinancingNotes.map((n) => (
                            <li key={n}>{n}</li>
                          ))}
                        </ul>
                      </div>
                    ) : null}

                    <div className="flex flex-col gap-3">
                      {bf.alignment.map((gap) => {
                        const key = `${bf.funderId}-${gap.criterionId}`;
                        const imp = gap.improvement;
                        const hasImprovement = Boolean(imp.action || imp.suggestedText);
                        return (
                          <article key={key} className="rounded-md border border-border p-3.5">
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                              <div className="min-w-0">
                                <h3 className="text-[13.5px] font-semibold leading-snug">{gap.criterionLabel}</h3>
                                {gap.requirement ? (
                                  <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
                                    {gap.requirement}
                                  </p>
                                ) : null}
                              </div>
                              <div className="flex shrink-0 flex-wrap items-center gap-2">
                                <Pill tone={gapTone(gap.status)}>{STATUS_LABEL[gap.status]}</Pill>
                              </div>
                            </div>

                            <div className="mt-3 grid gap-3 sm:grid-cols-2">
                              <div>
                                <p className="label">Evidencia en el expediente</p>
                                <p className="text-[12.5px] leading-relaxed">{gap.projectEvidence}</p>
                              </div>
                              <div>
                                <p className="label">Brecha</p>
                                <p className="text-[12.5px] leading-relaxed">
                                  {gap.gap || 'Sin brecha: el criterio se cumple con la evidencia disponible.'}
                                </p>
                              </div>
                            </div>

                            {hasImprovement ? (
                              <div className="mt-3 rounded-md border border-border bg-raised px-3 py-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                                    Mejora propuesta · no aplicada
                                  </p>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <Pill tone={levelTone(imp.impact)}>Impacto {imp.impact.toLowerCase()}</Pill>
                                    <Pill tone={effortTone(imp.effort)}>Esfuerzo {imp.effort.toLowerCase()}</Pill>
                                  </div>
                                </div>
                                {imp.action ? (
                                  <p className="mt-1.5 text-[13px] font-medium leading-relaxed">{imp.action}</p>
                                ) : null}
                                {imp.suggestedText ? (
                                  <div className="mt-2 rounded-md border border-border bg-surface px-3 py-2">
                                    <div className="flex items-start justify-between gap-2">
                                      <p className="text-[12.5px] leading-relaxed">{imp.suggestedText}</p>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        className="shrink-0"
                                        onClick={() => void copySuggested(key, imp.suggestedText)}
                                        aria-label="Copiar texto sugerido"
                                      >
                                        {copied === key ? (
                                          <Check size={13} aria-hidden="true" />
                                        ) : (
                                          <Copy size={13} aria-hidden="true" />
                                        )}
                                        {copied === key ? 'Copiado' : 'Copiar'}
                                      </Button>
                                    </div>
                                  </div>
                                ) : null}
                                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                                  <span className="text-[12px] text-muted">
                                    Sección sugerida: {improvementSectionLabel(imp.section)}
                                  </span>
                                  <Link
                                    href={improvementSectionHref(project.id, imp.section)}
                                    className="btn btn-secondary btn-sm"
                                  >
                                    Abrir sección para editarla
                                    <ArrowRight size={13} aria-hidden="true" />
                                  </Link>
                                </div>
                              </div>
                            ) : null}
                          </article>
                        );
                      })}
                    </div>
                  </div>
                </section>
              );
            })}
          </div>
        </>
      ) : null}

      <ConfirmDialog
        open={confirmOpen}
        title="Regenerar la conciliación"
        description="Se reemplazará la conciliación actual y sus propuestas. La DOFA existente quedará marcada como anterior a esta conciliación hasta que la regeneres."
        confirmLabel="Regenerar conciliación"
        loading={busy}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          void runReconcile();
        }}
      />
    </div>
  );
}
