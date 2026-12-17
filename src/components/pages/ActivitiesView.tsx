'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { uid } from '@/lib/id';
import { itemTotal, computeSchedule } from '@/lib/budget';
import { formatMoney, formatNumber } from '@/lib/format';
import { useCurrentProject, useProjectStore } from '@/lib/store/projectStore';
import type { Activity, LogframeComponent } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Field } from '@/components/ui/Field';
import { Pill } from '@/components/ui/Pill';
import { StringListEditor } from '@/components/ui/StringListEditor';
import { PageHeader } from '@/components/workspace/PageHeader';
import { RegenerateButton } from '@/components/workspace/RegenerateButton';

function activityTotal(a: Activity): number {
  return a.budgetItems.reduce((sum, item) => sum + itemTotal(item), 0);
}

function nextActivityCode(componentIndex: number, activities: Activity[]): string {
  const prefix = `${componentIndex + 1}.`;
  let max = 0;
  for (const a of activities) {
    if (!a.code.startsWith(prefix)) continue;
    const n = parseInt(a.code.slice(prefix.length), 10);
    if (Number.isFinite(n) && n > max) max = n;
  }
  return `${prefix}${max + 1}`;
}

export function ActivitiesView() {
  const project = useCurrentProject();
  const base = `/proyecto/${project.id}`;
  const components = project.logframe?.components ?? [];
  const activities = project.activities;
  const schedule = computeSchedule(activities, project.meta.startDate);

  const update = (recipe: (draft: typeof project) => void) => useProjectStore.getState().update(recipe);

  const patch = (id: string, recipe: (a: Activity) => void) =>
    update((d) => {
      const a = d.activities.find((x) => x.id === id);
      if (a) recipe(a);
    });

  const addActivity = (component: LogframeComponent) => {
    update((d) => {
      const idx = d.logframe?.components.findIndex((c) => c.id === component.id) ?? 0;
      const safeIdx = Math.max(0, idx);
      const code = nextActivityCode(safeIdx, d.activities);
      d.activities.push({
        id: uid('act'),
        componentId: component.id,
        code,
        name: '',
        description: '',
        responsible: '',
        resultIndicators: [''],
        assumptions: [''],
        startMonth: 1,
        durationMonths: 3,
        budgetItems: [],
      });
    });
  };

  const removeActivity = (id: string) =>
    update((d) => {
      d.activities = d.activities.filter((a) => a.id !== id);
    });

  const grouped = useMemo(() => {
    const groups = components.map((c) => ({
      component: c,
      items: activities.filter((a) => a.componentId === c.id),
    }));
    const known = new Set(components.map((c) => c.id));
    const orphans = activities.filter((a) => !known.has(a.componentId));
    return { groups, orphans };
  }, [activities, components]);

  const header = (
    <PageHeader
      title="Actividades"
      meta={
        activities.length > 0 ? (
          <>
            <Pill>{activities.length} actividades</Pill>
            <Pill>{formatNumber(schedule.totalMonths)} meses de cronograma</Pill>
            <Pill>
              {formatMoney(
                activities.reduce((sum, a) => sum + activityTotal(a), 0),
                project.meta.currency,
              )}{' '}
              presupuestados
            </Pill>
          </>
        ) : null
      }
      description="Cada actividad define qué se hará, quién responde, cómo se medirá el resultado (indicador), bajo qué supuestos y cuándo. El presupuesto de cada actividad se detalla en la sección Presupuesto."
      actions={
        <>
          <Link href={`${base}/presupuesto`} className="btn btn-secondary">
            Ir a presupuesto
          </Link>
          <RegenerateButton stage="activities" sectionLabel="las actividades" />
        </>
      }
    />
  );

  if (activities.length === 0 && components.length === 0) {
    return (
      <div className="page">
        {header}
        <EmptyState
          title="Aún no hay actividades"
          description="Las actividades se derivan de los componentes del marco lógico. Primero define la matriz de marco lógico; si la construcción está en curso, las actividades aparecerán al terminar esa etapa."
          action={
            <Link href={base} className="btn btn-secondary">
              Ver progreso de la construcción
            </Link>
          }
        />
      </div>
    );
  }

  const renderActivity = (a: Activity, index: number) => {
    const total = activityTotal(a);
    return (
      <li key={a.id} className="card">
        <div className="card-body flex flex-col gap-4">
          <div className="flex items-start gap-2">
            <div className="w-[76px] shrink-0">
              <Field label="Código" htmlFor={`act-code-${a.id}`}>
                <input
                  id={`act-code-${a.id}`}
                  className="input input-sm mono"
                  value={a.code}
                  aria-label={`Código de la actividad ${index + 1}`}
                  onChange={(e) => patch(a.id, (x) => void (x.code = e.target.value))}
                />
              </Field>
            </div>
            <div className="min-w-0 flex-1">
              <Field label={`Actividad ${index + 1}`} htmlFor={`act-name-${a.id}`}>
                <input
                  id={`act-name-${a.id}`}
                  className="input font-medium"
                  value={a.name}
                  placeholder="Nombre de la actividad"
                  onChange={(e) => patch(a.id, (x) => void (x.name = e.target.value))}
                />
              </Field>
            </div>
            <div className="flex shrink-0 items-center gap-1 pt-[22px]">
              {total > 0 ? (
                <span className="hidden text-[12px] text-muted tabular sm:inline" title="Presupuesto de la actividad">
                  {formatMoney(total, project.meta.currency)}
                </span>
              ) : null}
              <Button
                variant="ghost"
                size="sm"
                iconOnly
                aria-label={`Eliminar actividad ${a.code || index + 1}`}
                title="Eliminar actividad"
                onClick={() => removeActivity(a.id)}
              >
                <Trash2 size={15} aria-hidden="true" />
              </Button>
            </div>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,260px)]">
            <Field label="Descripción" htmlFor={`act-desc-${a.id}`}>
              <textarea
                id={`act-desc-${a.id}`}
                className="textarea textarea-sm min-h-[60px]"
                value={a.description}
                placeholder="Cómo se ejecuta la actividad, paso a paso"
                onChange={(e) => patch(a.id, (x) => void (x.description = e.target.value))}
              />
            </Field>
            <div className="flex flex-col gap-3.5">
              <Field label="Responsable" htmlFor={`act-resp-${a.id}`}>
                <input
                  id={`act-resp-${a.id}`}
                  className="input"
                  value={a.responsible}
                  placeholder="Entidad, equipo o rol"
                  onChange={(e) => patch(a.id, (x) => void (x.responsible = e.target.value))}
                />
              </Field>
              {components.length > 0 ? (
                <Field label="Componente" htmlFor={`act-comp-${a.id}`}>
                  <select
                    id={`act-comp-${a.id}`}
                    className="select"
                    value={a.componentId}
                    onChange={(e) => patch(a.id, (x) => void (x.componentId = e.target.value))}
                  >
                    {!components.some((c) => c.id === a.componentId) ? (
                      <option value={a.componentId}>Sin componente</option>
                    ) : null}
                    {components.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} · {c.name || 'Componente sin nombre'}
                      </option>
                    ))}
                  </select>
                </Field>
              ) : null}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <p className="label">Indicadores de resultado</p>
              <StringListEditor
                value={a.resultIndicators}
                compact
                ariaLabel={`Indicador de resultado de la actividad ${a.code || index + 1}`}
                placeholder="Ej.: 40 huertas familiares con cosecha continua a partir del mes 6"
                addLabel="Agregar indicador"
                onChange={(next) => patch(a.id, (x) => void (x.resultIndicators = next))}
              />
            </div>
            <div>
              <p className="label">Supuestos</p>
              <StringListEditor
                value={a.assumptions}
                compact
                ariaLabel={`Supuesto de la actividad ${a.code || index + 1}`}
                placeholder="Condición externa necesaria para que la actividad funcione"
                addLabel="Agregar supuesto"
                onChange={(next) => patch(a.id, (x) => void (x.assumptions = next))}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-3 border-t border-rule pt-3.5">
            <div className="w-[104px]">
              <Field label="Inicio (mes)" htmlFor={`act-start-${a.id}`}>
                <input
                  id={`act-start-${a.id}`}
                  type="number"
                  min={1}
                  max={120}
                  className="input input-sm input-num"
                  value={a.startMonth}
                  onChange={(e) =>
                    patch(a.id, (x) => {
                      const n = Math.round(Number(e.target.value));
                      x.startMonth = Number.isFinite(n) ? Math.max(1, Math.min(120, n)) : 1;
                    })
                  }
                />
              </Field>
            </div>
            <div className="w-[104px]">
              <Field label="Duración (meses)" htmlFor={`act-dur-${a.id}`}>
                <input
                  id={`act-dur-${a.id}`}
                  type="number"
                  min={1}
                  max={120}
                  className="input input-sm input-num"
                  value={a.durationMonths}
                  onChange={(e) =>
                    patch(a.id, (x) => {
                      const n = Math.round(Number(e.target.value));
                      x.durationMonths = Number.isFinite(n) ? Math.max(1, Math.min(120, n)) : 1;
                    })
                  }
                />
              </Field>
            </div>
            <p className="pb-1.5 text-[12px] text-muted">
              Mes {a.startMonth} a {a.startMonth + a.durationMonths - 1} del proyecto
            </p>
            <div className="ml-auto pb-1">
              <Link
                href={`${base}/presupuesto#act-${a.id}`}
                className="text-[12.5px] font-medium text-accent underline-offset-2 hover:underline"
              >
                Editar presupuesto de esta actividad →
              </Link>
            </div>
          </div>
        </div>
      </li>
    );
  };

  return (
    <div className="page">
      {header}

      <div className="flex flex-col gap-8">
        {grouped.groups.map((group, ci) => (
          <section key={group.component.id} aria-labelledby={`grp-${group.component.id}`}>
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
              <div className="flex min-w-0 items-start gap-2">
                <span className="code mt-0.5">{group.component.code || `C${ci + 1}`}</span>
                <div className="min-w-0">
                  <h2 id={`grp-${group.component.id}`} className="section-title">
                    {group.component.name || `Componente ${ci + 1}`}
                  </h2>
                  <p className="mt-0.5 text-[12.5px] text-muted">
                    {group.items.length} {group.items.length === 1 ? 'actividad' : 'actividades'}
                  </p>
                </div>
              </div>
              <Button variant="secondary" size="sm" onClick={() => addActivity(group.component)}>
                <Plus size={14} aria-hidden="true" />
                Agregar actividad
              </Button>
            </div>

            {group.items.length === 0 ? (
              <p className="rounded-[8px] border border-dashed border-border px-4 py-5 text-[13px] text-muted">
                Este componente todavía no tiene actividades.
              </p>
            ) : (
              <ul className="flex flex-col gap-3">
                {group.items.map((a, i) => renderActivity(a, i))}
              </ul>
            )}
          </section>
        ))}

        {grouped.orphans.length > 0 ? (
          <section aria-labelledby="grp-orphans">
            <div className="mb-3">
              <h2 id="grp-orphans" className="section-title">
                Sin componente
              </h2>
              <p className="mt-0.5 text-[12.5px] text-muted">
                Estas actividades no están asociadas a un componente del marco lógico.
              </p>
            </div>
            <ul className="flex flex-col gap-3">
              {grouped.orphans.map((a, i) => renderActivity(a, i))}
            </ul>
          </section>
        ) : null}

        {activities.length === 0 ? (
          <EmptyState
            title="Los componentes aún no tienen actividades"
            description="Agrega la primera actividad a un componente o regenera las actividades con IA."
          />
        ) : null}
      </div>
    </div>
  );
}
