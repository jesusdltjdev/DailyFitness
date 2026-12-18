import type { ReactNode } from "react";
import { ChevronRightIcon } from "../tabs/tabShared";
import { useModalA11y } from "../useModalA11y";
import { ChevronLeftIcon } from "./settingsIcons";

export interface IconTone {
  fg: string;
  bg: string;
}

export const TONES = {
  hr: { fg: "text-domain-hr", bg: "bg-[#FDEBF0]" },
  blue: { fg: "text-domain-running-ink", bg: "bg-[#EAF3FF]" },
  strength: { fg: "text-domain-strength", bg: "bg-[#FFF2E6]" },
  nutrition: { fg: "text-macro-carbs", bg: "bg-[#E9F8EE]" },
  sleep: { fg: "text-domain-sleep", bg: "bg-[#EEF0FF]" },
  neutral: { fg: "text-text-secondary", bg: "bg-surface-subtle" },
  destructive: { fg: "text-[#D7261E]", bg: "bg-[#FDECEC]" },
} as const satisfies Record<string, IconTone>;

interface SettingsNavBarProps {
  backLabel: string;
  backAriaLabel: string;
  title: string;
  onBack: () => void;
  rightAction?: ReactNode;
}

/** iOS inline navigation bar from the Penpot Settings boards (back · centered title · hairline). */
export function SettingsNavBar({
  backLabel,
  backAriaLabel,
  title,
  onBack,
  rightAction,
}: SettingsNavBarProps) {
  return (
    <header className="-mx-4 mb-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2 border-b border-border-hairline px-4 pt-1.5 pb-3">
      <button
        type="button"
        onClick={onBack}
        aria-label={backAriaLabel}
        className="hit-area relative -ml-1 flex items-center gap-0.5 justify-self-start whitespace-nowrap text-[16px] font-medium text-domain-running-ink hover:opacity-80"
      >
        <ChevronLeftIcon />
        {backLabel}
      </button>
      <h1 className="truncate text-center text-[17px] font-semibold text-text-primary">{title}</h1>
      <div className="justify-self-end">{rightAction}</div>
    </header>
  );
}

export function IconTile({ tone, children }: { tone: IconTone; children: ReactNode }) {
  return (
    <span
      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] ${tone.bg} ${tone.fg}`}
    >
      {children}
    </span>
  );
}

interface SettingsGroupProps {
  title: string;
  children: ReactNode;
}

export function SettingsGroup({ title, children }: SettingsGroupProps) {
  return (
    <section aria-label={title} className="space-y-1.5">
      <h2 className="px-3 text-[11px] font-semibold uppercase tracking-wide text-text-muted">
        {title}
      </h2>
      <div className="overflow-hidden rounded-[22px] bg-surface-card">{children}</div>
    </section>
  );
}

interface SettingsCardProps {
  label: string;
  children: ReactNode;
  className?: string;
}

/** White Penpot card (radius 22, 16px inner padding). */
export function SettingsCard({ label, children, className = "" }: SettingsCardProps) {
  return (
    <section aria-label={label} className={`rounded-[22px] bg-surface-card p-4 ${className}`}>
      {children}
    </section>
  );
}

interface ToggleSwitchProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

/** iOS switch (48x28, green track) — a closed boolean control. */
export function ToggleSwitch({ label, checked, onChange, disabled = false }: ToggleSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => {
        if (!disabled) onChange(!checked);
      }}
      className={`hit-area relative h-7 w-12 shrink-0 rounded-full transition-colors ${
        checked ? "bg-domain-nutrition" : "bg-border-hairline"
      } ${disabled ? "cursor-not-allowed opacity-55" : ""}`}
    >
      <span
        className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow-[0_2px_4px_rgba(0,0,0,0.18)] transition-all ${
          checked ? "left-[22px]" : "left-0.5"
        }`}
      />
    </button>
  );
}

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  label: string;
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  optionWidthClass?: string;
}

