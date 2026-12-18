import { useState } from "react";
import { useMockStore } from "../MockStoreContext";
import { type DayPlanItem, MOBILE_AI_NOTICE, WEEKDAY_NAMES } from "../types";
import { CheckGlyph, InlineNotice, SettingsCard, SettingsNavBar } from "./profileShared";

export const CANONICAL_WEEK_LABEL = "Semana del 30 nov al 6 dic";

// Weekly aggregates for the canonical mock week (Penpot Detail_Resumen_Semanal).
const WEEKLY_SCORE = 83;
const SCORE_ARCS: ReadonlyArray<{ color: string; share: number }> = [
  { color: "#5856D6", share: 0.2 },
  { color: "#007AFF", share: 0.3 },
  { color: "#E06500", share: 0.25 },
  { color: "#24A148", share: 0.25 },
];

interface MetricBox {
  tag: string;
  dot: string;
  value: string;
  valueClass?: string;
  sub: string;
}

function summarizeSessions(days: DayPlanItem[]) {
  const active = days.filter((day) => day.sessionType !== "rest");
  const runs = active.filter((day) => day.sessionType === "run").length;
  return {
    total: active.length,
    runs,
    gym: active.length - runs,
    rest: days.length - active.length,
  };
}

function ScoreRing() {
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const gap = 10;
  let offset = 0;
  return (
    <div className="relative h-[104px] w-[104px] shrink-0">
      <svg viewBox="0 0 104 104" className="h-full w-full -rotate-90" aria-hidden="true">
        {SCORE_ARCS.map((arc) => {
          const length = arc.share * circumference - gap;
          const dashOffset = -offset;
          offset += arc.share * circumference;
          return (
            <circle
              key={arc.color}
              cx="52"
              cy="52"
              r={radius}
              fill="none"
              stroke={arc.color}
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={`${length} ${circumference - length}`}
              strokeDashoffset={dashOffset}
            />
          );
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[22px] font-bold leading-none text-text-primary">{WEEKLY_SCORE}</span>
        <span className="mt-1 text-[10px] font-medium uppercase text-text-secondary">Media</span>
      </div>
    </div>
  );
}

function DayDot({ day }: { day: DayPlanItem }) {
  const isRest = day.sessionType === "rest";
  const isStrength = day.sessionType === "strength";
  const tone = isRest
    ? "bg-surface-subtle text-[#C7C7CC]"
    : isStrength
      ? "bg-[#FFF2E6] text-domain-strength"
      : "bg-[#EAF3FF] text-domain-running-ink";
  const label = isRest ? "descanso" : isStrength ? "gimnasio" : "running";
  return (
    <li
      className="flex flex-col items-center gap-1.5"
      aria-label={`${WEEKDAY_NAMES[day.dayKey]}: ${label}`}
    >
      <span className={`flex h-8 w-8 items-center justify-center rounded-full ${tone}`}>
        {isRest ? (
          <span className="h-1.5 w-1.5 rounded-full bg-current" />
        ) : (
          <CheckGlyph className="h-4 w-4" />
        )}
      </span>
      <span className="text-[12px] font-medium text-text-secondary">{day.dayKey}</span>
    </li>
  );
}

export function WeeklySummaryDetail() {
  const { state, setOverlay } = useMockStore();
  const days = state.profile.week1Days;
  const sessions = summarizeSessions(days);
  const [shared, setShared] = useState(false);

  const boxes: MetricBox[] = [
    {
      tag: "Actividad",
      dot: "bg-domain-strength",
      value: `${sessions.total} sesiones`,
      sub: `${sessions.runs} running · ${sessions.gym} gimnasio`,
    },
    { tag: "Running", dot: "bg-domain-running", value: "38,4 km", sub: "Ritmo medio 4:32 /km" },
    { tag: "Descanso", dot: "bg-domain-sleep", value: "7h 20m sueño", sub: "Media de 7 noches" },
    {
      tag: "Nutrición",
      dot: "bg-domain-nutrition",
      value: "Balance +220 kcal",
      valueClass: "text-[16px] text-macro-carbs",
      sub: "Dentro de tu margen",
    },
  ];

  return (
    <div className="space-y-3 pb-2" data-testid="weekly-summary-detail">
      <SettingsNavBar
        backLabel="Ajustes"
        backAriaLabel="Volver a Perfil y ajustes"
        title="Resumen semanal"
        onBack={() => setOverlay("perfil")}
      />

      <div className="space-y-0.5 px-0.5">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-text-muted">
          Resumen de la semana
        </p>
        <h2 className="text-[22px] font-bold leading-tight text-text-primary">
          {CANONICAL_WEEK_LABEL}
        </h2>
      </div>

      <SettingsCard label="Fitness Score medio">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-[13px] font-semibold text-text-secondary">Fitness Score medio</p>
            <div className="flex items-center gap-3">
              <span className="text-[48px] font-bold leading-none tracking-tight text-text-primary">
                {WEEKLY_SCORE}
              </span>
              <span className="rounded-full bg-[#E9F8EE] px-3 py-1 text-[12px] font-semibold text-macro-carbs">
                Estable · +2
              </span>
            </div>
            <p className="text-[13px] leading-snug text-text-secondary">
              Semana equilibrada entre carga y descanso, con buena regularidad en tus hábitos.
            </p>
          </div>
          <ScoreRing />
        </div>
      </SettingsCard>

      <div className="grid grid-cols-2 gap-3">
        {boxes.map((box) => (
          <section
            key={box.tag}
            aria-label={box.tag}
            className="space-y-1 rounded-[20px] bg-surface-card px-3.5 py-3.5"
          >
            <p className="flex items-center gap-1.5 text-[12px] font-semibold text-text-secondary">
              <span className={`h-2 w-2 rounded-full ${box.dot}`} />
              {box.tag}
            </p>
            <p
              className={`font-bold leading-tight ${box.valueClass ?? "text-[20px] text-text-primary"}`}
            >
              {box.value}
            </p>
            <p className="text-[11.5px] text-text-muted">{box.sub}</p>
          </section>
        ))}
      </div>

      <SettingsCard label="Ritmo de la semana" className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-[15px] font-semibold text-text-primary">Ritmo de la semana</h3>
          <span className="rounded-full bg-[#E9F8EE] px-3 py-1 text-[12px] font-semibold text-macro-carbs">
            8 semanas
          </span>
        </div>
        <ul className="grid grid-cols-7">
          {days.map((day) => (
            <DayDot key={day.dayKey} day={day} />
          ))}
        </ul>
        <p className="text-[12px] text-text-secondary">
          {sessions.total} días activos y {sessions.rest}{" "}
          {sessions.rest === 1 ? "jornada" : "jornadas"} de descanso planificado.
        </p>
      </SettingsCard>

      <SettingsCard label="Lectura de la semana" className="space-y-2.5">
        <h3 className="text-[15px] font-semibold text-text-primary">Lectura de la semana</h3>
        <ul className="space-y-2 text-[13px] leading-snug text-text-secondary">
          <li className="flex gap-2">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-domain-sleep" />
            Tu descanso medio (7h 20m) acompañó bien las {sessions.total} sesiones sin picos de
            fatiga.
          </li>
          <li className="flex gap-2">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-domain-nutrition" />
            El balance energético (+220 kcal) se mantiene estable y sostenible.
          </li>
        </ul>
        <p className="text-[11px] text-text-muted">{MOBILE_AI_NOTICE}</p>
      </SettingsCard>

      <button
        type="button"
        onClick={() => setShared(true)}
        className="w-full rounded-full bg-domain-running-ink py-3.5 text-[16px] font-semibold text-white hover:opacity-95"
      >
        Compartir resumen
      </button>
      {shared && (
        <InlineNotice>
          Resumen preparado. En la demo no se envía nada fuera de esta sesión.
        </InlineNotice>
      )}
    </div>
  );
}
