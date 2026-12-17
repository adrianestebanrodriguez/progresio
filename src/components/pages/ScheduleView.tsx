'use client';

import { useMemo } from 'react';
import { computeSchedule } from '@/lib/budget';
import { formatDateLong } from '@/lib/format';
import { useCurrentProject, useProjectStore } from '@/lib/store/projectStore';
import { Gantt } from '@/components/charts/Gantt';
import { EmptyState } from '@/components/ui/EmptyState';
import { Field } from '@/components/ui/Field';
import { Pill } from '@/components/ui/Pill';
import { PageHeader } from '@/components/workspace/PageHeader';
import { RegenerateButton } from '@/components/workspace/RegenerateButton';

export function ScheduleView() {
  const project = useCurrentProject();
  const schedule = useMemo(
    () => computeSchedule(project.activities, project.meta.startDate),
    [project.activities, project.meta.startDate],
  );

  const update = (recipe: (draft: typeof project) => void) => useProjectStore.getState().update(recipe);

  const patchActivity = (activityId: string, patch: { startMonth?: number; durationMonths?: number }) =>
    update((d) => {
      const a = d.activities.find((x) => x.id === activityId);
      if (!a) return;
      if (patch.startMonth !== undefined) a.startMonth = patch.startMonth;
      if (patch.durationMonths !== undefined) a.durationMonths = patch.durationMonths;
    });

  const firstMonth = schedule.months[0];
  const lastMonth = schedule.months[schedule.months.length - 1];
  const active = project.activities.length;

  const longest = [...project.activities]
    .sort((a, b) => b.durationMonths - a.durationMonths)
    .slice(0, 1)[0];

  return (
    <div className="page page-wide">
      <PageHeader
        title="Cronograma"
        meta={
          active > 0 ? (
            <>
              <Pill>{active} actividades</Pill>
              <Pill tone="accent">{schedule.totalMonths} meses</Pill>
              <Pill>
                {firstMonth?.label} – {lastMonth?.label}
              </Pill>
              {longest ? <Pill>Más larga: {longest.code} ({longest.durationMonths} meses)</Pill> : null}
            </>
          ) : null
        }
        description="Cada actividad ocupa una barra desde su mes de inicio durante su duración. Edita el inicio y la duración en la tabla o directamente en los campos de cada fila: las barras y las fechas se recalculan al instante."
        actions={<RegenerateButton stage="activities" sectionLabel="las actividades y su cronograma" />}
      />

      {active === 0 ? (
        <EmptyState
          title="Aún no hay actividades que programar"
          description="Cuando existan actividades, aquí verás el diagrama de Gantt con sus fechas editables. Puedes generarlas con IA desde la sección Actividades."
        />
      ) : (
        <div className="flex flex-col gap-6">
          <section className="card" aria-labelledby="sched-params">
            <div className="card-head">
              <h2 id="sched-params" className="section-title">
                Parámetros del cronograma
              </h2>
              <span className="text-[12px] text-muted">
                {formatDateLong(project.meta.startDate)} →{' '}
                {lastMonth ? formatDateLong(`${lastMonth.key}-01`) : '—'}
              </span>
            </div>
            <div className="card-body grid gap-4 sm:grid-cols-[220px_minmax(0,1fr)] sm:items-end">
              <Field
                label="Inicio del proyecto"
                htmlFor="sched-start"
                hint="Primer mes de ejecución. Mueve todas las fechas del calendario."
              >
                <input
                  id="sched-start"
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
              <div className="grid grid-cols-3 gap-3">
                <div className="tile !p-3">
                  <p className="kpi-label">Duración total</p>
                  <p className="mt-0.5 text-[19px] font-semibold tabular">{schedule.totalMonths} meses</p>
                </div>
                <div className="tile !p-3">
                  <p className="kpi-label">Inicio</p>
                  <p className="mt-0.5 text-[15px] font-medium">{firstMonth?.label}</p>
                </div>
                <div className="tile !p-3">
                  <p className="kpi-label">Fin estimado</p>
                  <p className="mt-0.5 text-[15px] font-medium">{lastMonth?.label}</p>
                </div>
              </div>
            </div>
          </section>

          <section aria-labelledby="sched-gantt">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="sched-gantt" className="section-title">
                Diagrama de Gantt
              </h2>
              <p className="text-[12px] text-muted">
                Desliza horizontalmente para ver todos los meses. La columna de actividades queda fija.
              </p>
            </div>
            <Gantt activities={project.activities} schedule={schedule} onPatch={patchActivity} />
          </section>

          <section className="card" aria-labelledby="sched-table">
            <div className="card-head">
              <h2 id="sched-table" className="section-title">
                Fechas por actividad
              </h2>
            </div>
            <div className="table-wrap !rounded-t-none !border-0">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col" style={{ width: 70 }}>
                      Código
                    </th>
                    <th scope="col">Actividad</th>
                    <th scope="col">Responsable</th>
                    <th scope="col" className="num">
                      Inicio
                    </th>
                    <th scope="col" className="num">
                      Duración
                    </th>
                    <th scope="col">Desde</th>
                    <th scope="col">Hasta</th>
                  </tr>
                </thead>
                <tbody>
                  {project.activities.map((a) => {
                    const start = schedule.months[Math.max(0, Math.min(schedule.months.length - 1, a.startMonth - 1))];
                    const endIdx = Math.max(
                      0,
                      Math.min(schedule.months.length - 1, a.startMonth + a.durationMonths - 2),
                    );
                    const end = schedule.months[endIdx];
                    return (
                      <tr key={a.id}>
                        <td>
                          <span className="code">{a.code}</span>
                        </td>
                        <td className="font-medium">{a.name || 'Actividad sin nombre'}</td>
                        <td className="text-muted">{a.responsible || '—'}</td>
                        <td className="num tabular">Mes {a.startMonth}</td>
                        <td className="num tabular">{a.durationMonths} meses</td>
                        <td className="whitespace-nowrap">{start?.label}</td>
                        <td className="whitespace-nowrap">{end?.label}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
