import { useMemo, useState } from "react";
import { ALL_WEEKDAYS, CANONICAL_RACE_DATE_ISO, GOAL_LABELS, type TrainingGoal } from "../types";
import { useModalA11y } from "../useModalA11y";
import {
  addDaysIso,
  CANONICAL_MOCK_DATE_ISO,
  calculateWeeksUntilRace,
  formatFullRaceDate,
  MAX_RACE_LEAD_DAYS,
  parseIsoDateParts,
  planWeeksUntilRace,
  SPANISH_MONTH_NAMES,
  toIsoDate,
} from "./dateUtils";
import { assessRaceLeadTime, type RaceLeadTimeLookup } from "./raceLeadTime";

interface RaceDateModalProps {
  isOpen: boolean;
  goal: TrainingGoal;
  initialRaceDate: string | null;
  /** The data source's today (YYYY-MM-DD): the API checks the race date against this day. */
  todayIso?: string;
  leadTimeLookup?: RaceLeadTimeLookup;
  onClose: () => void;
  onSave: (raceDate: string | null) => void;
}

// Lead of the canonical race date from the canonical today; the default when that date is gone.
const DEFAULT_RACE_LEAD_DAYS = 134;

interface SelectableRange {
  minIso: string;
  maxIso: string;
}

/** The API accepts a race date after today and at most MAX_RACE_LEAD_DAYS ahead. */
function getSelectableRange(todayIso: string): SelectableRange {
  return { minIso: addDaysIso(todayIso, 1), maxIso: addDaysIso(todayIso, MAX_RACE_LEAD_DAYS) };
}

// Zero-padded YYYY-MM-DD strings order like the dates they name.
function isSelectable(iso: string, range: SelectableRange): boolean {
  return iso >= range.minIso && iso <= range.maxIso;
}

function resolveInitialRaceDate(
  raceDate: string | null,
  todayIso: string,
  range: SelectableRange,
): string {
  const candidate = raceDate ?? CANONICAL_RACE_DATE_ISO;
  if (parseIsoDateParts(candidate) && isSelectable(candidate, range)) return candidate;
  return addDaysIso(todayIso, DEFAULT_RACE_LEAD_DAYS);
}

function monthOf(iso: string): { year: number; monthIndex: number } {
  const parts = parseIsoDateParts(iso);
  if (!parts) return { year: 2027, monthIndex: 3 }; // Abril 2027
  return { year: parts.year, monthIndex: parts.month - 1 };
}

