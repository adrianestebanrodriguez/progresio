'use client';

import { formatMoney, formatMoneyCompact } from '@/lib/format';
import type { Currency } from '@/lib/types';
import type { MonthlyRow } from '@/lib/budget';

export function MonthlyDisbursement({
  monthly,
  currency,
}: {
  monthly: MonthlyRow[];
  currency: Currency;
}) {
  const max = Math.max(...monthly.map((m) => m.amount), 0);
  const peak = monthly.reduce<MonthlyRow | null>(
    (best, m) => (!best || m.amount > best.amount ? m : best),
    null,
  );
  const labelEvery = monthly.length > 18 ? 3 : monthly.length > 12 ? 2 : 1;

  if (monthly.length === 0 || max <= 0) {
    return (
      <p className="text-[13px] text-muted">
        Aún no hay desembolsos. Agrega partidas con costo mensual a las actividades para ver el flujo por mes.
      </p>
    );
  }

  return (
    <figure className="m-0">
      <div
        className="flex h-[190px] items-end gap-[3px] border-b border-border pb-px"
        role="img"
        aria-label={`Desembolso mensual estimado. Máximo ${formatMoney(max, currency)} en ${peak?.label ?? ''}.`}
      >
        {monthly.map((m, i) => {
          const h = max > 0 ? Math.max(m.amount > 0 ? 2 : 0, (m.amount / max) * 100) : 0;
          return (
            <div key={m.key} className="group relative flex h-full min-w-0 flex-1 flex-col justify-end">
              <div
                className="w-full rounded-t-[3px] transition-colors"
                style={{
                  height: `${h}%`,
                  background: m.amount > 0 ? 'var(--chart-1)' : 'transparent',
                  opacity: 0.9,
                }}
                title={`${m.label}: ${formatMoney(m.amount, currency)} · acumulado ${formatMoney(m.cumulative, currency)}`}
              />
              {(monthly.length <= 14 || i % labelEvery === 0 || i === monthly.length - 1) && (
                <span
                  className="pointer-events-none absolute -top-4 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-[4px] border border-border bg-surface px-1.5 py-0.5 text-[11px] text-text tabular shadow-none group-hover:block"
                  aria-hidden="true"
                >
                  {formatMoneyCompact(m.amount, currency)}
                </span>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-1.5 flex gap-[3px]" aria-hidden="true">
        {monthly.map((m, i) => (
          <span
            key={m.key}
            className="min-w-0 flex-1 overflow-visible whitespace-nowrap text-center text-[10.5px] leading-tight text-muted"
          >
            {i % labelEvery === 0 || i === monthly.length - 1 ? (
              <span className="inline-block">{m.short.split(' ')[0]}</span>
            ) : (
              <span className="inline-block opacity-0">·</span>
            )}
            {(i === 0 || m.key.slice(5) === '01') && i % labelEvery === 0 ? null : null}
          </span>
        ))}
      </div>

      <figcaption className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted">
        <span>
          Pico: <span className="font-medium text-text tabular">{formatMoney(peak?.amount ?? 0, currency)}</span>{' '}
          en {peak?.label}
        </span>
        <span>
          Total desembolsado en {monthly.length} meses:{' '}
          <span className="font-medium text-text tabular">
            {formatMoney(monthly[monthly.length - 1]?.cumulative ?? 0, currency)}
          </span>
        </span>
        <span className="text-[11.5px]">Pasa el cursor sobre una barra para ver el mes y su acumulado.</span>
      </figcaption>

      <details className="mt-3">
        <summary className="cursor-pointer text-[12.5px] font-medium text-accent">Ver tabla mes a mes</summary>
        <div className="table-wrap mt-2">
          <table className="table table-compact">
            <thead>
              <tr>
                <th scope="col">Mes</th>
                <th scope="col" className="num">
                  Desembolso
                </th>
                <th scope="col" className="num">
                  Acumulado
                </th>
              </tr>
            </thead>
            <tbody>
              {monthly.map((m) => (
                <tr key={m.key}>
                  <td className="capitalize">{m.label}</td>
                  <td className="num">{formatMoney(m.amount, currency)}</td>
                  <td className="num">{formatMoney(m.cumulative, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
