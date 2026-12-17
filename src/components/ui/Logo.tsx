export function Logo({ showName = true, size = 22 }: { showName?: boolean; size?: number }) {
  return (
    <span className="inline-flex items-center gap-2 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M4.5 18.5 9.2 12.6 13.5 14.9 19.5 6"
          stroke="var(--text)"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="4.5" cy="18.5" r="2.1" fill="var(--text)" />
        <circle cx="9.2" cy="12.6" r="1.9" fill="var(--accent)" stroke="var(--text)" strokeWidth="1.3" />
        <circle cx="19.5" cy="6" r="2.1" fill="var(--text)" />
      </svg>
      {showName ? (
        <span className="brand-name" style={{ fontSize: size >= 24 ? 19 : 16 }}>
          Progresio
        </span>
      ) : null}
    </span>
  );
}
