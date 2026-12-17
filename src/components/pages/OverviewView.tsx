'use client';

import Link from 'next/link';
import {
  AlertCircle,
  Check,
  Circle,
  FileText,
  RefreshCw,
} from 'lucide-react';
import { BUILD_STAGES, CURRENCIES } from '@/lib/constants';
import { computeBudget, computeCoherence, computeSchedule } from '@/lib/budget';
import {
  formatDateLong,
  formatMoney,
  formatPct,
  monthRangeLabel,
} from '@/lib/format';
import { useCurrentProject, useProjectStore } from '@/lib/store/projectStore';
import { downloadProjectJson } from '@/lib/export/json';
import type { BuildStage, Currency } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Field } from '@/components/ui/Field';
import { Pill } from '@/components/ui/Pill';
import { Spinner } from '@/components/ui/Spinner';
import { StringListEditor } from '@/components/ui/StringListEditor';
import { PageHeader } from '@/components/workspace/PageHeader';
import { RegenerateButton } from '@/components/workspace/RegenerateButton';
import { useBuild } from '@/components/workspace/BuildRunner';
import { cn } from '@/lib/cn';

function StageIcon({ stage }: { stage: BuildStage }) {
  const project = useCurrentProject();
  const st = project.build.stages[stage];
  const isCurrent = project.build.currentStage === stage;
  if (st.status === 'done') {
    return (
      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--accent)_10%,white)] text-accent">
        <Check size={13} aria-hidden="true" />
      </span>
    );
  }
  if (st.status === 'running' || (isCurrent && project.build.status === 'running')) {
    return (
      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center text-accent">
        <Spinner />
      </span>
    );
  }
  if (st.status === 'error') {
    return (
      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center text-negative">
        <AlertCircle size={16} aria-hidden="true" />
      </span>
    );
  }
  return (
    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center text-[var(--control)]">
      <Circle size={13} aria-hidden="true" />
    </span>
  );
}

