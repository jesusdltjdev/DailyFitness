import type { ReactNode } from "react";

export function formatNumberEs(value: number): string {
  return new Intl.NumberFormat("es-ES", { useGrouping: "always" }).format(value);
}

export function formatDecimalEs(value: number): string {
  return new Intl.NumberFormat("es-ES", {
    minimumFractionDigits: value % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 1,
  }).format(value);
}

export function ChevronRightIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
      <path
        d="M6 3.5L10.5 8L6 12.5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function DumbbellIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M6.5 8V16M17.5 8V16M3.5 10V14M20.5 10V14M6.5 12H17.5"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function RunnerIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <circle cx="15" cy="5.5" r="2" fill="currentColor" />
      <path
        d="M12.5 9.5L9.5 12L12.5 14.5L11 19.5M12.5 9.5L16.5 11.5L19 9.5M12.5 9.5L9 9.5L6.5 12M12.5 14.5L16 18.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function MoonIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M19.5 14.6A7.5 7.5 0 0 1 9.4 4.5a7.5 7.5 0 1 0 10.1 10.1Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function HeartPulseIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M3.5 12.5H7.2L9.8 6.5L13.6 17.5L16.2 12.5H20.5"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function WarningCircleIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
      <path d="M12 7.5V12.8" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="12" cy="16.2" r="1.15" fill="currentColor" />
    </svg>
  );
}

export function ChevronLeftIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
      <path
        d="M10 3.5L5.5 8L10 12.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BoltIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path d="M13 2.5L5.5 13H11.5L10.5 21.5L18.5 11H12.5L13 2.5Z" fill="currentColor" />
    </svg>
  );
}

export function AppleIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M12 20.5C8.2 20.5 5 17.4 5 13.1C5 9.3 7.7 6.8 10.6 6.8C11.3 6.8 11.7 7.1 12 7.1C12.3 7.1 12.8 6.8 13.5 6.8C16.3 6.8 19 9.3 19 13.1C19 17.4 15.8 20.5 12 20.5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12 6.8C12.3 4.8 13.7 3.5 15.3 3.2"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CalendarIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" stroke="currentColor" strokeWidth="2" />
      <path
        d="M3.5 10H20.5M8 3.2V6.5M16 3.2V6.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function HeartOutlineIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M12 20C12 20 4.5 15.2 4.5 9.8C4.5 7.2 6.4 5.2 8.9 5.2C10.3 5.2 11.4 5.9 12 6.9C12.6 5.9 13.7 5.2 15.1 5.2C17.6 5.2 19.5 7.2 19.5 9.8C19.5 15.2 12 20 12 20Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ScaleIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <rect x="4" y="4" width="16" height="16" rx="4" stroke="currentColor" strokeWidth="2" />
      <path
        d="M8.5 12.5A4.2 4.2 0 0 1 15.5 12.5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path d="M12 12.5L14 9.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

export function CheckCircleSolidIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
      <circle cx="10" cy="10" r="8.5" fill="currentColor" />
      <path
        d="M6.5 10.3L8.8 12.6L13.6 7.5"
        stroke="var(--color-surface-card)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function TrendUpIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M4 16.5L9.5 11L13.5 14.5L20 7.5M20 7.5H15.5M20 7.5V12"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function StepsIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <ellipse cx="9" cy="9" rx="2.4" ry="3.8" fill="currentColor" />
      <circle cx="9" cy="15.2" r="1.4" fill="currentColor" />
      <ellipse cx="15.5" cy="13.5" rx="2.4" ry="3.8" fill="currentColor" />
      <circle cx="15.5" cy="19.5" r="1.4" fill="currentColor" />
    </svg>
  );
}

export function WindIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M3.5 9.5H15.5C17 9.5 18 8.5 18 7.2C18 5.9 17 5 15.7 5C14.7 5 13.9 5.5 13.5 6.3M3.5 13.5H19C20.2 13.5 21 14.3 21 15.4C21 16.6 20.1 17.5 18.8 17.5C17.8 17.5 17 16.9 16.7 16.1M3.5 17H11.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function DropletIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M12 3.8C12 3.8 6 10.6 6 14.6C6 17.9 8.7 20.5 12 20.5C15.3 20.5 18 17.9 18 14.6C18 10.6 12 3.8 12 3.8Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ExpandArrowsIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
      <path
        d="M10 2.5H13.5V6M6 13.5H2.5V10M13.3 2.7L9.2 6.8M2.7 13.3L6.8 9.2"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SettingsSunIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <circle cx="12" cy="12" r="3.4" stroke="currentColor" strokeWidth="1.9" />
      <path
        d="M12 3.5V5.8M12 18.2V20.5M3.5 12H5.8M18.2 12H20.5M6 6L7.6 7.6M16.4 16.4L18 18M18 6L16.4 7.6M7.6 16.4L6 18"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function DetailBackBar({
  backLabel,
  title,
  rightContent,
  onBack,
}: {
  backLabel: string;
  title: string;
  rightContent?: ReactNode;
  onBack: () => void;
}) {
  return (
    <header className="flex items-center justify-between gap-2 pb-2 pt-0.5">
      <button
        type="button"
        onClick={onBack}
        aria-label={`Volver a ${backLabel}`}
        className="inline-flex min-w-[76px] items-center gap-0.5 text-[15px] font-medium text-[#005EC4] transition-opacity hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
      >
        <ChevronLeftIcon className="h-[18px] w-[18px] -ml-1" />
        <span>{backLabel}</span>
      </button>
      <h1 className="truncate text-center text-[16px] font-bold tracking-tight text-text-primary">
        {title}
      </h1>
      <div className="flex min-w-[76px] items-center justify-end">{rightContent}</div>
    </header>
  );
}

