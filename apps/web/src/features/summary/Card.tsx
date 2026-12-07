import type { ReactNode } from "react";

export function Card({
  title,
  titleClass = "text-text-primary",
  aside,
  className = "",
  children,
}: {
  title: string;
  titleClass?: string;
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className={`rounded-[22px] bg-surface-card p-5 shadow-xs ${className}`}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className={`text-[15px] font-semibold ${titleClass}`}>{title}</h2>
        {aside && <div className="text-xs text-text-secondary">{aside}</div>}
      </div>
      {children}
    </section>
  );
}

export function Meter({
  label,
  value,
  ratio,
  barClass,
}: {
  label: string;
  value: string;
  ratio: number | null;
  barClass: string;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="text-text-secondary">{label}</span>
        <span className="tabular-nums font-semibold text-text-primary">{value}</span>
      </div>
      <div aria-hidden="true" className="mt-1.5 h-1.5 rounded-full bg-surface-subtle">
        {ratio != null && (
          <div
            className={`h-full rounded-full ${barClass}`}
            style={{ width: `${Math.min(Math.max(ratio, 0), 1) * 100}%` }}
          />
        )}
      </div>
    </div>
  );
}

export function Ring({
  segments,
  children,
}: {
  segments: Array<{ share: number; fill: number; strokeClass: string }>;
  children: ReactNode;
}) {
  let offset = 0;
  return (
    <div className="relative h-40 w-40 shrink-0">
      <svg viewBox="0 0 100 100" aria-hidden="true" className="h-full w-full -rotate-90">
        <circle
          cx="50"
          cy="50"
          r="44"
          fill="none"
          strokeWidth="7"
          className="stroke-surface-subtle"
        />
        {segments.map(({ share, fill, strokeClass }) => {
          const start = offset;
          offset += share;
          const length = share * Math.min(Math.max(fill, 0), 1);
          if (length === 0) return null;
          return (
            <circle
              key={strokeClass}
              cx="50"
              cy="50"
              r="44"
              fill="none"
              strokeWidth="7"
              pathLength="1"
              strokeDasharray={`${length} ${1 - length}`}
              strokeDashoffset={-start}
              className={strokeClass}
            />
          );
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}
