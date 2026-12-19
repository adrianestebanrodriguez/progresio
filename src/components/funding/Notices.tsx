'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { AlertTriangle, Info } from 'lucide-react';
import { cn } from '@/lib/cn';

export function StaleNotice({
  children,
  href,
  linkLabel,
}: {
  children: ReactNode;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div
      className="mb-5 flex flex-col gap-2 rounded-md border border-border bg-raised px-4 py-3 text-[13px] leading-relaxed sm:flex-row sm:items-center"
      role="status"
    >
      <AlertTriangle size={16} className="shrink-0 text-warning" aria-hidden="true" />
      <p className="min-w-0 flex-1">{children}</p>
      {href && linkLabel ? (
        <Link href={href} className="btn btn-secondary btn-sm shrink-0">
          {linkLabel}
        </Link>
      ) : null}
    </div>
  );
}

export function InfoNotice({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode;
  tone?: 'neutral' | 'warning';
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex items-start gap-2.5 rounded-md border border-border px-3 py-2.5 text-[12.5px] leading-relaxed',
        tone === 'warning' ? 'bg-raised text-text' : 'bg-raised text-muted',
        className,
      )}
    >
      {tone === 'warning' ? (
        <AlertTriangle size={15} className="mt-0.5 shrink-0 text-warning" aria-hidden="true" />
      ) : (
        <Info size={15} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />
      )}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function WebRadarDisclaimer({ className }: { className?: string }) {
  return (
    <InfoNotice tone="warning" className={className}>
      <span className="font-medium text-text">Radar exploratorio, no exhaustivo.</span> Verifica la convocatoria
      vigente antes de aplicar. Las fuentes enlazadas son la única base de los datos de cada ficha.
    </InfoNotice>
  );
}
