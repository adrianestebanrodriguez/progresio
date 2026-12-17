'use client';

import { formatMoney, formatPct } from '@/lib/format';
import type { Currency } from '@/lib/types';
import type { CategoryBudgetRow } from '@/lib/budget';

const COLORS: Record<string, string> = {
  talento: 'var(--chart-1)',
  equipos: 'var(--chart-2)',
  materiales: 'var(--chart-3)',
  servicios: 'var(--chart-4)',
  tecnologia: 'var(--chart-5)',
};

export function CategoryBars({
  categories,
  subtotal,
  currency,
}: {
  categories: CategoryBudgetRow[];
  subtotal: number;
  currency: Currency;
}) {
  const max = Math.max(...categories.map((c) => c.subtotal), 0);
  const active = categories.filter((c) => c.subtotal > 0);

  return (
    <div className="flex flex-col gap-4">
      {active.length > 0 && subtotal > 0 ? (
        <div
          className="flex h-2.5 w-full overflow-hidden rounded-full bg-active"
          role="img"
          aria-label="Distribución del presupuesto por categoría"
        >
          {active.map((c) => (
            <span
              key={c.category}
              style={{ width: `${c.share * 100}%`, background: COLORS[c.category] ?? 'var(--chart-1)' }}
              title={`${c.label}: ${formatPct(c.share)}`}
            />
          ))}
        </div>
      ) : null}

      <ul className="flex flex-col gap-2.5">
        {categories.map((c) => (
          <li key={c.category} className="grid grid-cols-[110px_minmax(0,1fr)_auto] items-center gap-3">
            <span className="flex min-w-0 items-center gap-2 text-[12.5px]">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ background: COLORS[c.category] ?? 'var(--chart-1)', opacity: c.subtotal > 0 ? 1 : 0.3 }}
                aria-hidden="true"
              />
              <span className="truncate" title={c.label}>
                {c.label}
              </span>
            </span>
            <span className="bar-track" aria-hidden="true">
              <span
                className="bar-fill block"
                style={{
                  width: max > 0 ? `${(c.subtotal / max) * 100}%` : '0%',
                  background: COLORS[c.category] ?? 'var(--chart-1)',
                }}
              />
            </span>
            <span className="flex min-w-[128px] items-baseline justify-end gap-2 text-[12.5px]">
              <span className="font-medium tabular">{formatMoney(c.subtotal, currency)}</span>
              <span className="w-11 text-right text-[11.5px] text-muted tabular">{formatPct(c.share, 0)}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