export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  optionWidthClass = "w-[53px]",
}: SegmentedControlProps<T>) {
  return (
    <fieldset
      aria-label={label}
      className="flex shrink-0 rounded-[9px] border-0 bg-surface-subtle p-0.5"
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.value)}
            className={`${optionWidthClass} rounded-[7px] py-1 text-[13px] ${
              selected
                ? "bg-white font-semibold text-text-primary shadow-[0_1px_3px_rgba(0,0,0,0.12)]"
                : "font-medium text-text-secondary"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </fieldset>
  );
}

interface OptionSheetProps<T extends string> {
  title: string;
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onSelect: (value: T) => void;
  onClose: () => void;
}

/** Bottom sheet with a closed list of options (RF-05: no free text). */
export function OptionSheet<T extends string>({
  title,
  options,
  value,
  onSelect,
  onClose,
}: OptionSheetProps<T>) {
  const dialogRef = useModalA11y<HTMLDivElement>(onClose);
  return (
    <div
      className="absolute inset-0 z-40 flex flex-col justify-end bg-text-primary/40"
      role="presentation"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[85%] overflow-y-auto overscroll-contain rounded-t-[32px] bg-surface-canvas px-4 pt-2.5 pb-6 shadow-[0_-12px_36px_rgba(28,28,30,0.18)]"
      >
        <div className="mx-auto mb-2.5 h-1 w-9 rounded-full bg-[#C7C7CC]" aria-hidden="true" />
        <div className="grid grid-cols-[1fr_auto_1fr] items-center border-b border-border-hairline pb-3">
          <button
            type="button"
            onClick={onClose}
            className="justify-self-start text-[15px] font-medium text-domain-running-ink hover:opacity-80"
          >
            Cancelar
          </button>
          <h2 className="text-[16px] font-semibold text-text-primary">{title}</h2>
          <span aria-hidden="true" />
        </div>
        <div className="mt-3 overflow-hidden rounded-[20px] bg-surface-card">
          {options.map((option) => {
            const selected = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={selected}
                onClick={() => onSelect(option.value)}
                className="flex w-full items-center justify-between border-b border-border-hairline px-4 py-3.5 text-left last:border-b-0 hover:bg-surface-subtle"
              >
                <span
                  className={`text-[15px] ${selected ? "font-semibold text-domain-running-ink" : "font-medium text-text-primary"}`}
                >
                  {option.label}
                </span>
                {selected && <CheckGlyph className="h-4 w-4 text-domain-running-ink" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface ValueRowProps {
  label: string;
  value: string;
  onClick: () => void;
  disabled?: boolean;
}

/** Card row "Label ········ Value ›" opening a closed option sheet. */
export function ValueRow({ label, value, onClick, disabled = false }: ValueRowProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => {
        if (!disabled) onClick();
      }}
      aria-label={`${label} ${value}`}
      className={`flex min-h-11 w-full items-center justify-between gap-3 py-2.5 text-left ${
        disabled ? "cursor-not-allowed" : ""
      }`}
    >
      <span className="text-[14px] font-medium text-text-primary">{label}</span>{" "}
      <span
        className={`flex items-center gap-1 text-[14px] font-semibold ${
          disabled ? "text-text-muted" : "text-domain-running-ink"
        }`}
      >
        {value}
        {!disabled && <ChevronRightIcon className="h-3.5 w-3.5 text-text-tertiary" />}
      </span>
    </button>
  );
}

export function CheckGlyph({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
      <path
        d="M3.5 8.5L6.5 11.5L12.5 4.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function InlineNotice({ children }: { children: ReactNode }) {
  return (
    <p
      role="status"
      className="rounded-[16px] bg-surface-card px-4 py-3 text-[12.5px] leading-snug text-text-secondary"
    >
      {children}
    </p>
  );
}

export function formatDaysPerWeek(count: number): string {
  return `${count} ${count === 1 ? "día" : "días"}/sem`;
}