export function RaceDateModal({
  isOpen,
  goal,
  initialRaceDate,
  todayIso = CANONICAL_MOCK_DATE_ISO,
  leadTimeLookup = assessRaceLeadTime,
  onClose,
  onSave,
}: RaceDateModalProps) {
  const dialogRef = useModalA11y<HTMLDivElement>(onClose, isOpen);
  const range = getSelectableRange(todayIso);
  const { minIso, maxIso } = range;
  const minMonth = monthOf(range.minIso);
  const maxMonth = monthOf(range.maxIso);
  const [mode, setMode] = useState<"date" | "none">("date");
  const [selectedIso, setSelectedIso] = useState<string>(() =>
    resolveInitialRaceDate(initialRaceDate, todayIso, range),
  );
  const initialMonth = monthOf(selectedIso);
  const [viewYear, setViewYear] = useState<number>(initialMonth.year);
  const [viewMonthIndex, setViewMonthIndex] = useState<number>(initialMonth.monthIndex);

  const calendarCells = useMemo(() => {
    const firstWeekdayUtc = new Date(Date.UTC(viewYear, viewMonthIndex, 1, 12, 0, 0)).getUTCDay();
    const mondayFirstOffset = (firstWeekdayUtc + 6) % 7;
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonthIndex + 1, 0, 12, 0, 0)).getUTCDate();

    const cells: Array<{ key: string; day: number | null; iso: string | null; disabled: boolean }> =
      [];

    for (let i = 0; i < mondayFirstOffset; i += 1) {
      cells.push({ key: `empty-${i}`, day: null, iso: null, disabled: true });
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const iso = toIsoDate(viewYear, viewMonthIndex, day);
      cells.push({
        key: iso,
        day,
        iso,
        disabled: !isSelectable(iso, { minIso, maxIso }),
      });
    }

    return cells;
  }, [viewYear, viewMonthIndex, minIso, maxIso]);

  if (!isOpen) return null;

  const canGoPrev = !(viewYear === minMonth.year && viewMonthIndex === minMonth.monthIndex);
  const canGoNext = !(viewYear === maxMonth.year && viewMonthIndex === maxMonth.monthIndex);

  const handlePrevMonth = () => {
    if (!canGoPrev) return;
    if (viewMonthIndex === 0) {
      setViewYear((prev) => prev - 1);
      setViewMonthIndex(11);
    } else {
      setViewMonthIndex((prev) => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (!canGoNext) return;
    if (viewMonthIndex === 11) {
      setViewYear((prev) => prev + 1);
      setViewMonthIndex(0);
    } else {
      setViewMonthIndex((prev) => prev + 1);
    }
  };

  const handleSave = () => {
    onSave(mode === "date" ? selectedIso : null);
  };

  const weeksUntilRace = calculateWeeksUntilRace(selectedIso, todayIso);
  const weeksLabel = weeksUntilRace === 1 ? "1 semana" : `${weeksUntilRace} semanas`;
  const leadTime = leadTimeLookup(goal, planWeeksUntilRace(selectedIso, todayIso));
  const monthLabel = `${SPANISH_MONTH_NAMES[viewMonthIndex]} ${viewYear}`;
  const goalLabel = GOAL_LABELS[goal];

  return (
    <div
      className="absolute inset-0 z-40 flex flex-col justify-end bg-text-primary/40"
      role="presentation"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Fecha de la carrera"
        className="flex max-h-[92%] flex-col overflow-hidden rounded-t-[32px] bg-surface-canvas px-4 pt-2.5 pb-5 shadow-[0_-12px_36px_rgba(28,28,30,0.18)]"
      >
        {/* Sheet grabber */}
        <div className="mx-auto mb-2.5 h-1 w-9 rounded-full bg-[#C7C7CC]" aria-hidden="true" />

        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-border-hairline">
          <button
            type="button"
            onClick={onClose}
            className="text-[14px] font-medium text-domain-running-ink hover:opacity-80"
          >
            Cancelar
          </button>
          <h2 className="text-[15px] font-bold text-text-primary">Fecha de la carrera</h2>
          <button
            type="button"
            onClick={handleSave}
            className="text-[14px] font-semibold text-domain-running-ink hover:opacity-80"
          >
            Listo
          </button>
        </div>

        {/* Segmented control */}
        <fieldset
          aria-label="Modo de fecha objetivo"
          className="mt-3 grid grid-cols-2 gap-1 border-0 rounded-full bg-border-hairline p-[3px]"
        >
          <button
            type="button"
            aria-pressed={mode === "date"}
            onClick={() => setMode("date")}
            className={`rounded-full py-1.5 text-[12.5px] font-semibold transition-colors ${
              mode === "date"
                ? "bg-surface-card text-text-primary shadow-xs"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            Elegir fecha
          </button>
          <button
            type="button"
            aria-pressed={mode === "none"}
            onClick={() => setMode("none")}
            className={`rounded-full py-1.5 text-[12.5px] font-semibold transition-colors ${
              mode === "none"
                ? "bg-surface-card text-text-primary shadow-xs"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            Sin fecha
          </button>
        </fieldset>

        {mode === "date" ? (
          <div className="mt-3 min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain">
            {/* Inline iOS Calendar card */}
            <div className="rounded-[22px] bg-surface-card p-3.5">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-[15px] font-bold text-text-primary">{monthLabel}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Mes anterior"
                    disabled={!canGoPrev}
                    onClick={handlePrevMonth}
                    className="hit-area relative flex h-7 w-7 items-center justify-center rounded-full text-domain-running-ink transition-colors hover:bg-[#EAF3FF] disabled:opacity-30"
                  >
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <path
                        d="M10 3.5L5.5 8L10 12.5"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                  <button
                    type="button"
                    aria-label="Mes siguiente"
                    disabled={!canGoNext}
                    onClick={handleNextMonth}
                    className="hit-area relative flex h-7 w-7 items-center justify-center rounded-full text-domain-running-ink transition-colors hover:bg-[#EAF3FF] disabled:opacity-30"
                  >
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <path
                        d="M6 3.5L10.5 8L6 12.5"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                </div>
              </div>

              <div className="mb-1.5 grid grid-cols-7 text-center">
                {ALL_WEEKDAYS.map((weekday) => (
                  <span key={weekday} className="text-[11px] font-semibold text-text-muted">
                    {weekday}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-y-1 text-center">
                {calendarCells.map((cell) => {
                  if (cell.day === null || cell.iso === null) {
                    return <span key={cell.key} className="h-8" aria-hidden="true" />;
                  }
                  const isSelected = cell.iso === selectedIso;
                  const cellIso = cell.iso;
                  return (
                    <button
                      key={cell.key}
                      type="button"
                      disabled={cell.disabled}
                      aria-pressed={isSelected}
                      aria-label={formatFullRaceDate(cellIso)}
                      onClick={() => setSelectedIso(cellIso)}
                      className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full text-[13px] tabular-nums transition-colors ${
                        isSelected
                          ? "bg-domain-running-ink font-bold text-white"
                          : cell.disabled
                            ? "text-text-tertiary/50"
                            : "font-medium text-text-primary hover:bg-surface-subtle"
                      }`}
                    >
                      {cell.day}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dynamic summary or short-lead-time notice */}
            {leadTime.isShortLeadTime && leadTime.minimumWeeks !== null ? (
              <div
                role="status"
                className="space-y-1.5 rounded-[18px] border border-domain-strength bg-[#FFF8EB] px-3.5 py-3"
              >
                <div className="flex items-center gap-2">
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    className="shrink-0 text-domain-strength-ink"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="2" />
                    <path
                      d="M12 7.5V13"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                    <circle cx="12" cy="16.25" r="1.15" fill="currentColor" />
                  </svg>
                  <p className="text-[13px] font-bold leading-snug text-domain-strength-ink">
                    Plazo corto · {weeksLabel} (mín. recomendado {leadTime.minimumWeeks} sem)
                  </p>
                </div>
                <p className="truncate text-[13px] font-bold text-text-primary">
                  {goalLabel} · {formatFullRaceDate(selectedIso)}
                </p>
                <p className="text-[12px] leading-snug text-text-secondary">
                  Crearemos tu plan adaptado al tiempo disponible.
                  <br />
                  Ninguna semana superará el +10 % de volumen.
                </p>
              </div>
            ) : (
              <div className="flex items-center gap-2.5 rounded-[18px] border border-domain-running-ink/20 bg-[#EAF3FF] px-3.5 py-2.5">
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-white/80 text-domain-running-ink"
                  aria-hidden="true"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <rect
                      x="3.5"
                      y="5"
                      width="17"
                      height="15.5"
                      rx="3"
                      stroke="currentColor"
                      strokeWidth="2"
                    />
                    <path
                      d="M8 3V6.5M16 3V6.5M3.5 10H20.5"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-bold text-domain-running-ink">
                    {goalLabel} · {formatFullRaceDate(selectedIso)}
                  </p>
                  <p className="text-[11.5px] font-medium text-domain-running-ink">
                    {weeksLabel} · Plan en bloques de 4 semanas
                  </p>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-3 min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <div className="space-y-2 rounded-[22px] bg-surface-card p-4">
              <p className="text-[14px] font-bold text-text-primary">Plan abierto sin fecha fija</p>
              <p className="text-[12.5px] leading-relaxed text-text-secondary">
                Organizaremos tu objetivo {goalLabel} en bloques móviles de 4 semanas con progresión
                constante. Podrás añadir una fecha de carrera más adelante desde Ajustes.
              </p>
            </div>
          </div>
        )}

        {/* Primary CTA */}
        <button
          type="button"
          onClick={handleSave}
          className="mt-3.5 w-full rounded-full bg-domain-running-ink py-3 text-[14px] font-semibold text-white transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
        >
          {mode === "date" ? "Guardar fecha" : "Guardar sin fecha"}
        </button>
      </div>
    </div>
  );
}
