export function Spinner({ className }: { className?: string }) {
  return <span className={className ? `spinner ${className}` : 'spinner'} role="status" aria-label="Cargando" />;
}
