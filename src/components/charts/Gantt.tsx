'use client';

import { useMemo } from 'react';
import type { Activity } from '@/lib/types';
import type { ScheduleInfo } from '@/lib/budget';

function barClass(position: 'single' | 'start' | 'mid' | 'end'): string {
  switch (position) {
    case 'single':
      return 'gantt-bar';
    case 'start':
      return 'gantt-bar gantt-bar-start';
    case 'mid':
      return 'gantt-bar-cont';
    case 'end':
      return 'gantt-bar gantt-bar-end';
  }
}

export function Gantt({
  activities,
  schedule,
  onPatch,
}: {
  activities: Activity[];
  schedule: ScheduleInfo;
  onPatch: (activityId: string, patch: { startMonth?: number; durationMonths?: number }) => void;
}) {
  const months = schedule.months;

  const yearGroups = useMemo(() => {
    const groups: Array<{ year: string; span: number }> = [];
    for (const m of months) {
      const year = m.key.slice(0, 4);
      const last = groups[groups.length - 1];
      if (last && last.year === year) last.span += 1;
      else groups.push({ year, span: 1 });
    }
    return groups;
  }, [months]);

  if (activities.length === 0) {
    return (
      <p className="rounded-[8px] border border-dashed border-border px-4 py-6 text-center text-[13px] text-muted">
        Sin actividades para programar.
      </p>
    );
  }

  return (
    <div className="gantt-scroll">
      <table className="gantt-table">
        <thead>
          <tr className="gantt-head">
            <th rowSpan={2} className="gantt-sticky !text-left" style={{ minWidth: 250, paddingLeft: 10 }}>
              Actividad
            </th>
            <th rowSpan={2} style={{ width: 74 }}>
              Inicio
            </th>
            <th rowSpan={2} style={{ width: 84 }}>
              Duración
            </th>
            {yearGroups.map((g) => (
              <th key={g.year} colSpan={g.span} className="!border-l !border-border">
                {g.year}
              </th>
            ))}
          </tr>
          <tr className="gantt-head">
            {months.map((m) => (
              <th key={m.key} className="gantt-cell" title={m.label}>
                {m.short.split(' ')[0]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {activities.map((a) => {
            const clippedStart = Math.max(1, Math.round(a.startMonth) || 1);
            const clippedEnd = Math.min(months.length, clippedStart + Math.max(1, Math.round(a.durationMonths) || 1) - 1);
            return (
              <tr key={a.id}>
                <td className="gantt-sticky" style={{ minWidth: 250 }}>
                  <div className="flex items-center gap-2 px-2.5 py-1" title={`${a.code} · ${a.name}`}>
                    <span className="code shrink-0">{a.code}</span>
                    <span className="truncate text-[12.5px]">{a.name || 'Actividad sin nombre'}</span>
                  </div>
                </td>
                <td className="text-center">
                  <input
                    type="number"
                    min={1}
                    max={120}
                    className="input input-sm input-num !h-7 !w-[52px] !px-1"
                    value={a.startMonth}
                    aria-label={`Mes de inicio de ${a.code}`}
                    onChange={(e) => {
                      const n = Math.round(Number(e.target.value));
                      onPatch(a.id, { startMonth: Number.isFinite(n) ? Math.max(1, Math.min(120, n)) : 1 });
                    }}
                  />
                </td>
                <td className="text-center">
                  <input
                    type="number"
                    min={1}
                    max={120}
                    className="input input-sm input-num !h-7 !w-[56px] !px-1"
                    value={a.durationMonths}
                    aria-label={`Duración en meses de ${a.code}`}
                    onChange={(e) => {
                      const n = Math.round(Number(e.target.value));
                      onPatch(a.id, { durationMonths: Number.isFinite(n) ? Math.max(1, Math.min(120, n)) : 1 });
                    }}
                  />
                </td>
                {months.map((m) => {
                  const inRange = m.index >= clippedStart && m.index <= clippedEnd;
                  if (!inRange) return <td key={m.key} className="gantt-cell" />;
                  const position: 'single' | 'start' | 'mid' | 'end' =
                    clippedStart === clippedEnd
                      ? 'single'
                      : m.index === clippedStart
                        ? 'start'
                        : m.index === clippedEnd
                          ? 'end'
                          : 'mid';
                  return (
                    <td key={m.key} className="gantt-cell" title={`${a.code} · ${m.label}`}>
                      <div className={barClass(position)} />
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
