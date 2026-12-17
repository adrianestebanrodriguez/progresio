'use client';

import type { ReactNode } from 'react';
import { useParams } from 'next/navigation';
import { ArrowLeft, Download, Printer } from 'lucide-react';
import { categoryLabel } from '@/lib/constants';
import { computeBudget, computeSchedule, itemTotal, type ScheduleInfo } from '@/lib/budget';
import {
  formatDateLong,
  formatMoney,
  formatNumber,
  formatPct,
  monthRangeLabel,
} from '@/lib/format';
import { useCurrentProject } from '@/lib/store/projectStore';
import type { Activity, LogframeLevel, Project, TreeNode } from '@/lib/types';
import { ProjectProvider } from '@/components/workspace/ProjectProvider';
import { Logo } from '@/components/ui/Logo';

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

function TreeColumn({ title, nodes }: { title: string; nodes: TreeNode[] }) {
  return (
    <div className="report-tree-col">
      <p className="report-tree-label">{title}</p>
      {nodes.length === 0 ? (
        <p className="report-empty">Sin elementos</p>
      ) : (
        <ul className="report-tree-list">
          {nodes.map((n) => (
            <li key={n.id} className="report-tree-node">
              <p className="font-medium">{n.text}</p>
              {n.children.filter((c) => c.text.trim()).length > 0 ? (
                <ul className="report-tree-children">
                  {n.children
                    .filter((c) => c.text.trim())
                    .map((c) => (
                      <li key={c.id}>{c.text}</li>
                    ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function logframeIndicators(level: LogframeLevel): ReactNode {
  const rows = level.indicators.filter((i) => i.name.trim());
  if (rows.length === 0) return <span className="text-muted">—</span>;
  return (
    <ul className="flex flex-col gap-1">
      {rows.map((i) => (
        <li key={i.id}>
          <span>{i.name}</span>
          {(i.baseline.trim() || i.target.trim()) && (
            <span className="mt-0.5 block text-[10.5px] text-muted">
              {i.baseline.trim() ? `Línea base: ${i.baseline}` : ''}
              {i.baseline.trim() && i.target.trim() ? ' · ' : ''}
              {i.target.trim() ? `Meta: ${i.target}` : ''}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

function bulletList(items: string[]): ReactNode {
  const rows = items.filter((t) => t.trim());
  if (rows.length === 0) return <span className="text-muted">—</span>;
  return (
    <ul className="flex list-disc flex-col gap-0.5 pl-3.5 marker:text-muted">
      {rows.map((t, i) => (
        <li key={i}>{t}</li>
      ))}
    </ul>
  );
}

function PrintGantt({ activities, schedule }: { activities: Activity[]; schedule: ScheduleInfo }) {
  const months = schedule.months;
  if (activities.length === 0) return <Empty text="Sin actividades programadas." />;
  return (
    <div className="report-table-wrap">
      <table className="report-table report-gantt">
        <thead>
          <tr>
            <th className="!text-left" style={{ minWidth: 150 }}>
              Actividad
            </th>
            {months.map((m) => (
              <th key={m.key} className="!px-0 text-center" title={m.label}>
                {m.index}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {activities.map((a) => {
            const start = Math.max(1, Math.round(a.startMonth) || 1);
            const end = Math.min(months.length, start + Math.max(1, Math.round(a.durationMonths) || 1) - 1);
            return (
              <tr key={a.id}>
                <td>
                  <span className="mono mr-1 text-[10px] text-muted">{a.code}</span>
                  {a.name || 'Actividad sin nombre'}
                </td>
                {months.map((m) => (
                  <td key={m.key} className="!px-0 text-center">
                    {m.index >= start && m.index <= end ? <span className="report-gantt-bar" /> : null}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-1 text-[10.5px] text-muted">
        Meses del proyecto: {months[0]?.label} a {months[months.length - 1]?.label} ({months.length} meses).
      </p>
    </div>
  );
}

function ReportBody() {
  const project: Project = useCurrentProject();
  const base = `/proyecto/${project.id}`;
  const currency = project.meta.currency;
  const components = project.logframe?.components ?? [];
  const budget = computeBudget({
    activities: project.activities,
    components,
    contingencyPct: project.budgetSettings.contingencyPct,
    startDate: project.meta.startDate,
  });
  const schedule = computeSchedule(project.activities, project.meta.startDate);
  const selected = project.alternatives.find((a) => a.id === project.selectedAlternativeId) ?? null;
  const lf = project.logframe;
  const componentName = (id: string) => {
    const c = components.find((x) => x.id === id);
    if (!c) return 'Sin componente';
    return `${c.code} · ${c.name}`;
  };

  const today = new Date();
  const generated = `${today.getDate()} de ${
    ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][today.getMonth()]
  } de ${today.getFullYear()}`;

  return (
    <div className="report-shell">
      <div className="report-toolbar no-print">
        <a href={base} className="btn btn-secondary btn-sm">
          <ArrowLeft size={14} aria-hidden="true" />
          Volver al proyecto
        </a>
        <div className="flex flex-wrap items-center gap-2">
          <a href={`/api/proyectos/${project.id}/excel`} className="btn btn-secondary btn-sm">
            <Download size={14} aria-hidden="true" />
            Descargar Excel
          </a>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>
            <Printer size={14} aria-hidden="true" />
            Imprimir o guardar en PDF
          </button>
        </div>
      </div>

      <article className="report-sheet" id="informe">
        {/* Portada */}
        <header className="report-cover">
          <div>
            <Logo size={24} />
          </div>

          <div>
            <p className="report-eyebrow">Informe de proyecto de inversión · Marco Lógico</p>
            <h1 className="report-title">{project.meta.title || 'Proyecto sin título'}</h1>
            <p className="report-subtitle">
              {[project.meta.location, project.meta.sector].filter(Boolean).join(' · ') ||
                'Ubicación y sector por definir'}
            </p>
            <p className="mt-2 max-w-[150mm] text-[13px] leading-relaxed text-muted">
              {selected ? selected.summary : project.brief.situation}
            </p>
          </div>

          <div>
            <div className="report-cover-grid">
              <div>
                <p className="report-cover-label">Presupuesto total</p>
                <p className="report-cover-value">{formatMoney(budget.total, currency)}</p>
                <p className="report-cover-note">
                  {formatMoney(budget.subtotal, currency)} + {formatMoney(budget.contingency, currency)} de
                  imprevistos ({budget.contingencyPct} %)
                </p>
              </div>
              <div>
                <p className="report-cover-label">Duración</p>
                <p className="report-cover-value">
                  {project.activities.length > 0 ? `${schedule.totalMonths} meses` : '—'}
                </p>
                <p className="report-cover-note">
                  {project.activities.length > 0
                    ? monthRangeLabel(project.meta.startDate, schedule.totalMonths)
                    : 'Sin cronograma'}
                </p>
              </div>
              <div>
                <p className="report-cover-label">Población objetivo</p>
                <p className="report-cover-value !text-[16px] !leading-snug">
                  {project.meta.population || 'Por definir'}
                </p>
                <p className="report-cover-note">
                  {components.length} componentes · {project.activities.length} actividades · {budget.itemCount}{' '}
                  partidas
                </p>
              </div>
              <div>
                <p className="report-cover-label">Organización ejecutora</p>
                <p className="report-cover-value !text-[16px] !leading-snug">
                  {project.meta.organization || 'Por definir'}
                </p>
                <p className="report-cover-note">Moneda: {currency}</p>
              </div>
            </div>

            <div className="report-cover-foot">
              <span>Generado con Progresio el {generated}</span>
              <span>Inicio del proyecto: {formatDateLong(project.meta.startDate)}</span>
            </div>
          </div>
        </header>

        {/* 1. Resumen ejecutivo */}
        <Section num="01" title="Resumen ejecutivo">
          {project.summary ? (
            <div className="flex flex-col gap-3.5">
              <div>
                <p className="report-label">Planteamiento del problema</p>
                <p>{project.summary.problemStatement}</p>
              </div>
              <div>
                <p className="report-label">Justificación</p>
                <p>{project.summary.justification}</p>
              </div>
              <div>
                <p className="report-label">Objetivo general</p>
                <p>{project.summary.generalObjective}</p>
              </div>
              <div>
                <p className="report-label">Resultados esperados</p>
                <ol className="flex list-decimal flex-col gap-1 pl-4.5 marker:text-muted">
                  {project.summary.expectedResults.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ol>
              </div>
              <div>
                <p className="report-label">Sostenibilidad</p>
                <p>{project.summary.sustainability}</p>
              </div>
              <div>
                <p className="report-label">Riesgos y medidas de mitigación</p>
                <ul className="flex list-disc flex-col gap-1 pl-4.5 marker:text-muted">
                  {project.summary.risks.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <Empty text="El resumen ejecutivo aún no ha sido redactado." />
          )}
        </Section>

        {/* 2. Alternativa seleccionada */}
        <Section num="02" title="Alternativa seleccionada" breakBefore>
          {selected ? (
            <div className="flex flex-col gap-3.5">
              <div>
                <h3 className="report-h3">{selected.title}</h3>
                <p className="text-muted">{selected.approach}</p>
              </div>
              <p>{selected.summary}</p>
              <div className="report-grid-2">
                <div>
                  <p className="report-label">Mecanismo de cambio</p>
                  <p>{selected.mechanism}</p>
                </div>
                <div>
                  <p className="report-label">Población foco</p>
                  <p>{selected.targetFocus}</p>
                </div>
                <div>
                  <p className="report-label">Cambio esperado</p>
                  <p>{selected.expectedChange}</p>
                </div>
                <div>
                  <p className="report-label">Por qué es distinta de las soluciones actuales</p>
                  <p>{selected.whyDifferent}</p>
                </div>
                <div>
                  <p className="report-label">Novedad</p>
                  <p>{selected.novelty}</p>
                </div>
                <div>
                  <p className="report-label">Factibilidad y horizonte</p>
                  <p>
                    Factibilidad {selected.feasibility.toLowerCase()} · presupuesto{' '}
                    {selected.estimatedBudgetLevel.toLowerCase()} · duración estimada{' '}
                    {selected.estimatedDurationMonths} meses · resultados en {selected.timeToResultsMonths} meses.
                  </p>
                </div>
              </div>
              <div className="report-grid-2">
                <div>
                  <p className="report-label">Acciones clave</p>
                  {bulletList(selected.keyActions)}
                </div>
                <div>
                  <p className="report-label">Riesgos identificados</p>
                  {bulletList(selected.risks)}
                </div>
              </div>
            </div>
          ) : (
            <Empty text="No hay una alternativa seleccionada." />
          )}
        </Section>

        {/* 3. Involucrados */}
        <Section num="03" title="Matriz de involucrados" breakBefore>
          {project.stakeholders.length === 0 ? (
            <Empty text="La matriz de involucrados aún no ha sido construida." />
          ) : (
            <div className="report-table-wrap">
              <table className="report-table">
                <thead>
                  <tr>
                    <th>Actor</th>
                    <th>Tipo</th>
                    <th>Rol o relación con el problema</th>
                    <th>Expectativa</th>
                    <th>Poder</th>
                    <th>Posición</th>
                    <th>Estrategia</th>
                  </tr>
                </thead>
                <tbody>
                  {project.stakeholders.map((s) => (
                    <tr key={s.id}>
                      <td className="font-medium">{s.name || '—'}</td>
                      <td className="whitespace-nowrap">{s.type}</td>
                      <td>{s.role || '—'}</td>
                      <td>{s.expectation || '—'}</td>
                      <td className="whitespace-nowrap">{s.power}</td>
                      <td className="whitespace-nowrap">{s.position}</td>
                      <td>{s.strategy || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>

        {/* 4. Árboles */}
        <Section num="04" title="Árbol de problemas y árbol de soluciones" breakBefore>
          <p className="report-label">Árbol de problemas</p>
          {project.problemTree ? (
            <div className="report-tree">
              <TreeColumn title="Causas" nodes={project.problemTree.causes} />
              <div className="report-tree-center">
                <p className="report-tree-label">Problema central</p>
                <p className="font-medium">{project.problemTree.central}</p>
              </div>
              <TreeColumn title="Efectos" nodes={project.problemTree.effects} />
            </div>
          ) : (
            <Empty text="Árbol de problemas no disponible." />
          )}

          <p className="report-label mt-5">Árbol de soluciones</p>
          {project.objectiveTree ? (
            <div className="report-tree">
              <TreeColumn title="Medios" nodes={project.objectiveTree.means} />
              <div className="report-tree-center report-tree-center-positive">
                <p className="report-tree-label">Objetivo central</p>
                <p className="font-medium">{project.objectiveTree.central}</p>
              </div>
              <TreeColumn title="Fines" nodes={project.objectiveTree.ends} />
            </div>
          ) : (
            <Empty text="Árbol de soluciones no disponible." />
          )}
        </Section>

        {/* 5. Marco lógico */}
        <Section num="05" title="Matriz de marco lógico" breakBefore>
          {lf ? (
            <div className="report-table-wrap">
              <table className="report-table report-ml">
                <thead>
                  <tr>
                    <th style={{ width: '30%' }}>Resumen narrativo</th>
                    <th style={{ width: '24%' }}>Indicadores</th>
                    <th style={{ width: '24%' }}>Medios de verificación</th>
                    <th style={{ width: '22%' }}>Supuestos</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>
                      <span className="report-level">Fin</span>
                      {lf.fin.statement}
                    </td>
                    <td>{logframeIndicators(lf.fin)}</td>
                    <td>{bulletList(lf.fin.meansOfVerification)}</td>
                    <td>{bulletList(lf.fin.assumptions)}</td>
                  </tr>
                  <tr>
                    <td>
                      <span className="report-level">Propósito</span>
                      {lf.proposito.statement}
                    </td>
                    <td>{logframeIndicators(lf.proposito)}</td>
                    <td>{bulletList(lf.proposito.meansOfVerification)}</td>
                    <td>{bulletList(lf.proposito.assumptions)}</td>
                  </tr>
                  {lf.components.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <span className="report-level">{c.code}</span>
                        <span className="font-medium">{c.name}</span>
                        {c.statement.trim() ? <span className="mt-1 block">{c.statement}</span> : null}
                      </td>
                      <td>{logframeIndicators(c)}</td>
                      <td>{bulletList(c.meansOfVerification)}</td>
                      <td>{bulletList(c.assumptions)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty text="La matriz de marco lógico aún no ha sido construida." />
          )}
        </Section>

        {/* 6. Actividades */}
        <Section num="06" title="Actividades" breakBefore>
          {project.activities.length === 0 ? (
            <Empty text="No hay actividades definidas." />
          ) : (
            <div className="flex flex-col gap-4">
              {components.map((c) => {
                const acts = project.activities.filter((a) => a.componentId === c.id);
                if (acts.length === 0) return null;
                return (
                  <div key={c.id} className="report-block">
                    <h3 className="report-h3">
                      <span className="code mr-1.5">{c.code}</span>
                      {c.name}
                    </h3>
                    <div className="report-table-wrap mt-1.5">
                      <table className="report-table">
                        <thead>
                          <tr>
                            <th style={{ width: 38 }}>Cód.</th>
                            <th style={{ width: '36%' }}>Actividad</th>
                            <th style={{ width: '16%' }}>Responsable</th>
                            <th style={{ width: '22%' }}>Indicadores de resultado</th>
                            <th style={{ width: '18%' }}>Supuestos</th>
                          </tr>
                        </thead>
                        <tbody>
                          {acts.map((a) => (
                            <tr key={a.id}>
                              <td className="mono whitespace-nowrap text-[10.5px]">{a.code}</td>
                              <td>
                                <span className="font-medium">{a.name}</span>
                                {a.description.trim() ? (
                                  <span className="mt-0.5 block text-[11px] text-muted">{a.description}</span>
                                ) : null}
                                <span className="mt-0.5 block text-[10.5px] text-muted">
                                  Mes {a.startMonth} a {a.startMonth + a.durationMonths - 1} ({a.durationMonths}{' '}
                                  {a.durationMonths === 1 ? 'mes' : 'meses'})
                                </span>
                              </td>
                              <td>{a.responsible || '—'}</td>
                              <td>{bulletList(a.resultIndicators)}</td>
                              <td>{bulletList(a.assumptions)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
              {project.activities.some((a) => !components.some((c) => c.id === a.componentId)) ? (
                <div className="report-block">
                  <h3 className="report-h3">Actividades sin componente</h3>
                  <ul className="mt-1 flex list-disc flex-col gap-1 pl-4.5 marker:text-muted">
                    {project.activities
                      .filter((a) => !components.some((c) => c.id === a.componentId))
                      .map((a) => (
                        <li key={a.id}>
                          {a.code} · {a.name}
                        </li>
                      ))}
                  </ul>
                </div>
              ) : null}
            </div>
          )}
        </Section>

        {/* 7. Cronograma */}
        <Section num="07" title="Cronograma" breakBefore>
          <PrintGantt activities={project.activities} schedule={schedule} />
          {project.activities.length > 0 ? (
            <div className="report-table-wrap mt-3">
              <table className="report-table">
                <thead>
                  <tr>
                    <th style={{ width: 44 }}>Cód.</th>
                    <th>Actividad</th>
                    <th style={{ width: '20%' }}>Responsable</th>
                    <th className="num">Inicio</th>
                    <th className="num">Duración</th>
                    <th>Periodo</th>
                  </tr>
                </thead>
                <tbody>
                  {project.activities.map((a) => {
                    const start = schedule.months[Math.max(0, Math.min(schedule.months.length - 1, a.startMonth - 1))];
                    const end = schedule.months[Math.max(0, Math.min(schedule.months.length - 1, a.startMonth + a.durationMonths - 2))];
                    return (
                      <tr key={a.id}>
                        <td className="mono whitespace-nowrap text-[10.5px]">{a.code}</td>
                        <td>{a.name}</td>
                        <td>{a.responsible || '—'}</td>
                        <td className="num whitespace-nowrap">Mes {a.startMonth}</td>
                        <td className="num whitespace-nowrap">{a.durationMonths} meses</td>
                        <td className="whitespace-nowrap">
                          {start?.label} – {end?.label}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}
        </Section>

        {/* 8. Presupuesto */}
        <Section num="08" title="Presupuesto" breakBefore>
          <div className="report-grid-2">
            <div>
              <p className="report-label">Resumen por componente</p>
              <div className="report-table-wrap">
                <table className="report-table">
                  <thead>
                    <tr>
                      <th style={{ width: 44 }}>Cód.</th>
                      <th>Componente</th>
                      <th className="num">Subtotal</th>
                      <th className="num">%</th>
                    </tr>
                  </thead>
                  <tbody>
                    {budget.components.map((g) => (
                      <tr key={g.componentId}>
                        <td className="mono text-[10.5px]">{g.code}</td>
                        <td>{g.name || 'Componente sin nombre'}</td>
                        <td className="num whitespace-nowrap">{formatMoney(g.subtotal, currency)}</td>
                        <td className="num">
                          {formatPct(budget.subtotal > 0 ? g.subtotal / budget.subtotal : 0, 0)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={2}>Subtotal</td>
                      <td className="num whitespace-nowrap">{formatMoney(budget.subtotal, currency)}</td>
                      <td className="num">{formatPct(budget.subtotal > 0 ? 1 : 0, 0)}</td>
                    </tr>
                    <tr>
                      <td colSpan={2}>Imprevistos ({budget.contingencyPct} %)</td>
                      <td className="num whitespace-nowrap">{formatMoney(budget.contingency, currency)}</td>
                      <td className="num" />
                    </tr>
                    <tr>
                      <td colSpan={2} className="font-semibold">
                        Total
                      </td>
                      <td className="num whitespace-nowrap font-semibold">{formatMoney(budget.total, currency)}</td>
                      <td className="num" />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            <div>
              <p className="report-label">Resumen por categoría</p>
              <div className="report-table-wrap">
                <table className="report-table">
                  <thead>
                    <tr>
                      <th>Categoría</th>
                      <th className="num">Subtotal</th>
                      <th className="num">%</th>
                    </tr>
                  </thead>
                  <tbody>
                    {budget.categories.map((c) => (
                      <tr key={c.category}>
                        <td>{c.label}</td>
                        <td className="num whitespace-nowrap">{formatMoney(c.subtotal, currency)}</td>
                        <td className="num">{formatPct(c.share, 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-[10.5px] leading-relaxed text-muted">
                Fórmula de cada partida: cantidad × tiempo de uso (meses) × costo mensual. Los imprevistos se
                calculan sobre el subtotal de las actividades.
              </p>
            </div>
          </div>

          <p className="report-label mt-5">Detalle por actividad</p>
          {budget.components.every((g) => g.activities.length === 0) ? (
            <Empty text="No hay partidas presupuestarias." />
          ) : (
            <div className="flex flex-col gap-4">
              {budget.components.map((group) => (
                <div key={group.componentId} className="report-block">
                  <h3 className="report-h3">
                    <span className="code mr-1.5">{group.code}</span>
                    {group.name || 'Componente sin nombre'}
                    <span className="ml-2 text-[11px] font-normal text-muted">
                      Subtotal {formatMoney(group.subtotal, currency)}
                    </span>
                  </h3>
                  {group.activities.map(({ activity, items, subtotal }) => (
                    <div key={activity.id} className="mt-2">
                      <p className="mb-1 text-[11.5px] font-medium">
                        <span className="mono mr-1.5 text-[10.5px] text-muted">{activity.code}</span>
                        {activity.name || 'Actividad sin nombre'}
                        <span className="ml-2 font-normal text-muted">
                          Mes {activity.startMonth}–{activity.startMonth + activity.durationMonths - 1}
                        </span>
                      </p>
                      {items.length === 0 ? (
                        <p className="text-[11px] text-muted">Sin partidas registradas.</p>
                      ) : (
                        <div className="report-table-wrap">
                          <table className="report-table">
                            <thead>
                              <tr>
                                <th style={{ width: '15%' }}>Categoría</th>
                                <th>Descripción</th>
                                <th style={{ width: 56 }}>Unidad</th>
                                <th className="num">Cant.</th>
                                <th className="num">Meses</th>
                                <th className="num">Costo / mes</th>
                                <th className="num">Total</th>
                              </tr>
                            </thead>
                            <tbody>
                              {items.map(({ item }) => (
                                <tr key={item.id}>
                                  <td>{categoryLabel(item.category)}</td>
                                  <td>{item.description || '—'}</td>
                                  <td>{item.unit}</td>
                                  <td className="num">{formatNumber(item.quantity, item.quantity % 1 === 0 ? 0 : 2)}</td>
                                  <td className="num">{item.months}</td>
                                  <td className="num whitespace-nowrap">
                                    {formatMoney(item.monthlyCost, currency)}
                                  </td>
                                  <td className="num whitespace-nowrap font-medium">
                                    {formatMoney(itemTotal(item), currency)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                            <tfoot>
                              <tr>
                                <td colSpan={6}>Subtotal actividad {activity.code}</td>
                                <td className="num whitespace-nowrap">{formatMoney(subtotal, currency)}</td>
                              </tr>
                            </tfoot>
                          </table>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </Section>

        {/* 9. Flujo de caja mensual */}
        <Section num="09" title="Desembolso mensual estimado" breakBefore>
          {budget.monthly.length === 0 || budget.subtotal <= 0 ? (
            <Empty text="Sin desembolsos calculados." />
          ) : (
            <div className="report-table-wrap">
              <table className="report-table">
                <thead>
                  <tr>
                    <th>Mes</th>
                    <th>Periodo</th>
                    <th className="num">Desembolso</th>
                    <th className="num">Acumulado</th>
                    <th className="num">% del subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {budget.monthly.map((m) => (
                    <tr key={m.key}>
                      <td className="num !text-left">{m.index}</td>
                      <td className="capitalize">{m.label}</td>
                      <td className="num whitespace-nowrap">{formatMoney(m.amount, currency)}</td>
                      <td className="num whitespace-nowrap">{formatMoney(m.cumulative, currency)}</td>
                      <td className="num">
                        {formatPct(budget.subtotal > 0 ? m.amount / budget.subtotal : 0, 1)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={2}>Total desembolsado</td>
                    <td className="num whitespace-nowrap">{formatMoney(budget.subtotal, currency)}</td>
                    <td className="num" />
                    <td className="num">{formatPct(1, 0)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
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

export function ReportView() {
  const params = useParams<{ id: string }>();
  const id = typeof params.id === 'string' ? params.id : '';
  return (
    <ProjectProvider id={id}>
      <ReportBody />
    </ProjectProvider>
  );
}
