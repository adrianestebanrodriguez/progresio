import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
  className,
  optional,
}: {
  label: ReactNode;
  htmlFor?: string;
  hint?: ReactNode;
  error?: ReactNode;
  children: ReactNode;
  className?: string;
  optional?: boolean;
}) {
  return (
    <div className={cn('min-w-0', className)}>
      <label className="label" htmlFor={htmlFor}>
        {label}
        {optional ? <span className="font-normal text-muted"> · opcional</span> : null}
      </label>
      {children}
      {error ? (
        <p className="mt-1 text-[12px] leading-snug text-negative" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="hint mt-1">{hint}</p>
      ) : null}
    </div>
  );
}
