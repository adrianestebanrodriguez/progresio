'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { Download, Plus, Trash2 } from 'lucide-react';
import { BUDGET_CATEGORIES, categoryLabel } from '@/lib/constants';
import { computeBudget, computeSchedule, itemTotal } from '@/lib/budget';
import { formatMoney, formatMoneyCompact, formatPct } from '@/lib/format';
import { uid } from '@/lib/id';
import { useCurrentProject, useProjectStore } from '@/lib/store/projectStore';
import type { Activity, BudgetCategory, BudgetItem, Currency } from '@/lib/types';
import { CategoryBars } from '@/components/charts/CategoryBars';
import { MonthlyDisbursement } from '@/components/charts/MonthlyDisbursement';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { NumberInput } from '@/components/ui/NumberInput';
import { Pill } from '@/components/ui/Pill';
import { PageHeader } from '@/components/workspace/PageHeader';
import { RegenerateButton } from '@/components/workspace/RegenerateButton';

function newItem(category: BudgetCategory = 'materiales', months = 1): BudgetItem {
  return {
    id: uid('bi'),
    category,
    description: '',
    unit: 'unidad',
    quantity: 1,
    months: Math.max(1, Math.round(months) || 1),
    monthlyCost: 0,
  };
}

export function BudgetView() {
  const project = useCurrentProject();
  const currency: Currency = project.meta.currency;
  const base = `/proyecto/${project.id}`;

  const budget = useMemo(
    () =>
      computeBudget({
        activities: project.activities,
        components: project.logframe?.components ?? [],
        contingencyPct: project.budgetSettings.contingencyPct,
        startDate: project.meta.startDate,
      }),
    [
      project.activities,
      project.logframe?.components,
      project.budgetSettings.contingencyPct,
      project.meta.startDate,
    ],
  );
  const schedule = useMemo(
    () => computeSchedule(project.activities, project.meta.startDate),
    [project.activities, project.meta.startDate],
  );

  const update = (recipe: (draft: typeof project) => void) => useProjectStore.getState().update(recipe);

  const patchActivity = (activityId: string, recipe: (a: Activity) => void) =>
    update((d) => {
      const a = d.activities.find((x) => x.id === activityId);
      if (a) recipe(a);
    });

  const addItem = (activity: Activity) =>
    patchActivity(activity.id, (a) => {
      a.budgetItems.push(newItem('materiales', a.durationMonths));
    });

  const removeItem = (activityId: string, itemId: string) =>
    patchActivity(activityId, (a) => {
      a.budgetItems = a.budgetItems.filter((i) => i.id !== itemId);
    });

  const patchItem = (activityId: string, itemId: string, recipe: (item: BudgetItem) => void) =>
    patchActivity(activityId, (a) => {
      const item = a.budgetItems.find((i) => i.id === itemId);
      if (item) recipe(item);
    });

  const header = (
    <PageHeader
      title="Presupuesto"
      meta={
        project.activities.length > 0 ? (
          <>
            <Pill tone="accent">{formatMoney(budget.total, currency)} total</Pill>
            <Pill>
              {budget.itemCount} partidas en {budget.components.length} componentes
            </Pill>
            <Pill>
              {schedule.totalMonths} meses · {project.budgetSettings.contingencyPct} % imprevistos
            </Pill>
          </>
        ) : null
      }
      description="Cada partida se calcula como cantidad × tiempo de uso (meses) × costo mensual. Todo es editable: cambia cantidades, meses o costos y los subtotales, el total, los imprevistos y el desembolso por mes se recalculan al instante."
      actions={
        <>
          {project.activities.length > 0 ? (
            <a href={`/api/proyectos/${project.id}/excel`} className="btn btn-secondary">
              <Download size={14} aria-hidden="true" />
              Excel
            </a>
          ) : null}
          <RegenerateButton stage="budget" sectionLabel="el presupuesto" />
        </>
      }
    />

    );

  if (project.activities.length === 0) {
    return (
      <div className="page">
        {header}
        <EmptyState
          title="Aún no hay actividades que presupuestar"
          description="El presupuesto se arma por actividad: talento humano, equipos, materiales, servicios y tecnologías. Primero genera o crea actividades; después podrás agregar partidas aquí o pedirle a la IA que las estime."
          action={
            <Link href={`${base}/actividades`} className="btn btn-secondary">
              Ir a actividades
            </Link>
          }
        />
      </div>
    );
  }

  const averageMonthly = budget.totalMonths > 0 ? budget.subtotal / budget.totalMonths : 0;

  return (
    <div className="page page-wide">
      {header}

      <div className="flex flex-col gap-6">
        {/* Cifras clave */}
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Cifras del presupuesto">
          <div className="tile">
            <p className="kpi-label">Presupuesto total</p>
            <p className="kpi-value mt-1">{formatMoney(budget.total, currency)}</p>
            <p className="mt-1 text-[12px] leading-snug text-muted">
              Incluye {formatMoney(budget.contingency, currency)} de imprevistos
            </p>
          </div>
          <div className="tile">
            <p className="kpi-label">Subtotal actividades</p>
            <p className="kpi-value mt-1">{formatMoney(budget.subtotal, currency)}</p>
            <p className="mt-1 text-[12px] leading-snug text-muted">{budget.itemCount} partidas registradas</p>
          </div>
          <div className="tile">
            <p className="kpi-label">Imprevistos</p>
            <div className="mt-1 flex items-baseline gap-1.5">
              <NumberInput
                value={budget.contingencyPct}
                onValueChange={(v) =>
                  update((d) => {
                    d.budgetSettings.contingencyPct = Math.min(50, Math.round(v * 10) / 10);
                  })
                }
                min={0}
                max={50}
                step={0.5}
                decimal
                className="!h-9 !w-[74px] !text-[20px] !font-semibold"
                aria-label="Porcentaje de imprevistos"
              />
              <span className="text-[20px] font-semibold tracking-[-0.02em]">%</span>
              <span className="ml-1 text-[13px] text-muted tabular">
                = {formatMoney(budget.contingency, currency)}
              </span>
            </div>
            <p className="mt-1 text-[12px] leading-snug text-muted">Se aplica sobre el subtotal (máx. 50 %).</p>
          </div>
          <div className="tile">
            <p className="kpi-label">Promedio mensual</p>
            <p className="kpi-value mt-1">{formatMoneyCompact(averageMonthly, currency)}</p>
            <p className="mt-1 text-[12px] leading-snug text-muted">
              Subtotal repartido en {budget.totalMonths} meses de cronograma
            </p>
          </div>
        </section>

        {/* Gráficos */}
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="card" aria-labelledby="bud-cat">
            <div className="card-head">
              <h2 id="bud-cat" className="section-title">
                Distribución por categoría
              </h2>
              <span className="text-[12px] text-muted">Sobre el subtotal</span>
            </div>
            <div className="card-body">
              <CategoryBars categories={budget.categories} subtotal={budget.subtotal} currency={currency} />
            </div>
          </section>

          <section className="card" aria-labelledby="bud-month">
            <div className="card-head">
              <h2 id="bud-month" className="section-title">
                Desembolso mensual estimado
              </h2>
              <span className="text-[12px] text-muted">Reparto lineal por actividad</span>
            </div>
            <div className="card-body">
              <MonthlyDisbursement monthly={budget.monthly} currency={currency} />
            </div>
          </section>
        </div>

        {/* Resumen por componente */}
        <section className="card" aria-labelledby="bud-summary">
          <div className="card-head">
            <h2 id="bud-summary" className="section-title">
              Resumen por componente
            </h2>
            <span className="text-[12px] text-muted">Subtotales sin imprevistos</span>
          </div>
          <div className="table-wrap !rounded-none !border-0">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col" style={{ width: 64 }}>
                    Código
                  </th>
                  <th scope="col">Componente</th>
                  <th scope="col" className="num">
                    Actividades
                  </th>
                  <th scope="col" className="num">
                    Partidas
                  </th>
                  <th scope="col" className="num">
                    Subtotal
                  </th>
                  <th scope="col" className="num">
                    Participación
                  </th>
                </tr>
              </thead>
              <tbody>
                {budget.components.map((g) => (
                  <tr key={g.componentId}>
                    <td>
                      <span className="code">{g.code}</span>
                    </td>
                    <td className="font-medium">{g.name || 'Componente sin nombre'}</td>
                    <td className="num tabular">{g.activities.length}</td>
                    <td className="num tabular">{g.activities.reduce((n, r) => n + r.items.length, 0)}</td>
                    <td className="num tabular">{formatMoney(g.subtotal, currency)}</td>
                    <td className="num tabular">
                      {formatPct(budget.subtotal > 0 ? g.subtotal / budget.subtotal : 0, 0)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={4}>Subtotal</td>
                  <td className="num tabular">{formatMoney(budget.subtotal, currency)}</td>
                  <td className="num tabular">
                    {formatPct(budget.subtotal > 0 ? 1 : 0, 0)}
                  </td>
                </tr>
                <tr>
                  <td colSpan={4}>Imprevistos ({budget.contingencyPct} %)</td>
                  <td className="num tabular">{formatMoney(budget.contingency, currency)}</td>
                  <td className="num" />
                </tr>
                <tr>
                  <td colSpan={4} className="!font-semibold">
                    Total
                  </td>
                  <td className="num !font-semibold tabular">{formatMoney(budget.total, currency)}</td>
                  <td className="num" />
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* Detalle editable */}
        <section aria-labelledby="bud-detail">
          <div className="mb-3">
            <h2 id="bud-detail" className="section-title">
              Detalle por actividad
            </h2>
            <p className="mt-1 text-[13px] text-muted">
              Cada fila es una partida: categoría, descripción, unidad, cantidad, meses de uso y costo mensual. El
              total de la fila se calcula automáticamente.
            </p>
          </div>

          <div className="flex flex-col gap-7">
            {budget.components.map((group) => (
              <div key={group.componentId} className="flex flex-col gap-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-2">
                  <div className="flex min-w-0 items-baseline gap-2">
                    <span className="code">{group.code}</span>
                    <h3 className="text-[14.5px] font-semibold leading-snug">
                      {group.name || 'Componente sin nombre'}
                    </h3>
                  </div>
                  <span className="text-[13px] text-muted tabular">
                    Subtotal componente:{' '}
                    <span className="font-medium text-text">{formatMoney(group.subtotal, currency)}</span>
                  </span>
                </div>

                {group.activities.length === 0 ? (
                  <p className="rounded-[8px] border border-dashed border-border px-4 py-4 text-[12.5px] text-muted">
                    Sin actividades en este componente.
                  </p>
                ) : (
                  group.activities.map(({ activity, items, subtotal }) => (
                    <article key={activity.id} id={`act-${activity.id}`} className="card scroll-mt-4">
                      <div className="card-head">
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <span className="code">{activity.code}</span>
                          <h4 className="text-[14px] font-semibold leading-snug">
                            {activity.name || 'Actividad sin nombre'}
                          </h4>
                          <span className="text-[12px] text-muted">
                            Mes {activity.startMonth}–{activity.startMonth + activity.durationMonths - 1} ·{' '}
                            {activity.durationMonths} {activity.durationMonths === 1 ? 'mes' : 'meses'}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-[13px] font-medium tabular" title="Subtotal de la actividad">
                            {formatMoney(subtotal, currency)}
                          </span>
                          <Button variant="secondary" size="sm" onClick={() => addItem(activity)}>
                            <Plus size={14} aria-hidden="true" />
                            Agregar partida
                          </Button>
                        </div>
                      </div>

                      {items.length === 0 ? (
                        <div className="px-4 py-5 text-[13px] text-muted">
                          Esta actividad no tiene partidas. Usa “Agregar partida” o regenera el presupuesto con IA.
                        </div>
                      ) : (
                        <div className="table-wrap !rounded-none !border-0">
                          <table className="table table-compact" style={{ minWidth: 920 }}>
                            <thead>
                              <tr>
                                <th scope="col" style={{ width: 140 }}>
                                  Categoría
                                </th>
                                <th scope="col">Descripción</th>
                                <th scope="col" style={{ width: 92 }}>
                                  Unidad
                                </th>
                                <th scope="col" className="num" style={{ width: 82 }}>
                                  Cantidad
                                </th>
                                <th scope="col" className="num" style={{ width: 78 }}>
                                  Meses
                                </th>
                                <th scope="col" className="num" style={{ width: 124 }}>
                                  Costo / mes
                                </th>
                                <th scope="col" className="num" style={{ width: 124 }}>
                                  Total
                                </th>
                                <th scope="col" style={{ width: 36 }}>
                                  <span className="sr-only">Acciones</span>
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {items.map(({ item, total }) => (
                                <tr key={item.id}>
                                  <td>
                                    <select
                                      className="select select-sm"
                                      value={item.category}
                                      aria-label={`Categoría de ${item.description || 'la partida'}`}
                                      onChange={(e) =>
                                        patchItem(activity.id, item.id, (i) => {
                                          i.category = e.target.value as BudgetCategory;
                                        })
                                      }
                                    >
                                      {BUDGET_CATEGORIES.map((c) => (
                                        <option key={c.id} value={c.id}>
                                          {c.label}
                                        </option>
                                      ))}
                                    </select>
                                  </td>
                                  <td>
                                    <input
                                      className="input input-sm"
                                      value={item.description}
                                      placeholder="Descripción de la partida"
                                      aria-label={`Descripción de la partida (${categoryLabel(item.category)})`}
                                      onChange={(e) =>
                                        patchItem(activity.id, item.id, (i) => {
                                          i.description = e.target.value;
                                        })
                                      }
                                    />
                                  </td>
                                  <td>
                                    <input
                                      className="input input-sm"
                                      value={item.unit}
                                      placeholder="unidad"
                                      aria-label="Unidad de medida"
                                      onChange={(e) =>
                                        patchItem(activity.id, item.id, (i) => {
                                          i.unit = e.target.value;
                                        })
                                      }
                                    />
                                  </td>
                                  <td>
                                    <NumberInput
                                      className="input-sm"
                                      value={item.quantity}
                                      decimal
                                      min={0}
                                      max={1_000_000}
                                      aria-label={`Cantidad de ${item.description || 'la partida'}`}
                                      onValueChange={(v) =>
                                        patchItem(activity.id, item.id, (i) => {
                                          i.quantity = v;
                                        })
                                      }
                                    />
                                  </td>
                                  <td>
                                    <NumberInput
                                      className="input-sm"
                                      value={item.months}
                                      min={1}
                                      max={120}
                                      aria-label={`Meses de uso de ${item.description || 'la partida'}`}
                                      onValueChange={(v) =>
                                        patchItem(activity.id, item.id, (i) => {
                                          i.months = v;
                                        })
                                      }
                                    />
                                  </td>
                                  <td>
                                    <NumberInput
                                      className="input-sm"
                                      value={item.monthlyCost}
                                      decimal
                                      min={0}
                                      max={1_000_000_000}
                                      aria-label={`Costo mensual de ${item.description || 'la partida'}`}
                                      onValueChange={(v) =>
                                        patchItem(activity.id, item.id, (i) => {
                                          i.monthlyCost = v;
                                        })
                                      }
                                    />
                                  </td>
                                  <td className="num font-medium">
                                    {formatMoney(itemTotal(item), currency)}
                                    <span className="block text-[11px] font-normal text-muted">
                                      {item.quantity} × {item.months} × {formatMoney(item.monthlyCost, currency)}
                                    </span>
                                  </td>
                                  <td>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      iconOnly
                                      aria-label={`Eliminar partida ${item.description || ''}`}
                                      title="Eliminar partida"
                                      onClick={() => removeItem(activity.id, item.id)}
                                    >
                                      <Trash2 size={14} aria-hidden="true" />
                                    </Button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                            <tfoot>
                              <tr>
                                <td colSpan={6}>Subtotal actividad {activity.code}</td>
                                <td className="num tabular">{formatMoney(subtotal, currency)}</td>
                                <td />
                              </tr>
                            </tfoot>
                          </table>
                        </div>
                      )}
                    </article>
                  ))
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
