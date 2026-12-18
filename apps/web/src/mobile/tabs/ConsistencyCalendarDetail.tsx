import { useMemo, useState } from "react";
import type { WorkoutEntry as ApiWorkoutEntry } from "../../api/client";
import {
  DASHBOARD_NETWORK_ERROR_MESSAGE,
  formatCompactWorkoutDateEs,
  formatIntegerEs,
  WORKOUT_DISCIPLINE_LABELS,
} from "../data";
import { useMockStore } from "../MockStoreContext";
import { CANONICAL_MOCK_DATE_ISO } from "../onboarding/dateUtils";
import { isDemoScenario, MOBILE_AI_NOTICE } from "../types";
import {
  BoltIcon,
  CheckCircleSolidIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  DashboardErrorCard,
  DashboardLoadingCard,
  DetailBackBar,
  DumbbellIcon,
  RunnerIcon,
} from "./tabShared";

type CalendarDayKind = "run" | "strength" | "dual" | "rest" | "today" | "future";

interface CalendarDayRecord {
  day: number;
  weekdayLabel: string;
  kind: CalendarDayKind;
  title: string;
  detail: string;
  badge: string;
}

interface MonthCalendarData {
  id: "nov_2026" | "dec_2026";
  label: string;
  shortLabel: string;
  monthLower: string;
  startOffset: number;
  distanceKm: number;
  distanceDelta: string;
  totalSessions: number;
  sessionsSplit: string;
  activeTime: string;
  activeTimePerWeek: string;
  activeDays: number;
  activeDaysPerWeek: string;
  days: CalendarDayRecord[];
  recentSessions: ReadonlyArray<{
    id: string;
    kind: "run" | "strength";
    dateShort: string;
    title: string;
    metrics: string;
  }>;
}

const WEEKDAY_HEADERS = ["L", "M", "X", "J", "V", "S", "D"] as const;
const WEEKDAY_FULL = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
  "Domingo",
] as const;

