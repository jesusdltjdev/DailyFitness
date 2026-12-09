import { useState } from "react";
import { useMockStore } from "../MockStoreContext";
import { MOBILE_AI_NOTICE } from "../types";
import {
  BoltIcon,
  CheckCircleSolidIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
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
  /** Offset of day 1 in Monday-first week (0 = L, 1 = M, ..., 6 = D) */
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

function buildMonthDays(
  totalDays: number,
  startOffset: number,
  overrides: Record<number, Omit<CalendarDayRecord, "day" | "weekdayLabel">>,
): CalendarDayRecord[] {
  return Array.from({ length: totalDays }, (_, idx) => {
    const day = idx + 1;
    const weekdayIndex = (startOffset + idx) % 7;
    const weekdayLabel = WEEKDAY_FULL[weekdayIndex] ?? "Lunes";
    const entry = overrides[day];
    if (entry) {
      return { day, weekdayLabel, ...entry };
    }
    return {
      day,
      weekdayLabel,
      kind: "rest",
      title: "Descanso programado",
      detail: "Recuperación activa y movilidad ligera",
      badge: "Descanso",
    };
  });
}

// December 2026 starts on Tuesday (offset = 1). Canonical today = Viernes 4 de diciembre de 2026.
const DEC_2026: MonthCalendarData = {
  id: "dec_2026",
  label: "Diciembre 2026",
  shortLabel: "Dic 2026",
  monthLower: "diciembre",
  startOffset: 1,
  distanceKm: 142,
  distanceDelta: "+14% vs noviembre",
  totalSessions: 18,
  sessionsSplit: "11 run · 7 fuerza",
  activeTime: "19h 40m",
  activeTimePerWeek: "4,9 h por semana",
  activeDays: 16,
  activeDaysPerWeek: "3,8 días/sem · Diciembre",
  days: buildMonthDays(31, 1, {
    1: {
      kind: "strength",
      title: "Tren Inferior A",
      detail: "45 min · 15 series · 2 PRs",
      badge: "Fuerza",
    },
    2: {
      kind: "rest",
      title: "Descanso programado",
      detail: "Recuperación y movilidad opcional",
      badge: "Descanso",
    },
    3: {
      kind: "run",
      title: "Cambios de ritmo Z3",
      detail: "8,6 km · 42 min · 4×6 min umbral",
      badge: "Running",
    },
    4: {
      kind: "today",
      title: "Rodaje aeróbico Z2 + Tren Superior A",
      detail: "Hoy · 40 min carrera Z2 + 48 min gimnasio",
      badge: "Hoy · Doble",
    },
    5: {
      kind: "future",
      title: "Tirada larga Z2 · 70 min",
      detail: "Planificada · 12–13 km ritmo suave",
      badge: "Planificada",
    },
    6: {
      kind: "future",
      title: "Descanso completo",
      detail: "Cierre de semana 1",
      badge: "Descanso",
    },
    7: {
      kind: "future",
      title: "Rodaje base Z2 · 45 min",
      detail: "Semana 2 · Esquema general",
      badge: "Planificada",
    },
    8: {
      kind: "future",
      title: "Fuerza Tren Inferior",
      detail: "Semana 2 · Esquema general",
      badge: "Planificada",
    },
    9: {
      kind: "future",
      title: "Descanso activo",
      detail: "Semana 2 · Movilidad",
      badge: "Descanso",
    },
    10: {
      kind: "future",
      title: "Series umbral 10K",
      detail: "Semana 2 · Construcción umbral",
      badge: "Planificada",
    },
    11: {
      kind: "future",
      title: "Doble sesión · Z2 + Tren Superior",
      detail: "Semana 2 · Esquema general",
      badge: "Planificada",
    },
    12: {
      kind: "future",
      title: "Tirada larga aeróbica",
      detail: "Semana 2 · 14 km estimados",
      badge: "Planificada",
    },
    ...Object.fromEntries(
      Array.from({ length: 19 }, (_, idx) => [
        idx + 13,
        {
          kind: "future" as const,
          title: "Pendiente de detalle semanal",
          detail: "Se concretará automáticamente al cierre de la semana previa",
          badge: "Esquema",
        },
      ]),
    ),
  }),
  recentSessions: [
    {
      kind: "run",
      dateShort: "Jue 3",
      title: "Cambios de ritmo Z3",
      metrics: "8,6 km · 42 min",
    },
    {
      kind: "strength",
      dateShort: "Mar 1",
      title: "Tren Inferior A",
      metrics: "45 min · 15 series",
    },
    {
      kind: "run",
      dateShort: "Lun 30",
      title: "Rodaje base Z2",
      metrics: "8,2 km · 45 min",
    },
  ],
};

// November 2026 starts on Sunday (offset = 6) — full completed month matching Penpot's visual rhythm!
const NOV_2026: MonthCalendarData = {
  id: "nov_2026",
  label: "Noviembre 2026",
  shortLabel: "Nov 2026",
  monthLower: "noviembre",
  startOffset: 6,
  distanceKm: 142,
  distanceDelta: "+14% vs octubre",
  totalSessions: 18,
  sessionsSplit: "11 run · 7 fuerza",
  activeTime: "19h 40m",
  activeTimePerWeek: "4,9 h por semana",
  activeDays: 16,
  activeDaysPerWeek: "3,8 días/sem · Noviembre",
  days: buildMonthDays(30, 6, {
    1: { kind: "run", title: "Tirada larga Retiro", detail: "15,2 km · 1h 12m", badge: "Running" },
    2: {
      kind: "strength",
      title: "Tren Superior A",
      detail: "48 min · 16 series",
      badge: "Fuerza",
    },
    3: { kind: "run", title: "Rodaje aeróbico Z2", detail: "8,4 km · 44 min", badge: "Running" },
    5: {
      kind: "dual",
      title: "Doble sesión · Z2 + Fuerza",
      detail: "7,8 km + 42 min gimnasio",
      badge: "Doble",
    },
    6: { kind: "run", title: "Series 5×800 m", detail: "8,2 km · 41 min", badge: "Running" },
    7: {
      kind: "strength",
      title: "Tren Inferior B",
      detail: "50 min · 16 series",
      badge: "Fuerza",
    },
    8: { kind: "run", title: "Tirada larga Z2", detail: "14,8 km · 1h 10m", badge: "Running" },
    10: { kind: "run", title: "Rodaje suave Z2", detail: "8,0 km · 42 min", badge: "Running" },
    11: {
      kind: "strength",
      title: "Tren Superior A",
      detail: "46 min · 16 series",
      badge: "Fuerza",
    },
    12: { kind: "run", title: "Tempo controlado Z3", detail: "9,5 km · 45 min", badge: "Running" },
    13: {
      kind: "dual",
      title: "Doble sesión · Z2 + Core",
      detail: "8,1 km + 38 min fuerza",
      badge: "Doble",
    },
    14: {
      kind: "strength",
      title: "Tren Inferior A",
      detail: "48 min · 15 series",
      badge: "Fuerza",
    },
    15: {
      kind: "run",
      title: "Tirada larga Casa de Campo",
      detail: "16,0 km · 1h 16m",
      badge: "Running",
    },
    17: { kind: "run", title: "Rodaje aeróbico Z2", detail: "8,8 km · 45 min", badge: "Running" },
    18: {
      kind: "strength",
      title: "Tren Superior B",
      detail: "47 min · 16 series",
      badge: "Fuerza",
    },
    19: { kind: "run", title: "Progresivo Z2–Z3", detail: "9,0 km · 44 min", badge: "Running" },
    20: {
      kind: "dual",
      title: "Doble sesión · Z2 + Tren Superior",
      detail: "8,4 km + 48 min gimnasio",
      badge: "Doble",
    },
    21: {
      kind: "strength",
      title: "Tren Inferior B",
      detail: "52 min · 16 series",
      badge: "Fuerza",
    },
    22: { kind: "run", title: "Tirada larga Retiro", detail: "16,5 km · 1h 18m", badge: "Running" },
    23: {
      kind: "strength",
      title: "Tren Inferior B",
      detail: "52 min · 16 series",
      badge: "Fuerza",
    },
    24: { kind: "run", title: "Rodaje aeróbico Z2", detail: "9,2 km · 46 min", badge: "Running" },
    27: { kind: "run", title: "Series 4×1000 m", detail: "9,8 km · 46 min", badge: "Running" },
    30: { kind: "run", title: "Rodaje base Z2", detail: "8,2 km · 45 min", badge: "Running" },
  }),
  recentSessions: [
    {
      kind: "run",
      dateShort: "Mar 24",
      title: "Rodaje aeróbico Z2",
      metrics: "9,2 km · 46 min",
    },
    {
      kind: "strength",
      dateShort: "Lun 23",
      title: "Tren Inferior B",
      metrics: "52 min · 16 series",
    },
    {
      kind: "run",
      dateShort: "Dom 22",
      title: "Tirada larga Retiro",
      metrics: "16,5 km · 1h 18m",
    },
  ],
};

function getDayCircleClass(kind: CalendarDayKind, isSelected: boolean): string {
  const selectedRing = isSelected ? "ring-2 ring-offset-2 ring-[#005EC4]" : "";

  switch (kind) {
    case "run":
      return `bg-[#007AFF] text-white font-semibold ${selectedRing}`;
    case "strength":
      return `bg-[#E06500] text-white font-semibold ${selectedRing}`;
    case "dual":
      return `bg-[#007AFF] text-white font-semibold ring-[2.5px] ring-[#E06500] ${
        isSelected ? "outline-2 outline-offset-2 outline-[#005EC4]" : ""
      }`;
    case "today":
      return `bg-white border-2 border-[#007AFF] text-[#005EC4] font-bold ${
        isSelected ? "shadow-[0_0_0_3px_rgba(0,122,255,0.2)]" : ""
      }`;
    case "future":
      return `bg-white border border-[#E5E5EA] text-[#8E8E93] font-medium ${selectedRing}`;
    default:
      return `bg-[#F2F2F7] text-[#5A5A60] font-medium ${selectedRing}`;
  }
}

export function ConsistencyCalendarDetail() {
  const { setDetail } = useMockStore();
  const [monthId, setMonthId] = useState<"dec_2026" | "nov_2026">("dec_2026");
  const [selectedDayNum, setSelectedDayNum] = useState<number>(4);

  const monthData = monthId === "dec_2026" ? DEC_2026 : NOV_2026;
  const selectedDay = monthData.days.find((d) => d.day === selectedDayNum) ?? monthData.days[0];

  const handleToggleMonth = (target: "dec_2026" | "nov_2026") => {
    setMonthId(target);
    setSelectedDayNum(target === "dec_2026" ? 4 : 24);
  };

  return (
    <div data-testid="consistency-calendar-detail" className="space-y-3 pb-2">
      <DetailBackBar
        backLabel="Resumen"
        title="Constancia"
        rightContent={
          <span className="text-[13px] font-medium text-[#6C6C72]">{monthData.shortLabel}</span>
        }
        onBack={() => setDetail(null)}
      />

      {/* Active streak card */}
      <section className="rounded-[22px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#005EC4]">
            RACHA ACTIVA
          </span>
          <span className="rounded-full bg-[#EAF3FF] px-3 py-1 text-[11.5px] font-semibold text-[#005EC4]">
            Mejor: 14 sem
          </span>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="tabular-nums text-[40px] font-extrabold leading-none tracking-tight text-text-primary">
            8
          </span>
          <span className="text-[16px] font-medium text-[#5A5A60]">semanas</span>
        </div>
      </section>

      {/* Month Calendar Grid */}
      <section className="rounded-[22px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[17px] font-bold text-text-primary">{monthData.label}</h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Mes anterior"
              disabled={monthId === "nov_2026"}
              onClick={() => handleToggleMonth("nov_2026")}
              className="flex h-7 w-7 items-center justify-center rounded-full text-[#5A5A60] transition-colors hover:bg-surface-subtle disabled:opacity-35"
            >
              <ChevronLeftIcon className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Mes siguiente"
              disabled={monthId === "dec_2026"}
              onClick={() => handleToggleMonth("dec_2026")}
              className="flex h-7 w-7 items-center justify-center rounded-full text-[#5A5A60] transition-colors hover:bg-surface-subtle disabled:opacity-35"
            >
              <ChevronRightIcon className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Weekday headers */}
        <div className="mb-2 grid grid-cols-7 text-center text-[11px] font-semibold text-[#6C6C72]">
          {WEEKDAY_HEADERS.map((day) => (
            <span key={day}>{day}</span>
          ))}
        </div>

        {/* Day cells */}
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

        {/* Legend */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border-hairline pt-3 text-[11px] font-medium text-[#5A5A60]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#007AFF]" aria-hidden="true" />
            Running
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#E06500]" aria-hidden="true" />
            Fuerza
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full bg-[#007AFF] ring-[1.5px] ring-[#E06500]"
              aria-hidden="true"
            />
            Doble
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full border-[1.8px] border-[#007AFF] bg-white"
              aria-hidden="true"
            />
            Hoy
          </span>
        </div>

        {/* Selected day compact summary */}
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
            <p className="mt-0.5 text-[11.5px] text-[#5A5A60]">{selectedDay.detail}</p>
          </div>
        )}
      </section>

      {/* 2x2 Monthly summary stats */}
      <div className="grid grid-cols-2 gap-2.5">
        <section className="rounded-[20px] bg-white p-3.5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
          <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#005EC4]">
            <RunnerIcon className="h-3.5 w-3.5" />
            <span>Distancia {monthId === "dec_2026" ? "dic." : "nov."}</span>
          </div>
          <p className="tabular-nums mt-2 text-[24px] font-extrabold leading-none text-text-primary">
            {monthData.distanceKm}{" "}
            <span className="text-[13px] font-medium text-[#5A5A60]">km</span>
          </p>
          <p className="mt-1.5 text-[11.5px] font-semibold text-[#157A34]">
            {monthData.distanceDelta}
          </p>
        </section>

        <section className="rounded-[20px] bg-white p-3.5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
          <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#B54708]">
            <DumbbellIcon className="h-3.5 w-3.5" />
            <span>Sesiones</span>
          </div>
          <p className="tabular-nums mt-2 text-[24px] font-extrabold leading-none text-text-primary">
            {monthData.totalSessions}
          </p>
          <p className="mt-1.5 text-[11.5px] font-medium text-[#5A5A60]">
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
          <p className="mt-1.5 text-[11.5px] font-medium text-[#5A5A60]">
            {monthData.activeTimePerWeek}
          </p>
        </section>

        <section className="rounded-[20px] bg-white p-3.5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
          <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#157A34]">
            <CheckCircleSolidIcon className="h-3.5 w-3.5 text-[#24A148]" />
            <span>Días activos</span>
          </div>
          <p className="tabular-nums mt-2 text-[24px] font-extrabold leading-none text-text-primary">
            {monthData.activeDays}{" "}
            <span className="text-[13px] font-medium text-[#5A5A60]">días</span>
          </p>
          <p className="mt-1.5 text-[11px] font-medium text-[#5A5A60]">
            {monthData.activeDaysPerWeek}
          </p>
        </section>
      </div>

      {/* Recent sessions list */}
      <section className="rounded-[22px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="text-[14.5px] font-bold text-text-primary">Últimas sesiones</h2>
          <span className="text-[11.5px] font-medium text-[#6C6C72]">Esta semana</span>
        </div>

        <ul className="divide-y divide-border-hairline">
          {monthData.recentSessions.map((session) => (
            <li
              key={`${session.dateShort}-${session.title}`}
              className="flex items-center justify-between gap-2 py-2.5 first:pt-1 last:pb-0"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    session.kind === "run" ? "bg-[#007AFF]" : "bg-[#E06500]"
                  }`}
                  aria-hidden="true"
                />
                <span className="shrink-0 text-[12px] font-medium text-[#6C6C72]">
                  {session.dateShort}
                </span>
                <span className="truncate text-[12.5px] font-semibold text-text-primary">
                  {session.title}
                </span>
              </div>
              <span className="tabular-nums shrink-0 text-[11.5px] font-medium text-[#6C6C72]">
                {session.metrics}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <p className="px-2 text-center text-[10px] text-text-muted">{MOBILE_AI_NOTICE}</p>
    </div>
  );
}