export function OverviewView() {
  const project = useCurrentProject();
  const { busy, resumeBuild } = useBuild();

  const budget = computeBudget({
    activities: project.activities,
    components: project.logframe?.components ?? [],
    contingencyPct: project.budgetSettings.contingencyPct,
    startDate: project.meta.startDate,
  });
  const schedule = computeSchedule(project.activities, project.meta.startDate);
  const checks = computeCoherence(project);
  const okCount = checks.filter((c) => c.ok).length;
  const hasAnyData =
    project.stakeholders.length > 0 ||
    project.activities.length > 0 ||
    Boolean(project.logframe) ||
    Boolean(project.summary);

  const stage = project.stage;
  const building = stage === 'building';
  const doneStages = BUILD_STAGES.filter((s) => project.build.stages[s.id].status === 'done').length;
  const failedStage = BUILD_STAGES.find((s) => project.build.stages[s.id].status === 'error');
  const failedMessage = failedStage ? project.build.stages[failedStage.id].error : undefined;
  const base = `/proyecto/${project.id}`;

  const update = (recipe: (draft: typeof project) => void) => {
    useProjectStore.getState().update(recipe);
  };

  return (
    <div className="page">
      <PageHeader
        title="Resumen del expediente"
        meta={
          <>
            <Pill tone={stage === 'ready' ? 'positive' : building ? 'accent' : 'warning'}>
              {stage === 'ready'
                ? 'Expediente completo'
                : building
                  ? 'Construcción en curso'
                  : stage === 'alternatives'
                    ? 'Pendiente elegir alternativa'
                    : 'Brief inicial'}
            </Pill>
            <span className="text-[12.5px] text-muted">{project.meta.title}</span>
          </>
        }
        description="Estado general del proyecto, cifras clave y chequeo de coherencia metodológica. Todo lo que veas aquí se actualiza a medida que editas las secciones."
        actions={
          <>
            {hasAnyData || stage === 'alternatives' ? (
              <Button variant="ghost" onClick={() => downloadProjectJson(project)} title="Descargar respaldo JSON">
                Respaldo JSON
              </Button>
            ) : null}
            {stage === 'ready' ? (
              <>
                <a href={`/api/proyectos/${project.id}/excel`} className="btn btn-secondary">
                  Exportar Excel
                </a>
                <Link href={`${base}/informe`} className="btn btn-primary">
                  <FileText size={15} aria-hidden="true" />
                  Ver informe
                </Link>
              </>
            ) : null}
          </>
        }
      />

      {stage === 'brief' && project.alternatives.length === 0 ? (
        <EmptyState
          title="Este proyecto aún no tiene alternativas"
          description="La IA propondrá cuatro alternativas distintas y novedosas a partir del brief. Elige una para iniciar la construcción del expediente."
          action={
            <Link href={`${base}/alternativas`} className="btn btn-primary">
              Ir a alternativas
            </Link>
          }
        />
      ) : null}

      {building ? (
        <section className="card mb-6" aria-labelledby="build-title">
          <div className="card-body">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 id="build-title" className="section-title">
                  {project.build.status === 'error'
                    ? 'La construcción se detuvo'
                    : project.build.status === 'done'
                      ? 'Expediente construido'
                      : 'Construyendo el expediente'}
                </h2>
                <p className="mt-1 text-[13px] text-muted">
                  {project.build.status === 'error'
                    ? failedMessage ||
                      'La construcción se interrumpió antes de terminar. Puedes reanudarla desde la etapa pendiente sin perder lo ya generado.'
                    : 'La IA está redactando cada sección. Puedes seguir navegando: el avance se guarda etapa por etapa.'}
                </p>
              </div>
              {project.build.status === 'error' ? (
                <Button variant="primary" onClick={resumeBuild} disabled={busy}>
                  <RefreshCw size={14} aria-hidden="true" />
                  Reanudar construcción
                </Button>
              ) : null}
            </div>

            <div className="mt-4 flex items-center gap-3">
              <div className="progress-track flex-1" role="progressbar" aria-valuemin={0} aria-valuemax={BUILD_STAGES.length} aria-valuenow={doneStages} aria-label="Avance de la construcción">
                <div className="progress-fill" style={{ width: `${(doneStages / BUILD_STAGES.length) * 100}%` }} />
              </div>
              <span className="text-[12px] text-muted tabular">
                {doneStages} de {BUILD_STAGES.length} etapas
              </span>
            </div>

            <ol className="mt-4 flex flex-col divide-y divide-rule border-t border-rule">
              {BUILD_STAGES.map((def) => {
                const st = project.build.stages[def.id];
                const isCurrent = project.build.currentStage === def.id;
                return (
                  <li key={def.id} className="flex items-start gap-3 py-2.5">
                    <StageIcon stage={def.id} />
                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          'text-[13.5px] leading-snug',
                          st.status === 'done' ? 'text-muted' : 'font-medium',
                        )}
                      >
                        {def.label}
                        {st.status === 'running' || (isCurrent && project.build.status === 'running') ? (
                          <span className="ml-2 text-[12px] font-normal text-accent">Generando…</span>
                        ) : null}
                      </p>
                      {st.status !== 'done' && st.status !== 'running' ? (
                        <p className="mt-0.5 text-[12px] leading-relaxed text-muted">
                          {st.status === 'error' ? st.error || def.description : isCurrent ? 'Siguiente etapa.' : def.description}
                        </p>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>
      ) : null}

      {hasAnyData || stage === 'ready' ? (
        <>
          <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Cifras clave">
            <div className="tile">
              <p className="kpi-label">Presupuesto total</p>
              <p className="kpi-value mt-1">{formatMoney(budget.total, project.meta.currency)}</p>
              <p className="mt-1 text-[12px] leading-snug text-muted">
                Incluye {formatMoney(budget.contingency, project.meta.currency)} de imprevistos ({budget.contingencyPct} %)
              </p>
            </div>
            <div className="tile">
              <p className="kpi-label">Duración</p>
              <p className="kpi-value mt-1">
                {project.activities.length > 0 ? `${schedule.totalMonths} meses` : '—'}
              </p>
              <p className="mt-1 text-[12px] leading-snug text-muted">
                {project.activities.length > 0
                  ? monthRangeLabel(project.meta.startDate, schedule.totalMonths)
                  : 'Se calcula con las actividades'}
              </p>
            </div>
            <div className="tile">
              <p className="kpi-label">Componentes</p>
              <p className="kpi-value mt-1">{project.logframe?.components.length ?? 0}</p>
              <p className="mt-1 text-[12px] leading-snug text-muted">
                {project.activities.length} actividades · {budget.itemCount} partidas
              </p>
            </div>
            <div className="tile">
              <p className="kpi-label">Coherencia</p>
              <p className="kpi-value mt-1">
                {okCount}/{checks.length}
              </p>
              <p className="mt-1 text-[12px] leading-snug text-muted">
                {okCount === checks.length
                  ? 'Todas las verificaciones en orden'
                  : `${formatPct((checks.length - okCount) / checks.length, 0)} por revisar`}
              </p>
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
            <div className="flex min-w-0 flex-col gap-6">
              <section className="card" aria-labelledby="summary-title">
                <div className="card-head">
                  <h2 id="summary-title" className="section-title">
                    Resumen ejecutivo
                  </h2>
                  <RegenerateButton stage="summary" sectionLabel="el resumen ejecutivo" size="sm" />
                </div>
                {project.summary ? (
                  <div className="card-body flex flex-col gap-4">
                    <Field label="Planteamiento del problema" htmlFor="sum-problem">
                      <textarea
                        id="sum-problem"
                        className="textarea"
                        value={project.summary.problemStatement}
                        onChange={(e) =>
                          update((d) => {
                            if (d.summary) d.summary.problemStatement = e.target.value;
                          })
                        }
                      />
                    </Field>
                    <Field label="Justificación" htmlFor="sum-justification">
                      <textarea
                        id="sum-justification"
                        className="textarea"
                        value={project.summary.justification}
                        onChange={(e) =>
                          update((d) => {
                            if (d.summary) d.summary.justification = e.target.value;
                          })
                        }
                      />
                    </Field>
                    <Field label="Objetivo general" htmlFor="sum-objective">
                      <textarea
                        id="sum-objective"
                        className="textarea min-h-[60px]"
                        value={project.summary.generalObjective}
                        onChange={(e) =>
                          update((d) => {
                            if (d.summary) d.summary.generalObjective = e.target.value;
                          })
                        }
                      />
                    </Field>
                    <div>
                      <p className="label">Resultados esperados</p>
                      <StringListEditor
                        value={project.summary.expectedResults}
                        numbered
                        ariaLabel="Resultado esperado"
                        placeholder="Resultado esperado"
                        addLabel="Agregar resultado"
                        onChange={(next) =>
                          update((d) => {
                            if (d.summary) d.summary.expectedResults = next;
                          })
                        }
                      />
                    </div>
                    <Field label="Sostenibilidad" htmlFor="sum-sustainability">
                      <textarea
                        id="sum-sustainability"
                        className="textarea"
                        value={project.summary.sustainability}
                        onChange={(e) =>
                          update((d) => {
                            if (d.summary) d.summary.sustainability = e.target.value;
                          })
                        }
                      />
                    </Field>
                    <div>
                      <p className="label">Riesgos y medidas de mitigación</p>
                      <StringListEditor
                        value={project.summary.risks}
                        ariaLabel="Riesgo"
                        placeholder="Riesgo: …; mitigación: …"
                        addLabel="Agregar riesgo"
                        onChange={(next) =>
                          update((d) => {
                            if (d.summary) d.summary.risks = next;
                          })
                        }
                      />
                    </div>
                  </div>
                ) : (
                  <div className="card-body text-[13px] leading-relaxed text-muted">
                    {building
                      ? 'El resumen ejecutivo se redacta en la última etapa de la construcción.'
                      : 'Aún no hay resumen ejecutivo. Puedes generarlo con IA cuando tengas alternativas, componentes, actividades y presupuesto.'}
                  </div>
                )}
              </section>

              <section className="card" aria-labelledby="meta-title">
                <div className="card-head">
                  <h2 id="meta-title" className="section-title">
                    Datos del proyecto
                  </h2>
                </div>
                <div className="card-body grid gap-4 sm:grid-cols-2">
                  <Field label="Título" htmlFor="meta-title-input" className="sm:col-span-2">
                    <input
                      id="meta-title-input"
                      className="input"
                      value={project.meta.title}
                      maxLength={140}
                      onChange={(e) =>
                        update((d) => {
                          d.meta.title = e.target.value;
                        })
                      }
                    />
                  </Field>
                  <Field label="Ubicación" htmlFor="meta-location">
                    <input
                      id="meta-location"
                      className="input"
                      value={project.meta.location}
                      placeholder="Municipio, departamento, zona"
                      onChange={(e) =>
                        update((d) => {
                          d.meta.location = e.target.value;
                        })
                      }
                    />
                  </Field>
                  <Field label="Población objetivo" htmlFor="meta-population">
                    <input
                      id="meta-population"
                      className="input"
                      value={project.meta.population}
                      placeholder="Quiénes son y cuántos"
                      onChange={(e) =>
                        update((d) => {
                          d.meta.population = e.target.value;
                        })
                      }
                    />
                  </Field>
                  <Field label="Organización ejecutora" htmlFor="meta-org" optional>
                    <input
                      id="meta-org"
                      className="input"
                      value={project.meta.organization}
                      placeholder="Entidad o colectivo que lidera"
                      onChange={(e) =>
                        update((d) => {
                          d.meta.organization = e.target.value;
                        })
                      }
                    />
                  </Field>
                  <Field label="Sector" htmlFor="meta-sector" optional>
                    <input
                      id="meta-sector"
                      className="input"
                      value={project.meta.sector}
                      placeholder="Salud, educación, agricultura…"
                      onChange={(e) =>
                        update((d) => {
                          d.meta.sector = e.target.value;
                        })
                      }
                    />
                  </Field>
                  <Field label="Moneda" htmlFor="meta-currency" hint="Cambia solo los símbolos; los valores no se convierten.">
                    <select
                      id="meta-currency"
                      className="select"
                      value={project.meta.currency}
                      onChange={(e) =>
                        update((d) => {
                          d.meta.currency = e.target.value as Currency;
                        })
                      }
                    >
                      {CURRENCIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Inicio del cronograma" htmlFor="meta-start" hint="Primer mes de ejecución.">
                    <input
                      id="meta-start"
                      type="month"
                      className="input"
                      value={project.meta.startDate.slice(0, 7)}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (/^\d{4}-\d{2}$/.test(v)) {
                          update((d) => {
                            d.meta.startDate = `${v}-01`;
                          });
                        }
                      }}
                    />
                  </Field>
                </div>
              </section>
            </div>

            <div className="flex min-w-0 flex-col gap-6">
              <section className="card" aria-labelledby="coherence-title">
                <div className="card-head">
                  <h2 id="coherence-title" className="section-title">
                    Chequeo de coherencia
                  </h2>
                  <Pill tone={okCount === checks.length ? 'positive' : 'warning'} large>
                    {okCount} de {checks.length}
                  </Pill>
                </div>
                <ul className="flex flex-col divide-y divide-rule">
                  {checks.map((c) => (
                    <li key={c.id} className="flex items-start gap-2.5 px-4 py-2.5">
                      {c.ok ? (
                        <Check size={15} className="mt-0.5 shrink-0 text-positive" aria-hidden="true" />
                      ) : (
                        <Circle size={13} className="mt-1 shrink-0 text-[var(--control)]" aria-hidden="true" />
                      )}
                      <div className="min-w-0">
                        <p className={cn('text-[13px] leading-snug', c.ok ? 'text-text' : 'text-muted')}>
                          <span className="sr-only">{c.ok ? 'Cumple: ' : 'Por revisar: '}</span>
                          {c.label}
                        </p>
                        <p className="mt-0.5 text-[12px] leading-snug text-muted">{c.detail}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="card" aria-labelledby="facts-title">
                <div className="card-head">
                  <h2 id="facts-title" className="section-title">
                    Ficha rápida
                  </h2>
                </div>
                <dl className="card-body grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[13px]">
                  <dt className="text-muted">Inicio</dt>
                  <dd>{formatDateLong(project.meta.startDate)}</dd>
                  <dt className="text-muted">Fin estimado</dt>
                  <dd>
                    {project.activities.length > 0
                      ? formatDateLong(schedule.months[schedule.months.length - 1].key + '-01')
                      : '—'}
                  </dd>
                  <dt className="text-muted">Alternativa</dt>
                  <dd className="min-w-0">
                    {project.alternatives.find((a) => a.id === project.selectedAlternativeId)?.title ??
                      'Sin elegir'}
                  </dd>
                  <dt className="text-muted">Subtotal</dt>
                  <dd className="tabular">{formatMoney(budget.subtotal, project.meta.currency)}</dd>
                  <dt className="text-muted">Imprevistos</dt>
                  <dd className="tabular">{formatMoney(budget.contingency, project.meta.currency)}</dd>
                  <dt className="text-muted">Total</dt>
                  <dd className="font-medium tabular">{formatMoney(budget.total, project.meta.currency)}</dd>
                </dl>
              </section>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