function formatMinutesAsHm(totalMinutes: number): string {
  const rounded = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  return h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m} min`;
}

function summarizeApiWorkoutsForDay(
  workouts: readonly ApiWorkoutEntry[],
): Omit<CalendarDayRecord, "day" | "weekdayLabel"> {
  const hasRun = workouts.some((w) => w.discipline === "running");
  const hasStrength = workouts.some((w) => w.discipline === "strength");
  const kind: CalendarDayKind = hasRun && hasStrength ? "dual" : hasRun ? "run" : "strength";
  const badge = kind === "dual" ? "Doble" : kind === "run" ? "Running" : "Fuerza";
  const title = workouts.map((w) => WORKOUT_DISCIPLINE_LABELS[w.discipline]).join(" + ");
  const totalMin = workouts.reduce((sum, w) => sum + w.duration_min, 0);
  const totalDistM = workouts.reduce((sum, w) => sum + (w.distance_m ?? 0), 0);
  const detailParts: string[] = [];
  if (totalDistM > 0) {
    detailParts.push(
      `${(totalDistM / 1000).toLocaleString("es-ES", { maximumFractionDigits: 1 })} km`,
    );
  }
  detailParts.push(`${formatIntegerEs(totalMin)} min`);
  return { kind, title, detail: detailParts.join(" · "), badge };
}

function buildMonthFromWorkouts(
  id: "nov_2026" | "dec_2026",
  year: number,
  monthIndex0: number,
  label: string,
  shortLabel: string,
  monthLower: string,
  startOffset: number,
  totalDays: number,
  asOfIso: string,
  workouts: readonly ApiWorkoutEntry[],
): MonthCalendarData {
  const monthPrefix = `${year}-${String(monthIndex0 + 1).padStart(2, "0")}-`;
  const byDate = new Map<string, ApiWorkoutEntry[]>();
  const monthWorkouts: ApiWorkoutEntry[] = [];

  for (const w of workouts) {
    if (!w.date.startsWith(monthPrefix)) continue;
    monthWorkouts.push(w);
    const list = byDate.get(w.date);
    if (list) list.push(w);
    else byDate.set(w.date, [w]);
  }

  const days: CalendarDayRecord[] = Array.from({ length: totalDays }, (_, idx) => {
    const day = idx + 1;
    const iso = `${monthPrefix}${String(day).padStart(2, "0")}`;
    const weekdayLabel = WEEKDAY_FULL[(startOffset + idx) % 7] ?? "Lunes";
    const entries = byDate.get(iso);

    if (entries && entries.length > 0) {
      return { day, weekdayLabel, ...summarizeApiWorkoutsForDay(entries) };
    }
    if (iso === asOfIso) {
      return {
        day,
        weekdayLabel,
        kind: "today",
        title: "Sesión de hoy",
        detail: `Hoy · Datos actualizados al ${formatCompactWorkoutDateEs(asOfIso)}`,
        badge: "Hoy",
      };
    }
    if (iso > asOfIso) {
      return {
        day,
        weekdayLabel,
        kind: "future",
        title: "Pendiente de detalle semanal",
        detail: "Planificación futura",
        badge: "Planificada",
      };
    }
    return {
      day,
      weekdayLabel,
      kind: "rest",
      title: "Sin sesión registrada",
      detail: "Descanso o fuera de ventana de 14 días",
      badge: "Descanso",
    };
  });

  const runSessions = monthWorkouts.filter((w) => w.discipline === "running").length;
  const strengthSessions = monthWorkouts.filter((w) => w.discipline === "strength").length;
  const totalDistKm = Math.round(
    monthWorkouts.reduce((sum, w) => sum + (w.distance_m ?? 0), 0) / 1000,
  );
  const totalMin = monthWorkouts.reduce((sum, w) => sum + w.duration_min, 0);
  const activeDays = byDate.size;

  const recentSessions = [...monthWorkouts]
    .reverse()
    .slice(0, 5)
    .map((w) => {
      const parts: string[] = [];
      if (w.distance_m && w.distance_m > 0) {
        parts.push(
          `${(w.distance_m / 1000).toLocaleString("es-ES", { maximumFractionDigits: 1 })} km`,
        );
      }
      parts.push(`${formatIntegerEs(w.duration_min)} min`);
      return {
        id: `${w.date}-${w.discipline}-${w.duration_min}-${w.distance_m ?? 0}`,
        kind: (w.discipline === "strength" ? "strength" : "run") as "run" | "strength",
        dateShort: formatCompactWorkoutDateEs(w.date),
        title: WORKOUT_DISCIPLINE_LABELS[w.discipline],
        metrics: parts.join(" · "),
      };
    });

  return {
    id,
    label,
    shortLabel,
    monthLower,
    startOffset,
    distanceKm: totalDistKm,
    distanceDelta: "Ventana API 14 días",
    totalSessions: monthWorkouts.length,
    sessionsSplit: `${runSessions} run · ${strengthSessions} fuerza`,
    activeTime: formatMinutesAsHm(totalMin),
    activeTimePerWeek: `${monthWorkouts.length} sesiones en ventana`,
    activeDays,
    activeDaysPerWeek: `${activeDays} días con registro`,
    days,
    recentSessions,
  };
}

function getDayCircleClass(kind: CalendarDayKind, isSelected: boolean): string {
  const selectedRing = isSelected ? "ring-2 ring-offset-2 ring-[#005EC4]" : "";

  switch (kind) {
    case "run":
      return `bg-domain-running text-white font-semibold ${selectedRing}`;
    case "strength":
      return `bg-domain-strength text-white font-semibold ${selectedRing}`;
    case "dual":
      return `bg-domain-running text-white font-semibold ring-[2.5px] ring-domain-strength ${
        isSelected ? "outline-2 outline-offset-2 outline-[#005EC4]" : ""
      }`;
    case "today":
      return `bg-white border-2 border-domain-running text-[#005EC4] font-bold ${
        isSelected ? "shadow-[0_0_0_3px_rgba(0,122,255,0.2)]" : ""
      }`;
    case "future":
      return `bg-white border border-border-hairline text-text-tertiary font-medium ${selectedRing}`;
    default:
      return `bg-surface-canvas text-text-secondary font-medium ${selectedRing}`;
  }
}

export function ConsistencyCalendarDetail() {
  const { state, setDetail, reloadDashboard } = useMockStore();
  const { activeScenarioId, dashboard, dashboardStatus, dashboardError } = state;
  const isDemo = isDemoScenario(activeScenarioId);

  const asOfIso = dashboard?.asOf.value ?? CANONICAL_MOCK_DATE_ISO;
  const defaultDayNum = Number(asOfIso.slice(8, 10)) || 5;

  const [monthId, setMonthId] = useState<"dec_2026" | "nov_2026">("dec_2026");
  const [selectedDayNum, setSelectedDayNum] = useState<number>(defaultDayNum);

  const workouts = dashboard?.consistency.workouts.value ?? [];

  const { decData, novData } = useMemo(() => {
    return {
      decData: buildMonthFromWorkouts(
        "dec_2026",
        2026,
        11,
        "Diciembre 2026",
        "Dic 2026",
        "diciembre",
        1,
        31,
        asOfIso,
        workouts,
      ),
      novData: buildMonthFromWorkouts(
        "nov_2026",
        2026,
        10,
        "Noviembre 2026",
        "Nov 2026",
        "noviembre",
        6,
        30,
        asOfIso,
        workouts,
      ),
    };
  }, [asOfIso, workouts]);

  if (isDemo && dashboardStatus === "error") {
    return (
      <div data-testid="consistency-calendar-detail" className="space-y-3 pb-2">
        <DetailBackBar backLabel="Resumen" title="Constancia" onBack={() => setDetail(null)} />
        <DashboardErrorCard
          errorMessage={dashboardError ?? DASHBOARD_NETWORK_ERROR_MESSAGE}
          onRetry={() => {
            void reloadDashboard();
          }}
        />
      </div>
    );
  }

  if (isDemo && (dashboardStatus !== "ready" || !dashboard)) {
    return (
      <div data-testid="consistency-calendar-detail" className="space-y-3 pb-2">
        <DetailBackBar backLabel="Resumen" title="Constancia" onBack={() => setDetail(null)} />
        <DashboardLoadingCard sectionLabel="Constancia" />
      </div>
    );
  }

  const monthData = monthId === "dec_2026" ? decData : novData;
  const selectedDay = monthData.days.find((d) => d.day === selectedDayNum) ?? monthData.days[0];
  const streakWeeks = dashboard?.consistency.streakWeeks.value ?? 8;
  const bestStreakWeeks = dashboard?.consistency.bestStreakWeeks.value ?? 14;

  const handleToggleMonth = (target: "dec_2026" | "nov_2026") => {
    setMonthId(target);
    setSelectedDayNum(target === "dec_2026" ? defaultDayNum : 30);
  };

  return (
    <div data-testid="consistency-calendar-detail" className="space-y-3 pb-2">
      <DetailBackBar
        backLabel="Resumen"
        title="Constancia"
        rightContent={
          <span className="text-[13px] font-medium text-text-muted">{monthData.shortLabel}</span>
        }
        onBack={() => setDetail(null)}
      />

      {/* Active streak card (illustrative — not in Dashboard API) */}
      <section className="rounded-[22px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#005EC4]">
            RACHA ACTIVA
          </span>
          <span className="rounded-full bg-[#EAF3FF] px-3 py-1 text-[11.5px] font-semibold text-[#005EC4]">
            Mejor: {bestStreakWeeks} sem
          </span>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="tabular-nums text-[40px] font-extrabold leading-none tracking-tight text-text-primary">
            {streakWeeks}
          </span>
          <span className="text-[16px] font-medium text-text-secondary">semanas</span>
        </div>
      </section>

      {/* Month Calendar Grid (API workouts overlaid onto month days) */}
      <section className="rounded-[22px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[17px] font-bold text-text-primary">{monthData.label}</h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Mes anterior"
              disabled={monthId === "nov_2026"}
              onClick={() => handleToggleMonth("nov_2026")}
              className="hit-area relative flex h-7 w-7 items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-subtle disabled:opacity-35"
            >
              <ChevronLeftIcon className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Mes siguiente"
              disabled={monthId === "dec_2026"}
              onClick={() => handleToggleMonth("dec_2026")}
              className="hit-area relative flex h-7 w-7 items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-subtle disabled:opacity-35"
            >
              <ChevronRightIcon className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mb-2 grid grid-cols-7 text-center text-[11px] font-semibold text-text-muted">
          {WEEKDAY_HEADERS.map((day) => (
            <span key={day}>{day}</span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-y-2.5 text-center">
          {WEEKDAY_HEADERS.slice(0, monthData.startOffset).map((dayKey) => (
            <div key={`pad-${dayKey}`} aria-hidden="true" />
          ))}
          {monthData.days.map((item) => {
            const isSelected = selectedDay?.day === item.day;
            return (
              <div key={item.day} className="flex justify-center">
                <button
                  type="button"
                  aria-label={`${item.weekdayLabel} ${item.day} de ${monthData.monthLower}: ${item.title}`}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedDayNum(item.day)}
                  className={`tabular-nums flex h-[34px] w-[34px] items-center justify-center rounded-full text-[12.5px] transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink ${getDayCircleClass(
                    item.kind,
                    isSelected,
                  )}`}
                >
                  {item.day}
                </button>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border-hairline pt-3 text-[11px] font-medium text-text-secondary">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-domain-running" aria-hidden="true" />
            Running
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-domain-strength" aria-hidden="true" />
            Fuerza
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full bg-domain-running ring-[1.5px] ring-domain-strength"
              aria-hidden="true"
            />
            Doble
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full border-[1.8px] border-domain-running bg-white"
              aria-hidden="true"
            />
            Hoy
          </span>
        </div>

        {selectedDay && (
          <div
            data-testid="calendar-selected-day"
            className="mt-3 rounded-[16px] bg-[#F5F5F9] px-3.5 py-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-bold text-text-primary">
                {selectedDay.weekdayLabel} {selectedDay.day} de {monthData.monthLower}
              </span>
              <span className="rounded-full bg-white px-2 py-0.5 text-[10.5px] font-semibold text-[#005EC4]">
                {selectedDay.badge}
              </span>
            </div>
            <p className="mt-1 text-[13px] font-semibold text-text-primary">{selectedDay.title}</p>
            <p className="mt-0.5 text-[11.5px] text-text-secondary">{selectedDay.detail}</p>
          </div>
        )}
      </section>

      {/* 2x2 Monthly summary stats (API workouts in month) */}
      <div className="grid grid-cols-2 gap-2.5">
        <section className="rounded-[20px] bg-white p-3.5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
          <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#005EC4]">
            <RunnerIcon className="h-3.5 w-3.5" />
            <span>Distancia {monthId === "dec_2026" ? "dic." : "nov."}</span>
          </div>
          <p className="tabular-nums mt-2 text-[24px] font-extrabold leading-none text-text-primary">
            {monthData.distanceKm}{" "}
            <span className="text-[13px] font-medium text-text-secondary">km</span>
          </p>
          <p className="mt-1.5 text-[11.5px] font-semibold text-macro-carbs">
            {monthData.distanceDelta}
          </p>
        </section>

        <section className="rounded-[20px] bg-white p-3.5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
          <div className="flex items-center gap-1.5 text-[12px] font-semibold text-domain-strength-ink">
            <DumbbellIcon className="h-3.5 w-3.5" />
            <span>Sesiones</span>
          </div>
          <p className="tabular-nums mt-2 text-[24px] font-extrabold leading-none text-text-primary">
            {monthData.totalSessions}
          </p>
          <p className="mt-1.5 text-[11.5px] font-medium text-text-secondary">
            {monthData.sessionsSplit}
          </p>
        </section>

        <section className="rounded-[20px] bg-white p-3.5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
          <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#005EC4]">
            <BoltIcon className="h-3.5 w-3.5" />
            <span>Tiempo activo</span>
          </div>
          <p className="tabular-nums mt-2 text-[22px] font-extrabold leading-none text-text-primary">
            {monthData.activeTime}
          </p>
          <p className="mt-1.5 text-[11.5px] font-medium text-text-secondary">
            {monthData.activeTimePerWeek}
          </p>
        </section>

        <section className="rounded-[20px] bg-white p-3.5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
          <div className="flex items-center gap-1.5 text-[12px] font-semibold text-macro-carbs">
            <CheckCircleSolidIcon className="h-3.5 w-3.5 text-domain-nutrition" />
            <span>Días activos</span>
          </div>
          <p className="tabular-nums mt-2 text-[24px] font-extrabold leading-none text-text-primary">
            {monthData.activeDays}{" "}
            <span className="text-[13px] font-medium text-text-secondary">días</span>
          </p>
          <p className="mt-1.5 text-[11.5px] font-medium text-text-secondary">
            {monthData.activeDaysPerWeek}
          </p>
        </section>
      </div>

      {/* Recent sessions list (API workouts) */}
      <section className="rounded-[22px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="text-[14.5px] font-bold text-text-primary">Últimas sesiones</h2>
          <span className="text-[11.5px] font-medium text-text-muted">Ventana 14 días</span>
        </div>

        {monthData.recentSessions.length === 0 ? (
          <p className="text-[12px] text-text-secondary">Sin sesiones registradas en este mes.</p>
        ) : (
          <ul className="divide-y divide-border-hairline">
            {monthData.recentSessions.map((session) => (
              <li
                key={session.id}
                className="flex items-center justify-between gap-2 py-2.5 first:pt-1 last:pb-0"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      session.kind === "run" ? "bg-domain-running" : "bg-domain-strength"
                    }`}
                    aria-hidden="true"
                  />
                  <span className="shrink-0 text-[12px] font-medium text-text-muted">
                    {session.dateShort}
                  </span>
                  <span className="truncate text-[12.5px] font-semibold text-text-primary">
                    {session.title}
                  </span>
                </div>
                <span className="tabular-nums shrink-0 text-[11.5px] font-medium text-text-muted">
                  {session.metrics}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="px-2 text-center text-[10px] text-text-muted">{MOBILE_AI_NOTICE}</p>
    </div>
  );
}
