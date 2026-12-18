import { formatLongDateNoYearEs, getWeekdayKeyFromIso } from "../data/chartDateAxis";
import {
  type DashboardViewModel,
  formatSleepWindowEs,
  ILLUSTRATIVE_WAKE_MINUTES,
} from "../data/dashboardMapper";
import type { ScenarioProfile } from "../types";
import {
  BoltIcon,
  CheckCircleIcon,
  HeartIcon,
  MoonIcon,
  PulseIcon,
  TrendUpIcon,
} from "./briefingIcons";
import {
  getAcwrModel,
  getHrvChartModel,
  getSleepStages,
  getTodayPlanItem,
  parseSleepMinutes,
} from "./briefingModel";

const CARD =
  "rounded-[22px] border border-border-hairline bg-surface-card p-3 shadow-[0_2px_10px_rgba(28,28,30,0.045),0_1px_2px_rgba(28,28,30,0.03)]";

function getScoreTone(score: number) {
  if (score >= 80) {
    return {
      pillClass: "bg-domain-nutrition/8 text-domain-nutrition-ink",
      delta: "+2 vs ayer",
    };
  }
  if (score >= 65) {
    return {
      pillClass: "bg-domain-strength/8 text-domain-strength-ink",
      delta: "−4 vs ayer",
    };
  }
  return {
    pillClass: "bg-macro-protein/10 text-macro-protein",
    delta: "−14 vs ayer",
  };
}

/** DB_01: Tri-Arco Estado físico ring — number strictly centered, status conveyed via aria-label & badge. */
function TriArcoRing({ total, statusLabel }: { total: number; statusLabel: string }) {
  const r = 40;
  const cx = 50;
  const cy = 50;
  const C = 2 * Math.PI * r;
  // 3 balanced arcs with clean gaps (#5856D6 Descanso, #24A148 Nutrición, #E06500 Actividad)
  const seg1 = C * 0.27;
  const seg2 = C * 0.27;
  const seg3 = C * 0.34;
  const gap = C * 0.04;
  const ringAriaLabel =
    total > 0
      ? `Estado físico: ${total} sobre 100, ${statusLabel}`
      : `Estado físico: ${statusLabel}`;

  return (
    <div
      role="img"
      aria-label={ringAriaLabel}
      className="relative grid h-[88px] w-[88px] shrink-0 place-items-center"
    >
      <svg
        width="88"
        height="88"
        viewBox="0 0 100 100"
        className="col-start-1 row-start-1 block -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="var(--color-surface-subtle)"
          strokeWidth="9"
        />
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="var(--color-domain-sleep)"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={`${seg1} ${C - seg1}`}
          strokeDashoffset={0}
        />
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="var(--color-domain-nutrition)"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={`${seg2} ${C - seg2}`}
          strokeDashoffset={-(seg1 + gap)}
        />
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="var(--color-domain-strength)"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={`${seg3} ${C - seg3}`}
          strokeDashoffset={-(seg1 + seg2 + gap * 2)}
        />
      </svg>
      <span
        aria-hidden="true"
        className="col-start-1 row-start-1 flex items-center justify-center tabular-nums text-[26px] font-bold leading-none text-text-primary"
      >
        {total > 0 ? total : "—"}
      </span>
    </div>
  );
}

function ScoreSubBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="space-y-0.5">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-medium text-text-secondary">{label}</span>
        <span className="font-bold tabular-nums text-text-primary">{value > 0 ? value : "—"}</span>
      </div>
      <div className="h-[4.5px] w-full overflow-hidden rounded-full bg-surface-subtle">
        <div
          className="h-full rounded-full"
          style={{ width: `${Math.min(100, Math.max(0, value))}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

export function DayOverviewSlide({
  profile,
  todayIso,
}: {
  profile: ScenarioProfile;
  /** The profile's today: the API as_of for demos, the device date for the user. */
  todayIso: string;
}) {
  const today = getTodayPlanItem(profile.week1Days);
  const greetingName = profile.isColdStart ? "" : `, ${profile.shortName}`;
  const scoreTone = getScoreTone(profile.fitness.total);
  const streakLabel = profile.isColdStart ? "Semana 1" : "8 semanas";

  return (
    <div className="space-y-2">
      {/* Date & Greeting */}
      <div>
        <p className="text-[12px] font-medium text-text-secondary">
          {formatLongDateNoYearEs(todayIso)}
        </p>
        <h2 className="mt-0.5 text-[24px] font-bold leading-[1.15] tracking-[-0.02em] text-text-primary">
          Buenos días{greetingName}
        </h2>
      </div>

      {/* Weather & Sync context pills */}
      <div className="grid grid-cols-2 gap-2">
        <div className="flex h-[28px] items-center justify-center rounded-full bg-surface-card px-2.5 text-[11px] font-medium text-text-primary shadow-[0_2px_8px_rgba(28,28,30,0.04)]">
          <span className="truncate">14° · Despejado · Madrid</span>
        </div>
        <div className="flex h-[28px] items-center justify-center gap-1.5 rounded-full bg-surface-card px-2.5 text-[11px] font-medium text-text-secondary shadow-[0_2px_8px_rgba(28,28,30,0.04)]">
          <span
            className="h-[6.5px] w-[6.5px] shrink-0 rounded-full bg-domain-nutrition"
            aria-hidden="true"
          />
          <span className="truncate">
            {profile.isColdStart ? "Calibración · Día 1" : "Sincronizado · 07:14"}
          </span>
        </div>
      </div>

      {/* Estado físico Tri-Arco Card */}
      <section className={`${CARD} flex items-center gap-3`}>
        <TriArcoRing total={profile.fitness.total} statusLabel={profile.fitness.statusLabel} />
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-center justify-between gap-1.5">
            <h3 className="text-[13.5px] font-semibold text-text-primary">Estado físico</h3>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${scoreTone.pillClass}`}
            >
              {profile.isColdStart ? "Inicial" : profile.fitness.statusLabel}
            </span>
          </div>
          <div className="space-y-1">
            <ScoreSubBar label="Descanso · 30 %" value={profile.fitness.rest} color="#5856D6" />
            <ScoreSubBar
              label="Nutrición · 30 %"
              value={profile.fitness.nutrition}
              color="#24A148"
            />
            <ScoreSubBar
              label="Actividad · 40 %"
              value={profile.fitness.activity}
              color="#E06500"
            />
          </div>
        </div>
      </section>

      {/* Constancia semanal Card */}
      <section className={`${CARD} space-y-2`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <CheckCircleIcon color="#24A148" />
            <h3 className="text-[13.5px] font-semibold text-text-primary">Constancia semanal</h3>
          </div>
          <span className="rounded-full bg-domain-running/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-domain-running-ink">
            {streakLabel}
          </span>
        </div>

        <ol aria-label="Semana actual" className="grid grid-cols-7 gap-1">
          {profile.week1Days.map((day) => {
            const isToday = day.dayKey === getWeekdayKeyFromIso(todayIso);
            const isDone = day.status === "completed";
            const isPlanned = day.status === "planned";
            const isMissed = day.status === "missed";

            return (
              <li
                key={day.dayKey}
                aria-current={isToday ? "date" : undefined}
                className="flex flex-col items-center gap-1"
              >
                {isDone ? (
                  <span
                    className="flex h-[28px] w-[28px] items-center justify-center rounded-full bg-domain-nutrition"
                    aria-hidden="true"
                  >
                    <svg width="12" height="9" viewBox="0 0 13 10" fill="none" aria-hidden="true">
                      <path
                        d="M1.5 5.2L4.9 8.4L11.5 1.8"
                        stroke="var(--color-surface-card)"
                        strokeWidth="2.1"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                ) : isToday ? (
                  <span
                    className="flex h-[28px] w-[28px] items-center justify-center rounded-full border-2 border-domain-running bg-domain-running/10"
                    aria-hidden="true"
                  >
                    <span className="h-[7px] w-[7px] rounded-full bg-domain-running" />
                  </span>
                ) : isPlanned ? (
                  <span
                    className="flex h-[28px] w-[28px] items-center justify-center rounded-full border border-dashed border-text-tertiary bg-surface-card"
                    aria-hidden="true"
                  />
                ) : isMissed ? (
                  <span
                    className="flex h-[28px] w-[28px] items-center justify-center rounded-full border border-macro-protein/30 bg-macro-protein/10"
                    aria-hidden="true"
                  >
                    <span className="h-[2px] w-[8px] rounded-full bg-macro-protein" />
                  </span>
                ) : (
                  <span
                    className="flex h-[28px] w-[28px] items-center justify-center rounded-full border border-border-hairline bg-surface-canvas"
                    aria-hidden="true"
                  >
                    <span className="h-[1.8px] w-[8px] rounded-full bg-text-tertiary" />
                  </span>
                )}
                <span
                  className={`text-[10.5px] leading-none ${
                    isToday
                      ? "font-bold text-domain-running-ink"
                      : isDone
                        ? "font-semibold text-text-primary"
                        : "font-medium text-text-muted"
                  }`}
                >
                  {day.dayKey}
                </span>
                <span className="sr-only">{day.dayNumber}</span>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Agenda de hoy */}
      <div className="space-y-1">
        <p className="text-[12px] font-semibold text-text-secondary">Agenda de hoy</p>
        <section className={`${CARD} divide-y divide-border-hairline px-3.5 py-0.5`}>
          <div className="flex items-center gap-2.5 py-2">
            <span className="w-[40px] shrink-0 text-[12px] font-semibold tabular-nums text-text-secondary">
              10:30
            </span>
            <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-text-primary">
              Revisión producto
            </span>
            <span className="shrink-0 text-[11.5px] font-medium text-text-muted">45 min</span>
          </div>

          <div className="flex items-center gap-2.5 py-2">
            <span className="w-[40px] shrink-0 text-[12px] font-semibold tabular-nums text-text-secondary">
              14:00
            </span>
            <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-text-primary">
              Comida equipo
            </span>
            <span className="shrink-0 text-[11.5px] font-medium text-text-muted">1 h</span>
          </div>

          <div className="flex items-center gap-2 py-2">
            <span
              className="h-[28px] w-[3px] shrink-0 rounded-full bg-domain-running"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-bold text-domain-running-ink">
                {today?.title ?? profile.briefing.proposedTitle}
              </p>
              {today && (
                <p className="truncate text-[11px] font-medium text-text-secondary">
                  {today.subtitle}
                </p>
              )}
            </div>
            <span className="shrink-0 rounded-full bg-domain-running/10 px-2 py-0.5 text-[10.5px] font-semibold text-domain-running-ink">
              Hoy
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}

/** DB_02: Ticked Sleep Score Ring — number centered cleanly, status in aria-label. */
function SleepScoreRing({ score }: { score: number }) {
  const cx = 44;
  const cy = 44;
  const r = 36;
  const C = 2 * Math.PI * r;
  const pct = Math.min(100, Math.max(0, score));
  const filled = (pct / 100) * C;
  const label = score >= 80 ? "Alto" : score >= 60 ? "Medio" : score > 0 ? "Bajo" : "Sin datos";
  const ringColor = score >= 75 ? "#5856D6" : score >= 55 ? "#E06500" : "#E02820";

  const ticks = Array.from({ length: 24 }, (_, idx) => {
    const angle = (idx * 15 * Math.PI) / 180;
    const x1 = cx + Math.cos(angle) * 26.5;
    const y1 = cy + Math.sin(angle) * 26.5;
    const x2 = cx + Math.cos(angle) * 29;
    const y2 = cy + Math.sin(angle) * 29;
    return { idx, x1, y1, x2, y2 };
  });

  return (
    <div
      role="img"
      aria-label={
        score > 0 ? `Puntuación de sueño: ${score}, ${label}` : "Puntuación de sueño: sin datos"
      }
      className="relative grid h-[74px] w-[74px] shrink-0 place-items-center"
    >
      <svg
        width="74"
        height="74"
        viewBox="0 0 88 88"
        className="col-start-1 row-start-1 block"
        aria-hidden="true"
      >
        {ticks.map((tick) => (
          <line
            key={tick.idx}
            x1={tick.x1}
            y1={tick.y1}
            x2={tick.x2}
            y2={tick.y2}
            stroke="var(--color-border-hairline)"
            strokeWidth="0.9"
            strokeLinecap="round"
          />
        ))}
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="var(--color-surface-subtle)"
          strokeWidth="7"
        />
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke={ringColor}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={`${filled} ${C}`}
          transform="rotate(-90 44 44)"
        />
      </svg>
      <span
        aria-hidden="true"
        className="col-start-1 row-start-1 flex items-center justify-center tabular-nums text-[24px] font-bold leading-none text-text-primary"
      >
        {score > 0 ? score : "—"}
      </span>
    </div>
  );
}

/** DB_02: Apple-Health style Hypnogram SVG matching Penpot DB02_Hypno. */
function SleepHypnogramSvg({ isShort }: { isShort: boolean }) {
  // Exact Penpot segments: row 0=Despierto(y=6), 1=REM(y=34), 2=Ligero(y=62), 3=Profundo(y=90)
  const blocks = isShort
    ? [
        { x: 58, y: 6, w: 12, color: "#E06500" },
        { x: 70, y: 62, w: 46, color: "#007AFF" },
        { x: 116, y: 90, w: 28, color: "#5856D6" },
        { x: 144, y: 62, w: 34, color: "#007AFF" },
        { x: 178, y: 6, w: 18, color: "#E06500" },
        { x: 196, y: 62, w: 42, color: "#007AFF" },
        { x: 238, y: 34, w: 32, color: "#0066DB" },
        { x: 270, y: 62, w: 36, color: "#007AFF" },
        { x: 306, y: 6, w: 16, color: "#E06500" },
      ]
    : [
        { x: 58, y: 6, w: 8, color: "#E06500" },
        { x: 66, y: 62, w: 30, color: "#007AFF" },
        { x: 96, y: 90, w: 35, color: "#5856D6" },
        { x: 130, y: 62, w: 24, color: "#007AFF" },
        { x: 155, y: 34, w: 27, color: "#0066DB" },
        { x: 181, y: 6, w: 8, color: "#E06500" },
        { x: 189, y: 62, w: 32, color: "#007AFF" },
        { x: 222, y: 90, w: 30, color: "#5856D6" },
        { x: 251, y: 62, w: 21, color: "#007AFF" },
        { x: 272, y: 34, w: 32, color: "#0066DB" },
        { x: 305, y: 62, w: 13, color: "#007AFF" },
        { x: 318, y: 6, w: 8, color: "#E06500" },
      ];

  const rows = [
    { label: "Despierto", y: 18 },
    { label: "REM", y: 46 },
    { label: "Ligero", y: 74 },
    { label: "Profundo", y: 102 },
  ];
  const xTicks = isShort
    ? [
        { label: "01:40", x: 58 },
        { label: "03:00", x: 125 },
        { label: "04:15", x: 192 },
        { label: "05:30", x: 259 },
        { label: "06:25", x: 316 },
      ]
    : [
        { label: "23:30", x: 58 },
        { label: "01:30", x: 125 },
        { label: "03:30", x: 192 },
        { label: "05:30", x: 259 },
        { label: "07:15", x: 316 },
      ];

  return (
    <svg viewBox="0 0 326 132" className="h-[104px] w-full" role="img" aria-label="Fases del sueño">
      {/* Vertical guide lines */}
      {[58, 125, 192, 259, 326].map((x) => (
        <line
          key={x}
          x1={x}
          y1={0}
          x2={x}
          y2={112}
          stroke="var(--color-surface-subtle)"
          strokeWidth="0.8"
        />
      ))}
      {/* Horizontal row hairlines */}
      {[28, 56, 84].map((y) => (
        <line
          key={y}
          x1={58}
          y1={y}
          x2={326}
          y2={y}
          stroke="var(--color-border-hairline)"
          strokeWidth="0.6"
        />
      ))}

      {/* Y-axis labels */}
      {rows.map((row) => (
        <text
          key={row.label}
          x={0}
          y={row.y}
          fill="var(--color-text-muted)"
          fontSize="10.5"
          fontWeight="500"
        >
          {row.label}
        </text>
      ))}

      {/* Vertical translucent connectors between consecutive stage blocks */}
      {blocks.slice(0, -1).map((block, idx) => {
        const next = blocks[idx + 1];
        if (!next) return null;
        const yTop = Math.min(block.y, next.y) + 8;
        const yBot = Math.max(block.y, next.y) + 8;
        return (
          <rect
            key={`${block.x}-conn`}
            x={block.x + block.w - 1}
            y={yTop}
            width={2}
            height={Math.max(0, yBot - yTop)}
            fill={block.color}
            fillOpacity={0.28}
          />
        );
      })}

      {/* Rounded sleep stage pills */}
      {blocks.map((block) => (
        <rect
          key={`${block.x}-${block.y}`}
          x={block.x}
          y={block.y}
          width={block.w}
          height={16}
          rx={4}
          fill={block.color}
        />
      ))}

      {/* Bottom time axis */}
      {xTicks.map((tick, idx) => (
        <text
          key={tick.label}
          x={tick.x}
          y={128}
          textAnchor={idx === 0 ? "start" : idx === xTicks.length - 1 ? "end" : "middle"}
          fill="var(--color-text-muted)"
          fontSize="10"
          fontWeight="500"
        >
          {tick.label}
        </text>
      ))}
    </svg>
  );
}

export function SleepSlide({ profile }: { profile: ScenarioProfile }) {
  const { health } = profile;
  const stages = getSleepStages(health.sleepScore, health.sleepDurationLabel);
  const totalMins = parseSleepMinutes(health.sleepDurationLabel);
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  const isShort = health.sleepScore > 0 && health.sleepScore < 65;
  const windowLabel = formatSleepWindowEs(
    totalMins,
    isShort ? ILLUSTRATIVE_WAKE_MINUTES.alert : ILLUSTRATIVE_WAKE_MINUTES.rested,
  );
  const efficiencyLabel =
    health.sleepEfficiencyPct > 0 ? ` · Eficiencia ${health.sleepEfficiencyPct} %` : "";
  const cyclesLabel = isShort ? "2 ciclos" : "4 ciclos";

  return (
    <div className="space-y-2">
      {/* Top Hero Row */}
      <div className="flex items-center justify-between gap-2.5">
        <div className="min-w-0">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.04em] text-domain-sleep">
            Sueño de anoche
          </h2>
          {totalMins > 0 ? (
            <p className="mt-0.5 flex items-baseline gap-0.5 tabular-nums leading-none text-text-primary">
              <span className="text-[34px] font-bold tracking-tight">{hours}</span>
              <span className="mr-1 text-[17px] font-semibold text-text-secondary">h</span>
              <span className="text-[34px] font-bold tracking-tight">
                {String(mins).padStart(2, "0")}
              </span>
              <span className="text-[17px] font-semibold text-text-secondary">m</span>
            </p>
          ) : (
            <p className="mt-0.5 text-[28px] font-bold leading-none text-text-primary">Sin datos</p>
          )}
          <p className="mt-1 truncate text-[11.5px] font-medium text-text-secondary">
            {totalMins > 0
              ? `${windowLabel}${efficiencyLabel}`
              : "Sincroniza tu reloj para medir fases"}
          </p>
          <p className="truncate text-[10.5px] font-medium text-text-muted">
            {totalMins > 0
              ? `Registrado: ${health.sleepDurationLabel}`
              : "Calibración de descanso pendiente"}
          </p>
        </div>

        <SleepScoreRing score={health.sleepScore} />
      </div>

      {/* Card 1: Hypnogram */}
      <section className={`${CARD} space-y-1.5`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <MoonIcon color="#5856D6" />
            <h3 className="text-[14px] font-semibold text-domain-sleep">Fases de la noche</h3>
          </div>
          <span className="text-[11.5px] font-medium text-text-muted">
            {stages.length > 0 ? cyclesLabel : "Sin registros"}
          </span>
        </div>

        {stages.length > 0 ? (
          <SleepHypnogramSvg isShort={isShort} />
        ) : (
          <p className="py-5 text-center text-[12px] text-text-secondary">
            Aún no hay noches suficientes para mostrar las fases del sueño.
          </p>
        )}
      </section>

      {/* Card 2: 2x2 Stage Breakdown Grid */}
      {stages.length > 0 && (
        <section className={`${CARD} p-0`}>
          <div className="grid grid-cols-2 divide-x divide-border-hairline">
            {stages.slice(0, 2).map((stage) => (
              <div key={stage.key} className="space-y-1 p-2.5">
                <div className="flex items-center justify-between text-[11.5px] font-semibold">
                  <span className="text-text-secondary">{stage.label}</span>
                  <span className="tabular-nums text-text-muted">{stage.percent} %</span>
                </div>
                <p className="text-[16px] font-bold leading-tight tabular-nums text-text-primary">
                  {stage.durationLabel}
                </p>
                <div className="h-[3px] w-full overflow-hidden rounded-full bg-border-hairline">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.min(100, Math.max(12, stage.percent * 2.4))}%`,
                      backgroundColor: stage.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="h-px bg-border-hairline" />
          <div className="grid grid-cols-2 divide-x divide-border-hairline">
            {stages.slice(2, 4).map((stage) => (
              <div key={stage.key} className="space-y-1 p-2.5">
                <div className="flex items-center justify-between text-[11.5px] font-semibold">
                  <span className="text-text-secondary">{stage.label}</span>
                  <span className="tabular-nums text-text-muted">{stage.percent} %</span>
                </div>
                <p className="text-[16px] font-bold leading-tight tabular-nums text-text-primary">
                  {stage.durationLabel}
                </p>
                <div className="h-[3px] w-full overflow-hidden rounded-full bg-border-hairline">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.min(100, Math.max(15, stage.percent * 1.4))}%`,
                      backgroundColor: stage.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Bottom Insight Pill */}
      <div
        className={`rounded-[14px] border px-3.5 py-2 text-[12px] font-semibold ${
          isShort
            ? "border-macro-protein/30 bg-macro-protein/10 text-macro-protein"
            : "border-domain-sleep/20 bg-surface-card text-domain-sleep"
        }`}
      >
        {health.sleepDeltaLabel} ·{" "}
        {isShort
          ? "Déficit de descanso detectado"
          : health.sleepScore > 0
            ? "Descanso reparador"
            : "Pendiente de primera noche"}
      </div>
    </div>
  );
}

/** DB_03: Apple Vitals-style 7-Day HRV chart matching Penpot DB03_Vitals. */
function HrvSevenDaySvg({
  low,
  high,
  points,
}: {
  low: number;
  high: number;
  points: ReturnType<typeof getHrvChartModel>["dailyPoints"];
}) {
  const minVal = Math.max(25, low - 20);
  const maxVal = high + 16;
  const plotLeft = 0;
  const plotRight = 286;
  const plotTop = 14;
  const plotBottom = 110;
  const mapY = (val: number) => {
    const clamped = Math.max(minVal, Math.min(maxVal, val));
    return plotBottom - ((clamped - minVal) / (maxVal - minVal)) * (plotBottom - plotTop);
  };

  const bandTop = mapY(high);
  const bandBottom = mapY(low);
  // A narrow measured band (e.g. 60–63 ms) leaves no room for two axis labels; the card header names it.
  const isNarrowBand = bandBottom - bandTop < 12;

  return (
    <svg
      viewBox="0 0 326 130"
      className="h-[108px] w-full"
      role="img"
      aria-label="Evolución VHR 7 días"
    >
      {/* Top & bottom gridlines */}
      <line
        x1={plotLeft}
        y1={plotTop}
        x2={plotRight}
        y2={plotTop}
        stroke="var(--color-border-hairline)"
        strokeWidth="0.75"
      />
      <line
        x1={plotLeft}
        y1={plotBottom}
        x2={plotRight}
        y2={plotBottom}
        stroke="var(--color-border-hairline)"
        strokeWidth="0.75"
      />

      {/* Shaded personal baseline band */}
      <rect
        x={plotLeft}
        y={bandTop}
        width={plotRight}
        height={Math.max(12, bandBottom - bandTop)}
        fill="var(--color-domain-running)"
        fillOpacity={0.09}
      />
      <line
        x1={plotLeft}
        y1={bandTop}
        x2={plotRight}
        y2={bandTop}
        stroke="var(--color-domain-running)"
        strokeOpacity={0.5}
        strokeWidth="0.8"
        strokeDasharray="3 3"
      />
      <line
        x1={plotLeft}
        y1={bandBottom}
        x2={plotRight}
        y2={bandBottom}
        stroke="var(--color-domain-running)"
        strokeOpacity={0.5}
        strokeWidth="0.8"
        strokeDasharray="3 3"
      />

      {/* Right Y-axis ticks */}
      <text x={296} y={plotTop + 3} fill="var(--color-text-muted)" fontSize="10" fontWeight="500">
        {maxVal}
      </text>
      {isNarrowBand ? (
        <text
          x={294}
          y={(bandTop + bandBottom) / 2 + 3}
          fill="var(--color-domain-running-ink)"
          fontSize="10"
          fontWeight="600"
        >
          {low}–{high}
        </text>
      ) : (
        <>
          <text
            x={296}
            y={bandTop + 3}
            fill="var(--color-domain-running-ink)"
            fontSize="10"
            fontWeight="600"
          >
            {high}
          </text>
          <text
            x={296}
            y={bandBottom + 3}
            fill="var(--color-domain-running-ink)"
            fontSize="10"
            fontWeight="600"
          >
            {low}
          </text>
        </>
      )}
      <text
        x={296}
        y={plotBottom + 3}
        fill="var(--color-text-muted)"
        fontSize="10"
        fontWeight="500"
      >
        {minVal}
      </text>

      {/* 7 daily capsules + dots */}
      {points.map((pt, idx) => {
        const cx = 22 + idx * 40;
        const cy = mapY(pt.value);
        const capTop = Math.max(plotTop + 2, mapY(pt.value + pt.spread));
        const capBot = Math.min(plotBottom - 2, mapY(pt.value - pt.spread));
        const color = pt.isLow ? "#E0244D" : "#007AFF";

        return (
          <g key={pt.day}>
            <rect
              x={cx - 6}
              y={capTop}
              width={12}
              height={Math.max(14, capBot - capTop)}
              rx={6}
              fill={color}
              fillOpacity={pt.isLow ? 0.2 : 0.24}
            />
            <circle
              cx={cx}
              cy={cy}
              r={pt.isToday ? 5 : 4}
              fill={color}
              stroke={pt.isToday ? "#FFFFFF" : "none"}
              strokeWidth={pt.isToday ? 2 : 0}
            />
            <text
              x={cx}
              y={126}
              textAnchor="middle"
              fill={pt.isToday ? "#1C1C1E" : pt.isLow ? "#C41E16" : "#6C6C72"}
              fontSize="10.5"
              fontWeight={pt.isToday || pt.isLow ? "700" : "500"}
            >
              {pt.day}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function RecoverySlide({
  profile,
  dashboard = null,
}: {
  profile: ScenarioProfile;
  dashboard?: DashboardViewModel | null;
}) {
  const { health } = profile;
  const hasData = health.hrvMs > 0;
  const hrv = getHrvChartModel(profile, dashboard?.hrv);
  const rhrRange = dashboard?.restingHr.typicalRangeBpm.value ?? null;
  const rhrRangeLabel = rhrRange ? `Basal ${rhrRange[0]}–${rhrRange[1]}` : "Calibrando";
  const isCritical = profile.briefing.hasSafetyVeto;
  const isModerate = profile.briefing.kind === "moderate_change";

  const pillClasses = isCritical
    ? "bg-macro-protein/10 text-macro-protein"
    : isModerate
      ? "bg-domain-strength/8 text-domain-strength-ink"
      : "bg-domain-nutrition/8 text-domain-nutrition-ink";

  const stressLevel =
    health.stressAvg === 0
      ? { label: "—", cls: "bg-surface-canvas text-text-muted" }
      : health.stressAvg <= 30
        ? { label: "Bajo", cls: "bg-domain-nutrition/8 text-domain-nutrition-ink" }
        : health.stressAvg <= 45
          ? { label: "Medio", cls: "bg-domain-strength/8 text-domain-strength-ink" }
          : { label: "Alto", cls: "bg-macro-protein/10 text-macro-protein" };

  return (
    <div className="space-y-2">
      {/* Hero Row */}
      <div>
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.04em] text-domain-running-ink">
          Variabilidad cardíaca (VHR)
        </h2>
        <div className="mt-0.5 flex items-center justify-between gap-2">
          <p className="flex items-baseline gap-1.5 leading-none tabular-nums">
            <span className="text-[34px] font-bold tracking-tight text-text-primary">
              {hasData ? health.hrvMs : "—"}
            </span>
            <span className="text-[16px] font-semibold text-text-secondary">
              {hasData ? "ms" : "Sin datos"}
            </span>
          </p>
          <span className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${pillClasses}`}>
            {health.hrvStatusLabel}
          </span>
        </div>
      </div>

      {/* Card 1: Personal Baseline Range Gauge */}
      <section className={`${CARD} space-y-2`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <PulseIcon color="#0066DB" />
            <h3 className="text-[14px] font-semibold text-domain-running-ink">
              Rango basal personal
            </h3>
          </div>
          <span className="text-[11.5px] font-medium text-text-muted">
            {hasData ? `Media 7D: ${hrv.avg7d} ms` : "Sin base"}
          </span>
        </div>

        <div className="space-y-1.5">
          <div className="relative flex h-[20px] items-center">
            <div className="flex h-[9px] w-full gap-[1.5px] overflow-hidden rounded-full">
              <div className="w-[23%] bg-[#E02820]" />
              <div className="w-[14%] bg-domain-strength" />
              <div className="w-[39%] bg-domain-nutrition" />
              <div className="w-[24%] bg-domain-strength" />
            </div>
            {hasData && (
              <div
                className="absolute top-1/2 flex h-[20px] w-[8px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-surface-card shadow-sm"
                style={{ left: `${hrv.markerPercent}%` }}
                aria-hidden="true"
              >
                <span className="h-[16px] w-[4px] rounded-full bg-text-primary" />
              </div>
            )}
          </div>
          <div className="flex items-center justify-between text-[10.5px] font-semibold">
            <span className="text-macro-protein">Bajo</span>
            <span className="text-domain-nutrition-ink">
              {hrv.low}–{hrv.high} ms · Equilibrado
            </span>
            <span className="text-domain-strength-ink">Desequil.</span>
          </div>
        </div>
      </section>

      {/* Card 2: 7-day HRV Evolution */}
      <section className={`${CARD} space-y-1.5`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <PulseIcon color="#0066DB" />
            <h3 className="text-[14px] font-semibold text-domain-running-ink">Evolución 7 días</h3>
          </div>
          <span className="text-[11.5px] font-medium text-text-muted">
            Basal {hrv.low}–{hrv.high}
          </span>
        </div>

        {hasData ? (
          <HrvSevenDaySvg low={hrv.low} high={hrv.high} points={hrv.dailyPoints} />
        ) : (
          <p className="py-4 text-center text-[12px] text-text-secondary">
            Se calculará tu banda basal tras 4 noches de registro.
          </p>
        )}
      </section>

      {/* 3 Compact Metric Mini-Cards */}
      <div className="grid grid-cols-3 gap-2">
        <section className={`${CARD} p-2.5`}>
          <div className="flex items-center gap-1">
            <HeartIcon color="#E0244D" />
            <span className="truncate text-[11px] font-semibold text-domain-hr">FC reposo</span>
          </div>
          <p className="mt-1 flex items-baseline gap-0.5 tabular-nums">
            <span className="text-[19px] font-bold text-text-primary">
              {health.restingHrBpm > 0 ? health.restingHrBpm : "—"}
            </span>
            {health.restingHrBpm > 0 && (
              <span className="text-[10.5px] font-medium text-text-secondary">lpm</span>
            )}
          </p>
          <p className="mt-1 truncate text-[10px] font-medium text-text-secondary">
            {rhrRangeLabel}
          </p>
        </section>

        <section className={`${CARD} p-2.5`}>
          <div className="flex items-center gap-1">
            <PulseIcon color="#007AFF" size={13} />
            <span className="truncate text-[11px] font-semibold text-domain-running-ink">
              Pico VHR
            </span>
          </div>
          <p className="mt-1 flex items-baseline gap-0.5 tabular-nums">
            <span className="text-[19px] font-bold text-text-primary">
              {hrv.peakMs > 0 ? hrv.peakMs : "—"}
            </span>
            {hrv.peakMs > 0 && (
              <span className="text-[10.5px] font-medium text-text-secondary">ms</span>
            )}
          </p>
          <p className="mt-1 truncate text-[10px] font-medium text-text-secondary">
            {hrv.peakCaption}
          </p>
        </section>

        <section className={`${CARD} p-2.5`}>
          <div className="flex items-center gap-1">
            <BoltIcon color="#24A148" size={13} />
            <span className="truncate text-[11px] font-semibold text-domain-nutrition-ink">
              Estrés
            </span>
          </div>
          <p className="mt-1 text-[19px] font-bold leading-tight tabular-nums text-text-primary">
            {health.stressAvg > 0 ? health.stressAvg : "—"}
          </p>
          <span
            className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${stressLevel.cls}`}
          >
            {stressLevel.label}
          </span>
        </section>
      </div>

      {/* Bottom insight line */}
      <p
        className={`text-center text-[12px] font-semibold ${
          isCritical
            ? "text-macro-protein"
            : isModerate
              ? "text-domain-strength-ink"
              : "text-domain-running-ink"
        }`}
      >
        {isCritical
          ? "Sistema nervioso fatigado · Limitar a Z2"
          : isModerate
            ? "Recuperación parcial · Controla la intensidad"
            : "Sistema nervioso recuperado · Apto para intensidad"}
      </p>
    </div>
  );
}

/** DB_04: ACWR Ratio Circular Ring — number centered cleanly, status in aria-label & card badge. */
function AcwrRatioRing({
  ratioLabel,
  ratioValue,
  statusLabel,
  isAlert,
}: {
  ratioLabel: string;
  ratioValue: number;
  statusLabel: string;
  isAlert: boolean;
}) {
  const r = 40;
  const C = 2 * Math.PI * r;
  const pct = ratioValue > 0 ? Math.min(92, Math.max(25, (ratioValue / 1.55) * 100)) : 0;
  const filled = (pct / 100) * C;
  const stroke = isAlert ? "#E02820" : "#24A148";

  return (
    <div
      role="img"
      aria-label={`Ratio ACWR: ${ratioLabel}, ${statusLabel}`}
      className="relative grid h-[78px] w-[78px] shrink-0 place-items-center"
    >
      <svg
        width="78"
        height="78"
        viewBox="0 0 100 100"
        className="col-start-1 row-start-1 block -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="var(--color-surface-subtle)"
          strokeWidth="9"
        />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={stroke}
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={`${filled} ${C}`}
        />
      </svg>
      <span
        aria-hidden="true"
        className="col-start-1 row-start-1 flex items-center justify-center tabular-nums text-[19px] font-bold leading-none text-text-primary"
      >
        {ratioLabel}
      </span>
    </div>
  );
}

function LoadFocusSlider({
  label,
  valueText,
  bandClass,
  dotColor,
  dotPercent,
}: {
  label: string;
  valueText: string;
  bandClass: string;
  dotColor: string;
  dotPercent: number;
}) {
  return (
    <div className="space-y-0.5">
      <div className="flex items-center justify-between text-[11.5px]">
        <span className="font-medium text-text-primary">{label}</span>
        <span className="font-semibold tabular-nums text-text-primary">{valueText}</span>
      </div>
      <div className="relative flex h-[14px] items-center">
        <div className="h-[5px] w-full rounded-full bg-surface-subtle" />
        <div className={`absolute left-[32%] h-[9px] w-[36%] rounded-full ${bandClass}`} />
        <span
          className="absolute flex h-[13px] w-[13px] -translate-x-1/2 items-center justify-center rounded-full bg-surface-card shadow-xs"
          style={{ left: `${dotPercent}%` }}
          aria-hidden="true"
        >
          <span className="h-[8px] w-[8px] rounded-full" style={{ backgroundColor: dotColor }} />
        </span>
      </div>
    </div>
  );
}

export function GeneralStatusSlide({ profile }: { profile: ScenarioProfile }) {
  const { fitness, health } = profile;
  const acwr = getAcwrModel(profile);
  const score = fitness.total;
  const isLow = score > 0 && score < 60;
  const isMod = score >= 60 && score < 78;

  const statusPill = isLow
    ? { text: "Baja · Solo suave Z2", cls: "bg-macro-protein/10 text-macro-protein", level: "Baja" }
    : isMod
      ? {
          text: "Moderada · Controlar",
          cls: "bg-domain-strength/8 text-domain-strength-ink",
          level: "Moderada",
        }
      : {
          text: "Alta · Apto intensidad",
          cls: "bg-domain-running/10 text-domain-running-ink",
          level: "Alta",
        };

  const markerLeft = Math.max(6, Math.min(94, score > 0 ? score : 50));

  return (
    <div className="space-y-2">
      {/* Hero Row — strictly "Estado general", NEVER "(Readiness)" */}
      <div>
        <h2 className="text-[11px] font-bold uppercase tracking-[0.04em] text-domain-running-ink">
          Estado general
        </h2>
        <div className="mt-0.5 flex items-center justify-between gap-2">
          <p className="flex items-baseline gap-1 leading-none tabular-nums">
            <span className="text-[32px] font-bold tracking-tight text-text-primary">
              {score > 0 ? score : "—"}
            </span>
            <span className="text-[15px] font-semibold text-text-secondary">/100</span>
          </p>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusPill.cls}`}
          >
            {profile.isColdStart ? "Calibración inicial" : statusPill.text}
          </span>
        </div>
      </div>

      {/* Card 1: 5-Zone Predisposición Bar */}
      <section className={`${CARD} space-y-1.5 py-2`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <BoltIcon color="#007AFF" />
            <h3 className="text-[13.5px] font-semibold text-text-primary">Predisposición</h3>
          </div>
          <span className="text-[12px] font-semibold text-text-secondary">
            {profile.isColdStart ? "Día 1" : statusPill.level}
          </span>
        </div>

        <div className="space-y-1">
          <div className="relative flex h-[16px] items-center">
            <div className="flex h-[8px] w-full gap-[2px] overflow-hidden rounded-full">
              <div className="w-[22%] bg-[#E02820]" />
              <div className="w-[24%] bg-domain-strength" />
              <div className="w-[24%] bg-domain-nutrition" />
              <div className="w-[20%] bg-domain-running" />
              <div className="w-[10%] bg-domain-sleep" />
            </div>
            <div
              className="absolute top-1/2 flex h-[16px] w-[8px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-surface-card shadow-sm"
              style={{ left: `${markerLeft}%` }}
              aria-hidden="true"
            >
              <span className="h-[12px] w-[4px] rounded-full bg-text-primary" />
            </div>
          </div>
          <div className="flex items-center justify-between text-[10px] font-semibold tabular-nums">
            <span className="text-text-muted">0</span>
            <span className="text-domain-nutrition-ink">50 · Mod.</span>
            <span className="text-domain-running-ink">
              {score > 0 ? `${score} · ${statusPill.level}` : "—"}
            </span>
            <span className="text-domain-sleep">100</span>
          </div>
        </div>
      </section>

      {/* Card 2: Estado de entrenamiento (ACWR Ratio Ring + Acute/Chronic) */}
      <section className={`${CARD} space-y-1.5 py-2`}>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[13.5px] font-semibold text-text-primary">Estado de entrenamiento</h3>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
              acwr.isAlert
                ? "bg-macro-protein/10 text-macro-protein"
                : "bg-domain-nutrition/8 text-domain-nutrition-ink"
            }`}
          >
            {acwr.badgeLabel}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <AcwrRatioRing
            ratioLabel={acwr.ratioLabel}
            ratioValue={acwr.ratioValue}
            statusLabel={acwr.statusLabel}
            isAlert={acwr.isAlert}
          />
          <div className="min-w-0 flex-1 divide-y divide-border-hairline">
            <div className="flex items-center justify-between py-1 first:pt-0">
              <span className="text-[11.5px] font-medium text-text-secondary">Carga aguda 7D</span>
              <span className="text-[13px] font-bold tabular-nums text-text-primary">
                {acwr.acuteLoad > 0 ? acwr.acuteLoad : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between py-1">
              <span className="text-[11.5px] font-medium text-text-secondary">
                Carga crónica 28D
              </span>
              <span className="text-[13px] font-bold tabular-nums text-text-primary">
                {acwr.chronicLoad > 0 ? acwr.chronicLoad : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between py-1 last:pb-0">
              <span className="text-[11.5px] font-medium text-text-secondary">Banda óptima</span>
              <span className="text-[12.5px] font-bold tabular-nums text-domain-nutrition-ink">
                0,80 – 1,30
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Card 3: Foco de carga · 4 semanas */}
      <section className={`${CARD} space-y-1.5 py-2`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <TrendUpIcon color="#1C1C1E" />
            <h3 className="text-[13.5px] font-semibold text-text-primary">
              Foco de carga · 4 semanas
            </h3>
          </div>
          <span className="text-[11.5px] font-medium text-text-muted">Equilibrado</span>
        </div>

        <div className="flex items-center justify-between text-[10px] font-medium text-text-muted">
          <span>Bajo</span>
          <span className="text-text-secondary">Zona óptima</span>
          <span>Alto</span>
        </div>

        <div className="space-y-1">
          <LoadFocusSlider
            label="Aeróbico bajo"
            valueText="52 % · 45–60 %"
            bandClass="bg-domain-running/18"
            dotColor="#007AFF"
            dotPercent={48}
          />
          <LoadFocusSlider
            label="Aeróbico alto"
            valueText="34 % · 25–40 %"
            bandClass="bg-domain-strength/18"
            dotColor="#E06500"
            dotPercent={54}
          />
          <LoadFocusSlider
            label="Anaeróbico"
            valueText="14 % · 10–20 %"
            bandClass="bg-domain-sleep/18"
            dotColor="#5856D6"
            dotPercent={45}
          />
        </div>
      </section>

      {/* Bottom Summary Banner */}
      <div
        className={`rounded-[14px] border px-3 py-1.5 text-center text-[11px] font-semibold leading-snug ${
          acwr.isAlert
            ? "border-macro-protein/30 bg-macro-protein/10 text-macro-protein"
            : "border-domain-nutrition/30 bg-domain-nutrition/8 text-domain-nutrition-ink"
        }`}
      >
        {health.recoverySummary}
      </div>
    </div>
  );
}