export function ProfileAvatarButton({
  initials,
  onClick,
}: {
  initials: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title="Perfil y ajustes"
      onClick={onClick}
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-border-hairline text-[12px] font-bold text-text-primary transition-colors hover:bg-[#D8D8E0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
    >
      <span aria-hidden="true">{initials}</span>
      <span className="sr-only">Perfil y ajustes</span>
    </button>
  );
}

export function FolderIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M3.5 7.5C3.5 6.4 4.4 5.5 5.5 5.5H9.6L11.4 7.5H18.5C19.6 7.5 20.5 8.4 20.5 9.5V17.5C20.5 18.6 19.6 19.5 18.5 19.5H5.5C4.4 19.5 3.5 18.6 3.5 17.5V7.5Z"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ShareIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M12 4V15M12 4L8 8M12 4L16 8"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5 13V18.5C5 19.3 5.7 20 6.5 20H17.5C18.3 20 19 19.3 19 18.5V13"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function MiniMuscleThumb({ focus = "upper" }: { focus?: "upper" | "lower" }) {
  const upperColor = focus === "upper" ? "#E06500" : "#FDBA74";
  const lowerColor = focus === "lower" ? "#E06500" : "#D1D1D6";
  return (
    <div
      className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[14px] border border-border-hairline/70 bg-surface-canvas"
      aria-hidden="true"
    >
      <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
        {/* Left mini silhouette (Frontal) */}
        <circle cx="12" cy="8.5" r="2.7" fill="#D1D1D6" />
        <rect x="8" y="13" width="8" height="10" rx="2.5" fill={upperColor} />
        <rect x="8.8" y="23.5" width="2.8" height="10" rx="1.4" fill={lowerColor} />
        <rect x="12.4" y="23.5" width="2.8" height="10" rx="1.4" fill={lowerColor} />
        {/* Right mini silhouette (Posterior) */}
        <circle cx="28" cy="8.5" r="2.7" fill="#D1D1D6" />
        <rect
          x="24"
          y="13"
          width="8"
          height="10"
          rx="2.5"
          fill={focus === "upper" ? "#F08C3E" : "#FDBA74"}
        />
        <rect x="24.8" y="23.5" width="2.8" height="10" rx="1.4" fill={lowerColor} />
        <rect x="28.4" y="23.5" width="2.8" height="10" rx="1.4" fill={lowerColor} />
      </svg>
    </div>
  );
}

export function DashboardLoadingCard({ sectionLabel }: { sectionLabel: string }) {
  return (
    <section
      role="status"
      aria-live="polite"
      data-testid="dashboard-loading-card"
      className="space-y-3 rounded-[24px] bg-white p-5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]"
    >
      <div className="space-y-1">
        <p className="text-[14px] font-bold text-text-primary">
          Cargando {sectionLabel.toLowerCase()} desde la API…
        </p>
        <p className="text-[12px] text-text-secondary">
          Consultando biometría, carga y nutrición del perfil demo.
        </p>
      </div>
      <div className="space-y-2" aria-hidden="true">
        <div className="h-3 w-3/4 animate-pulse rounded-full bg-surface-subtle" />
        <div className="h-3 w-1/2 animate-pulse rounded-full bg-surface-subtle" />
        <div className="h-14 w-full animate-pulse rounded-[16px] bg-[#F5F5F9]" />
      </div>
    </section>
  );
}

export function DashboardErrorCard({
  errorMessage,
  onRetry,
}: {
  errorMessage: string;
  onRetry: () => void;
}) {
  return (
    <section
      role="alert"
      data-testid="dashboard-error-card"
      className="space-y-3 rounded-[24px] border border-domain-hr/25 bg-white p-5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]"
    >
      <div className="flex items-start gap-2.5">
        <WarningCircleIcon className="mt-0.5 h-5 w-5 shrink-0 text-macro-protein" />
        <div className="min-w-0 space-y-1">
          <h2 className="text-[15px] font-bold text-text-primary">
            No se pudieron cargar los datos del perfil
          </h2>
          <p className="text-[12.5px] leading-relaxed text-text-secondary">{errorMessage}</p>
          <p className="text-[11.5px] text-text-muted">
            No mostramos cifras de ejemplo como si fueran reales sin respuesta de la API.
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="min-h-[44px] w-full rounded-[14px] bg-domain-running-ink px-4 py-2.5 text-[13.5px] font-semibold text-white transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
      >
        Reintentar
      </button>
    </section>
  );
}

export function MiniRouteThumb() {
  return (
    <div
      className="relative h-[52px] w-[52px] shrink-0 overflow-hidden rounded-[14px] border border-border-hairline/70 bg-[#F2F3F5]"
      aria-hidden="true"
    >
      <svg viewBox="0 0 52 52" className="h-full w-full" aria-hidden="true">
        <rect x="0" y="0" width="52" height="52" fill="#F2F3F5" />
        <path
          d="M0 14H52M0 36H52M18 0V52M38 0V52"
          stroke="var(--color-surface-card)"
          strokeWidth="2.8"
        />
        <rect x="4" y="6" width="22" height="30" rx="6" fill="#DCEFD8" />
        <rect x="30" y="12" width="18" height="22" rx="5" fill="#DCEFD8" />
        <path
          d="M14 38 C13 24 23 12 36 14 C44 16 42 32 30 38 C22 41 15 41 14 38 Z"
          fill="none"
          stroke="var(--color-domain-running-ink)"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
