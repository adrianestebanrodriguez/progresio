'use client';

import type { ReactNode } from 'react';
import { useParams } from 'next/navigation';
import { ArrowLeft, Download, FileText, Printer } from 'lucide-react';
import {
  dofaPriorityTone,
  fitTone,
  formatRunDate,
  formatTicket,
  gapTone,
  sourceHost,
  statusTone,
} from '@/lib/funding/display';
import { FIT_DIMENSION_BY_ID } from '@/lib/funding/score';
import { improvementSectionLabel } from '@/lib/funding/sections';
import { formatPct } from '@/lib/format';
import { downloadFundingMarkdown } from '@/lib/export/fundingMarkdown';
import { downloadProjectJson } from '@/lib/export/json';
import { useCurrentProject } from '@/lib/store/projectStore';
import type { DofaItem, Funder, GapStatus, Project } from '@/lib/types';
import { ProjectProvider } from '@/components/workspace/ProjectProvider';
import { Logo } from '@/components/ui/Logo';

const GAP_LABEL: Record<GapStatus, string> = {
  cumple: 'Cumple',
  parcial: 'Parcial',
  'no cumple': 'No cumple',
  'sin evidencia': 'Sin evidencia',
};

function Section({
  num,
  title,
  children,
  breakBefore = false,
}: {
  num: string;
  title: string;
  children: ReactNode;
  breakBefore?: boolean;
}) {
  return (
    <section className={`report-section ${breakBefore ? 'report-break' : ''}`} aria-label={title}>
      <div className="report-section-head">
        <span className="report-num">{num}</span>
        <h2 className="report-h2">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="report-empty">{text}</p>;
}

function listOrDash(items: string[]): ReactNode {
  const clean = items.map((t) => t.trim()).filter(Boolean);
  if (clean.length === 0) return <span className="text-muted">Sin dato en la fuente</span>;
  return clean.join(' · ');
}

function reportDate(iso: string): string {
  const today = iso.slice(0, 10);
  const [y, m, d] = today.split('-').map(Number);
  if (!y || !m || !d) return today;
  const months = [
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
  ];
  return `${d} de ${months[m - 1]} de ${y}`;
}

function DofaReportColumn({ title, code, items }: { title: string; code: string; items: DofaItem[] }) {
  return (
    <div className="dofa-report-cell">
      <p className="report-label">
        {code} · {title}
      </p>
      {items.length === 0 ? (
        <p className="text-[11px] text-muted">Sin observaciones registradas.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((item) => (
            <li key={item.id} className="border-t border-rule pt-1.5 first:border-t-0 first:pt-0">
              <p className="text-[11.5px] font-medium leading-snug">{item.statement}</p>
              {item.evidence ? (
                <p className="mt-0.5 text-[10.5px] leading-snug text-muted">Evidencia: {item.evidence}</p>
              ) : null}
              {item.action ? (
                <p className="mt-0.5 text-[10.5px] leading-snug">
                  <span className="text-muted">Acción:</span> {item.action}
                </p>
              ) : null}
              <p className="mt-0.5 text-[10px] text-muted">
                Prioridad {item.priority.toLowerCase()}
                {item.source ? ` · Fuente: ${item.source}` : ''}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function FunderReportProfile({ funder: f, rank }: { funder: Funder; rank: number }) {
  return (
    <div className="report-block break-inside-avoid">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="report-h3">
            <span className="report-num mr-1.5">#{rank}</span>
            {f.name}
          </h3>
          <p className="mt-0.5 text-[10.5px] text-muted">
            {f.type} · {[f.country, f.region].filter(Boolean).join(' · ') || 'Cobertura sin dato'} · Confianza{' '}
            {f.fit.confidence.toLowerCase()}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {!f.fit.eligible ? <span className="badge badge-negative">No elegible</span> : null}
          <span
            className={`badge ${
              fitTone(f.fit.score, f.fit.eligible) === 'positive'
                ? 'badge-positive'
                : fitTone(f.fit.score, f.fit.eligible) === 'negative'
                  ? 'badge-negative'
                  : fitTone(f.fit.score, f.fit.eligible) === 'warning'
                    ? 'badge-warning'
                    : ''
            }`}
          >
            Encaje {f.fit.score}/100
          </span>
          <span
            className={`badge ${
              statusTone(f.status) === 'positive'
                ? 'badge-positive'
                : statusTone(f.status) === 'warning'
                  ? 'badge-warning'
                  : ''
            }`}
          >
            {f.status === 'prioridad' ? 'Prioridad' : f.status === 'evaluar' ? 'Evaluar' : 'Descartado'}
          </span>
          {f.verified ? (
            <span className="badge badge-positive">Fuente verificable</span>
          ) : (
            <span className="badge badge-warning">Sin verificar</span>
          )}
        </div>
      </div>

      {!f.fit.eligible ? (
        <div className="mt-2 rounded-md border border-border bg-raised px-3 py-2 text-[11px] leading-relaxed">
          <span className="font-medium">Requisitos duros incumplidos:</span>{' '}
          {f.fit.blockers.join(' · ')}
        </div>
      ) : null}

      <div className="mt-2.5 grid gap-3 md:grid-cols-2">
        <div>
          <p className="report-label">
            Tesis de financiación ({f.thesisBasis === 'declarada' ? 'declarada' : 'inferida'})
          </p>
          <p>{f.thesis || 'Sin tesis registrada.'}</p>
        </div>
        <div>
          <p className="report-label">Datos clave</p>
          <p>
            <span className="text-muted">Ticket:</span> {formatTicket(f.ticket)}
          </p>
          <p>
            <span className="text-muted">Plazo:</span> {f.deadline ?? 'Sin dato en la fuente'}
          </p>
          <p>
            <span className="text-muted">Áreas:</span> {listOrDash(f.focusAreas)}
          </p>
          <p>
            <span className="text-muted">Instrumentos:</span> {listOrDash(f.instruments)}
          </p>
        </div>
      </div>

      <div className="mt-2.5">
        <p className="report-label">Lectura del encaje</p>
        <p>{f.fit.rationale || 'Sin justificación registrada.'}</p>
      </div>

      <div className="report-table-wrap mt-2.5">
        <table className="report-table">
          <thead>
            <tr>
              <th>Dimensión</th>
              <th className="num" style={{ width: 52 }}>
                Peso
              </th>
              <th className="num" style={{ width: 62 }}>
                Nota
              </th>
              <th>Evidencia de la calificación</th>
            </tr>
          </thead>
          <tbody>
            {f.fit.dimensions.map((d) => (
              <tr key={d.id}>
                <td>{d.label}</td>
                <td className="num">{Math.round((FIT_DIMENSION_BY_ID.get(d.id)?.weight ?? 0) * 100)} %</td>
                <td className="num">{d.rating}/3</td>
                <td>{d.note || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-2.5 grid gap-3 md:grid-cols-2">
        <div>
          <p className="report-label">Elegibilidad</p>
          {f.eligibility.length === 0 ? (
            <p className="text-[11px] text-muted">Sin dato en la fuente.</p>
          ) : (
            <ul className="flex list-disc flex-col gap-0.5 pl-3.5 text-[11px] marker:text-muted">
              {f.eligibility.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}
          <p className="report-label mt-2">Documentos exigidos</p>
          {f.documents.length === 0 ? (
            <p className="text-[11px] text-muted">Sin dato en la fuente.</p>
          ) : (
            <ul className="flex list-disc flex-col gap-0.5 pl-3.5 text-[11px] marker:text-muted">
              {f.documents.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <p className="report-label">Criterios de evaluación ({f.criteria.length})</p>
          {f.criteria.length === 0 ? (
            <p className="text-[11px] text-muted">Sin criterios registrados en la ficha.</p>
          ) : (
            <ul className="flex list-disc flex-col gap-1 pl-3.5 text-[11px] marker:text-muted">
              {f.criteria.map((c) => (
                <li key={c.id}>
                  <span className="font-medium">
                    {c.label} ({Math.round(c.weight * 100)} %)
                  </span>
                  : exige {c.requirement}. Evidencia: {c.evidenceRequired}.
                </li>
              ))}
            </ul>
          )}
          <p className="report-label mt-2">Fuentes ({f.sources.length})</p>
          {f.sources.length === 0 ? (
            <p className="text-[11px] text-muted">Sin fuentes registradas.</p>
          ) : (
            <ul className="flex list-disc flex-col gap-0.5 pl-3.5 text-[11px] marker:text-muted">
              {f.sources.map((s) => (
                <li key={s.url} className="break-all">
                  <a href={s.url} className="text-accent">
                    {s.title || sourceHost(s.url)}
                  </a>
                  {s.accessedAt ? ` · consultada ${formatRunDate(s.accessedAt)}` : ''}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function FundingReportBody() {
  const project: Project = useCurrentProject();
  const funding = project.funding;
  const base = `/proyecto/${project.id}`;
  const funders = funding.funders;
  const reconciliation = funding.reconciliation;
  const dofa = funding.dofa;
  const generated = reportDate(new Date().toISOString());

  const priorityCount = funders.filter((f) => f.status === 'prioridad').length;
  const eligibleCount = funders.filter((f) => f.fit.eligible).length;
  const verifiedCount = funders.filter((f) => f.verified).length;
  const selectedCount = funders.filter((f) => f.selected).length;
  const funderName = (id: string) => funders.find((f) => f.id === id)?.name ?? 'Financiador';

  const reconStats = (() => {
    if (!reconciliation) return null;
    const gaps = reconciliation.byFunder.flatMap((bf) => bf.alignment);
    const counts: Record<GapStatus, number> = { cumple: 0, parcial: 0, 'no cumple': 0, 'sin evidencia': 0 };
    for (const g of gaps) counts[g.status] += 1;
    return { total: gaps.length, counts, coverage: gaps.length > 0 ? counts.cumple / gaps.length : 0 };
  })();

  return (
    <div className="report-shell">
      <div className="report-toolbar no-print">
        <a href={base} className="btn btn-secondary btn-sm">
          <ArrowLeft size={14} aria-hidden="true" />
          Volver al proyecto
        </a>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => downloadFundingMarkdown(project)}
          >
            <FileText size={14} aria-hidden="true" />
            Descargar Markdown
          </button>
          <a href={`/api/proyectos/${project.id}/excel`} className="btn btn-secondary btn-sm">
            <Download size={14} aria-hidden="true" />
            Descargar Excel
          </a>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => downloadProjectJson(project)}>
            <Download size={14} aria-hidden="true" />
            Respaldo JSON
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>
            <Printer size={14} aria-hidden="true" />
            Imprimir o guardar en PDF
          </button>
        </div>
      </div>

      <article className="report-sheet" id="dossier-financiacion">
        <header className="report-cover">
          <div>
            <Logo size={24} />
          </div>

          <div>
            <p className="report-eyebrow">Dossier de financiación · Radar, conciliación y DOFA</p>
            <h1 className="report-title">{project.meta.title || 'Proyecto sin título'}</h1>
            <p className="report-subtitle">
              {[project.meta.location, project.meta.sector].filter(Boolean).join(' · ') ||
                'Ubicación y sector por definir'}
            </p>
            <p className="mt-2 max-w-[150mm] text-[13px] leading-relaxed text-muted">
              Insumo para el analista: financiadores explorados con IA y fuentes citadas, lectura de encaje,
              conciliación del expediente con mejoras propuestas (no aplicadas) y síntesis DOFA con plan de acción.
              Documento exploratorio, no exhaustivo: verifica cada convocatoria vigente antes de aplicar.
            </p>
          </div>

          <div>
            <div className="report-cover-grid">
              <div>
                <p className="report-cover-label">Financiadores evaluados</p>
                <p className="report-cover-value">{funders.length}</p>
                <p className="report-cover-note">
                  {eligibleCount} elegibles · {priorityCount} en prioridad · {verifiedCount} con fuente verificable
                </p>
              </div>
              <div>
                <p className="report-cover-label">Shortlist</p>
                <p className="report-cover-value">{selectedCount > 0 ? selectedCount : Math.min(5, eligibleCount)}</p>
                <p className="report-cover-note">
                  Seleccionados o elegibles mejor puntuados para análisis profundo (hasta 5)
                </p>
              </div>
              <div>
                <p className="report-cover-label">Cobertura de conciliación</p>
                <p className="report-cover-value">{reconStats ? formatPct(reconStats.coverage, 0) : '—'}</p>
                <p className="report-cover-note">
                  {reconStats
                    ? `${reconStats.counts.cumple} de ${reconStats.total} criterios cumplen con evidencia`
                    : 'Conciliación no ejecutada'}
                </p>
              </div>
              <div>
                <p className="report-cover-label">DOFA</p>
                <p className="report-cover-value">
                  {dofa
                    ? `${dofa.strengths.length + dofa.weaknesses.length + dofa.opportunities.length + dofa.threats.length}`
                    : '—'}
                </p>
                <p className="report-cover-note">
                  {dofa
                    ? `${dofa.strategies.length} estrategias · ${dofa.plan.length} acciones de plan`
                    : 'DOFA no generada'}
                </p>
              </div>
            </div>

            <div className="report-cover-foot">
              <span>Generado con Progresio el {generated}</span>
              <span>
                {funding.research.mode === 'web'
                  ? 'Búsqueda web con citas + catálogo curado'
                  : funding.research.mode === 'catalog'
                    ? 'Catálogo curado'
                    : 'Sin búsqueda registrada'}
                {funding.research.lastRunAt ? ` · ${formatRunDate(funding.research.lastRunAt)}` : ''}
              </span>
            </div>
          </div>
        </header>

        <Section num="01" title="Radar de financiadores">
          {funders.length === 0 ? (
            <Empty text="Aún no hay financiadores en el radar." />
          ) : (
            <>
              <p className="mb-3">
                {funders.length} financiadores ordenados por elegibilidad, verificación, encaje y confianza. El
                encaje 0–100 se calcula en código a partir de las dimensiones calificadas por la IA con evidencia.
              </p>
              <div className="report-table-wrap">
                <table className="report-table">
                  <thead>
                    <tr>
                      <th style={{ width: 28 }}>#</th>
                      <th>Financiador</th>
                      <th>Tipo</th>
                      <th>Cobertura</th>
                      <th className="num">Encaje</th>
                      <th>Estado</th>
                      <th>Elegible</th>
                      <th>Verificado</th>
                      <th>Plazo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {funders.map((f, i) => (
                      <tr key={f.id}>
                        <td className="mono">{i + 1}</td>
                        <td className="font-medium">{f.name}</td>
                        <td>{f.type}</td>
                        <td>{[f.country, f.region].filter(Boolean).join(' · ') || '—'}</td>
                        <td className="num">{f.fit.score}/100</td>
                        <td>
                          {f.status === 'prioridad' ? 'Prioridad' : f.status === 'evaluar' ? 'Evaluar' : 'Descartado'}
                        </td>
                        <td>{f.fit.eligible ? 'Sí' : 'No'}</td>
                        <td>{f.verified ? 'Sí' : 'No'}</td>
                        <td>{f.deadline ?? 'Sin dato'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {funding.research.warning ? (
                <p className="mt-2 text-[11px] leading-relaxed text-muted">{funding.research.warning}</p>
              ) : null}
              {funding.research.queries.length > 0 ? (
                <div className="mt-3">
                  <p className="report-label">Consultas ejecutadas</p>
                  <ol className="flex list-decimal flex-col gap-0.5 pl-4.5 text-[11px] leading-relaxed marker:text-muted">
                    {funding.research.queries.map((q, i) => (
                      <li key={`${i}-${q}`} className="break-words">
                        {q}
                      </li>
                    ))}
                  </ol>
                </div>
              ) : null}
              {funding.research.sources.length > 0 ? (
                <div className="mt-3">
                  <p className="report-label">Fuentes recuperadas en la búsqueda</p>
                  <ul className="flex list-disc flex-col gap-0.5 pl-4.5 text-[11px] leading-relaxed marker:text-muted">
                    {funding.research.sources.map((s) => (
                      <li key={s.url} className="break-all">
                        <a href={s.url} className="text-accent">
                          {s.title || sourceHost(s.url)}
                        </a>
                        {s.accessedAt ? ` · consultada ${formatRunDate(s.accessedAt)}` : ''}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </>
          )}
        </Section>

        <Section num="02" title="Perfiles de financiadores" breakBefore>
          {funders.length === 0 ? (
            <Empty text="Sin financiadores para perfilar." />
          ) : (
            <div className="flex flex-col gap-6">
              {funders.map((f, i) => (
                <FunderReportProfile key={f.id} funder={f} rank={i + 1} />
              ))}
            </div>
          )}
        </Section>

        <Section num="03" title="Conciliación del expediente y mejoras propuestas" breakBefore>
          {!reconciliation || !reconStats ? (
            <Empty text="Aún no se ha ejecutado la conciliación del expediente." />
          ) : (
            <>
              <p className="mb-3">
                Actualizada el {formatRunDate(reconciliation.lastRunAt)} · Cobertura{' '}
                {formatPct(reconStats.coverage, 0)} ({reconStats.counts.cumple} de {reconStats.total} criterios cumplen
                con evidencia; {reconStats.counts.parcial} parciales, {reconStats.counts['no cumple']} no cumplen,{' '}
                {reconStats.counts['sin evidencia']} sin evidencia).
              </p>
              <p className="report-empty mb-4">
                Solo propuestas: las mejoras sugeridas no modifican el expediente. Requieren revisión y edición humana
                en la sección enlazada antes de adoptarse.
              </p>

              {reconciliation.quickWins.length > 0 ? (
                <div className="mb-4">
                  <p className="report-label">Mejoras rápidas ({reconciliation.quickWins.length})</p>
                  <div className="report-table-wrap">
                    <table className="report-table">
                      <thead>
                        <tr>
                          <th>Acción</th>
                          <th>Sección sugerida</th>
                          <th>Impacto</th>
                          <th>Esfuerzo</th>
                          <th>Sirve a</th>
                        </tr>
                      </thead>
                      <tbody>
                        {reconciliation.quickWins.map((w, i) => (
                          <tr key={`${i}-${w.action}`}>
                            <td>{w.action}</td>
                            <td>{improvementSectionLabel(w.section)}</td>
                            <td>{w.impact}</td>
                            <td>{w.effort}</td>
                            <td>{w.funderIds.map(funderName).join(', ') || 'Varios financiadores'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}

              {reconciliation.missingEvidence.length > 0 ? (
                <div className="mb-4">
                  <p className="report-label">Evidencia faltante ({reconciliation.missingEvidence.length})</p>
                  <ol className="flex list-decimal flex-col gap-0.5 pl-4.5 text-[11.5px] leading-relaxed marker:text-muted">
                    {reconciliation.missingEvidence.map((item, i) => (
                      <li key={`${i}-${item}`}>{item}</li>
                    ))}
                  </ol>
                </div>
              ) : null}

              <div className="flex flex-col gap-5">
                {reconciliation.byFunder.map((bf) => (
                  <div key={bf.funderId} className="report-block">
                    <h3 className="report-h3">{funderName(bf.funderId)}</h3>
                    <p className="mt-1">{bf.tailoredSummary}</p>
                    {bf.cofinancingNotes.length > 0 ? (
                      <>
                        <p className="report-label mt-2">Cofinanciamiento y contrapartida</p>
                        <ul className="flex list-disc flex-col gap-0.5 pl-4.5 text-[11px] leading-relaxed marker:text-muted">
                          {bf.cofinancingNotes.map((n) => (
                            <li key={n}>{n}</li>
                          ))}
                        </ul>
                      </>
                    ) : null}

                    <div className="mt-2.5 flex flex-col gap-3">
                      {bf.alignment.map((gap) => {
                        const imp = gap.improvement;
                        return (
                          <div
                            key={`${bf.funderId}-${gap.criterionId}`}
                            className="rounded-md border border-border px-3 py-2.5"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <p className="text-[11.5px] font-semibold">{gap.criterionLabel}</p>
                              <span
                                className={`badge ${
                                  gapTone(gap.status) === 'positive'
                                    ? 'badge-positive'
                                    : gapTone(gap.status) === 'warning'
                                      ? 'badge-warning'
                                      : gapTone(gap.status) === 'negative'
                                        ? 'badge-negative'
                                        : ''
                                }`}
                              >
                                {GAP_LABEL[gap.status]}
                              </span>
                            </div>
                            <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
                              <div>
                                <p className="report-label">Evidencia en el expediente</p>
                                <p>{gap.projectEvidence || '—'}</p>
                              </div>
                              <div>
                                <p className="report-label">Brecha</p>
                                <p>{gap.gap || 'Sin brecha: el criterio se cumple con la evidencia disponible.'}</p>
                              </div>
                            </div>
                            {imp.action || imp.suggestedText ? (
                              <div className="mt-2 rounded-md border border-border bg-raised px-3 py-2">
                                <p className="report-label">Mejora propuesta · no aplicada</p>
                                {imp.action ? (
                                  <p className="text-[11.5px] font-medium leading-snug">{imp.action}</p>
                                ) : null}
                                {imp.suggestedText ? (
                                  <p className="mt-1 text-[11px] leading-relaxed">{imp.suggestedText}</p>
                                ) : null}
                                <p className="mt-1 text-[10.5px] text-muted">
                                  Impacto {imp.impact.toLowerCase()} · esfuerzo {imp.effort.toLowerCase()} · sección
                                  sugerida: {improvementSectionLabel(imp.section)}
                                </p>
                              </div>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </Section>

        <Section num="04" title="Matriz DOFA" breakBefore>
          {!dofa ? (
            <Empty text="Aún no se ha generado la DOFA." />
          ) : (
            <>
              {dofa.lastRunAt ? (
                <p className="mb-3 text-[11px] text-muted">Generada el {formatRunDate(dofa.lastRunAt)}.</p>
              ) : null}
              <div className="dofa-report-grid">
                <DofaReportColumn title="Fortalezas" code="F" items={dofa.strengths} />
                <DofaReportColumn title="Debilidades" code="D" items={dofa.weaknesses} />
                <DofaReportColumn title="Oportunidades" code="O" items={dofa.opportunities} />
                <DofaReportColumn title="Amenazas" code="A" items={dofa.threats} />
              </div>
            </>
          )}
        </Section>

        <Section num="05" title="Estrategias y plan de acción">
          {!dofa ? (
            <Empty text="Aún no se ha generado la DOFA." />
          ) : (
            <>
              {dofa.strategies.length === 0 ? (
                <Empty text="Sin estrategias registradas." />
              ) : (
                <div className="report-grid-2">
                  {(['FO', 'FA', 'DO', 'DA'] as const).map((type) => {
                    const list = dofa.strategies.filter((s) => s.type === type);
                    if (list.length === 0) return null;
                    const label =
                      type === 'FO'
                        ? 'FO · Fortalezas + Oportunidades'
                        : type === 'FA'
                          ? 'FA · Fortalezas + Amenazas'
                          : type === 'DO'
                            ? 'DO · Debilidades + Oportunidades'
                            : 'DA · Debilidades + Amenazas';
                    return (
                      <div key={type}>
                        <p className="report-label">{label}</p>
                        {list.map((s, i) => (
                          <div key={`${type}-${i}`} className={i > 0 ? 'mt-2' : undefined}>
                            <p className="font-medium">{s.statement}</p>
                            {s.actions.length > 0 ? (
                              <ul className="mt-1 flex list-disc flex-col gap-0.5 pl-3.5 text-[11px] marker:text-muted">
                                {s.actions.map((a) => (
                                  <li key={a}>{a}</li>
                                ))}
                              </ul>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              )}

              <p className="report-label mt-5">Plan de acción 30 / 60 / 90 días</p>
              {dofa.plan.length === 0 ? (
                <Empty text="Sin plan de acción registrado." />
              ) : (
                <div className="report-table-wrap">
                  <table className="report-table">
                    <thead>
                      <tr>
                        <th style={{ width: 62 }}>Horizonte</th>
                        <th>Acción</th>
                        <th style={{ width: '22%' }}>Responsable sugerido</th>
                        <th style={{ width: '24%' }}>Resultado esperado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dofa.plan.map((p, i) => (
                        <tr key={`${p.horizon}-${i}`}>
                          <td className="whitespace-nowrap font-medium">{p.horizon}</td>
                          <td>{p.action}</td>
                          <td>{p.owner || '—'}</td>
                          <td>{p.result || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {dofa.openQuestions.length > 0 ? (
                <div className="mt-4">
                  <p className="report-label">Preguntas abiertas para el analista</p>
                  <ol className="flex list-decimal flex-col gap-0.5 pl-4.5 text-[11.5px] leading-relaxed marker:text-muted">
                    {dofa.openQuestions.map((q, i) => (
                      <li key={`${i}-${q}`}>{q}</li>
                    ))}
                  </ol>
                </div>
              ) : null}
            </>
          )}
        </Section>

        <Section num="06" title="Notas metodológicas y limitaciones">
          <ul className="flex list-disc flex-col gap-1 pl-4.5 text-[11.5px] leading-relaxed marker:text-muted">
            <li>
              <span className="font-medium">Radar exploratorio, no exhaustivo.</span> Verifica la convocatoria vigente
              ante el financiador antes de aplicar. Las fichas web solo se conservan si citan al menos una URL real
              de las fuentes recuperadas.
            </li>
            <li>
              El encaje 0–100 se calcula en código a partir de dimensiones calificadas por la IA con evidencia; un
              requisito duro incumplido marca al financiador como no elegible independientemente del puntaje.
            </li>
            <li>
              Los montos de ticket se muestran en su moneda original, sin conversión de divisas. Cuando no hay dato en
              la fuente, se indica explícitamente.
            </li>
            <li>
              Las mejoras de conciliación son propuestas para revisión humana: no se aplicaron automáticamente al
              expediente. La DOFA es un insumo para el analista y no sustituye su juicio.
            </li>
            <li>
              En búsqueda web solo se envía un perfil saneado del proyecto (sector, ubicación, temas, presupuesto y
              duración) y las consultas derivadas; nunca el brief ni textos internos.
            </li>
          </ul>
        </Section>

        <footer className="report-footer">
          <div>
            <p className="report-label">Elaborado por</p>
            <p className="mt-6 border-t border-[var(--control)] pt-1 text-[11px] text-muted">
              Nombre, cargo y firma
            </p>
          </div>
          <div>
            <p className="report-label">Revisado por</p>
            <p className="mt-6 border-t border-[var(--control)] pt-1 text-[11px] text-muted">
              Nombre, cargo y firma
            </p>
          </div>
          <div>
            <p className="report-label">Aprobado por</p>
            <p className="mt-6 border-t border-[var(--control)] pt-1 text-[11px] text-muted">
              Nombre, cargo y firma
            </p>
          </div>
        </footer>
      </article>
    </div>
  );
}

export function FundingReportView() {
  const params = useParams<{ id: string }>();
  const id = typeof params.id === 'string' ? params.id : '';
  return (
    <ProjectProvider id={id}>
      <FundingReportBody />
    </ProjectProvider>
  );
}
