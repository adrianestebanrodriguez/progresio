import type { ReactNode } from 'react';

export function PageHeader({
  title,
  description,
  actions,
  meta,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  meta?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
      <div className="min-w-0">
        <h1 className="page-title">{title}</h1>
        {meta ? <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">{meta}</div> : null}
        {description ? (
          <p className="mt-2 max-w-3xl text-[13.5px] leading-relaxed text-muted">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
