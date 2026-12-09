import type { ReactNode } from "react";
import { ChevronLeftIcon } from "./settingsIcons";

interface OverlayTopBarProps {
  backLabel: string;
  title: string;
  onBack: () => void;
}

export function OverlayTopBar({ backLabel, title, onBack }: OverlayTopBarProps) {
  return (
    <div className="space-y-1 pt-1">
      <button
        type="button"
        onClick={onBack}
        className="-ml-1 flex items-center gap-0.5 whitespace-nowrap text-[13px] font-medium text-domain-running-ink hover:opacity-80"
      >
        <ChevronLeftIcon />
        {backLabel}
      </button>
      <h1 className="text-[24px] font-bold leading-tight tracking-tight text-text-primary">
        {title}
      </h1>
    </div>
  );
}

interface SettingsGroupProps {
  title: string;
  children: ReactNode;
}

export function SettingsGroup({ title, children }: SettingsGroupProps) {
  return (
    <section aria-label={title} className="space-y-1.5">
      <h2 className="px-3 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
        {title}
      </h2>
      <div className="overflow-hidden rounded-[22px] border border-border-hairline bg-surface-card">
        {children}
      </div>
    </section>
  );
}

interface CardProps {
  title: string;
  children: ReactNode;
}

export function ConfigCard({ title, children }: CardProps) {
  return (
    <section
      aria-label={title}
      className="space-y-3 rounded-[22px] border border-border-hairline bg-surface-card p-4"
    >
      <h2 className="text-[13.5px] font-bold text-text-primary">{title}</h2>
      {children}
    </section>
  );
}

export function InlineNotice({ children }: { children: ReactNode }) {
  return (
    <p className="mx-3 mb-3 rounded-[14px] bg-surface-subtle px-3 py-2.5 text-[11.5px] leading-snug text-text-secondary">
      {children}
    </p>
  );
}

export function formatDaysPerWeek(count: number): string {
  return `${count} ${count === 1 ? "día" : "días"}/sem`;
}
