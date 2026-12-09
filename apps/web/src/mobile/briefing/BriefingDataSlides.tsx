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
  BRIEFING_DATE_LABEL,
  getAcwrModel,
  getHrvChartModel,
  getSleepStages,
  getTodayPlanItem,
  parseSleepMinutes,
} from "./briefingModel";

const CARD =
  "rounded-[22px] border border-[#3C3C43]/[0.09] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.045),0_1px_2px_rgba(28,28,30,0.03)]";

function getScoreTone(score: number) {
  if (score >= 80) {
    return {
      text: "#157A34",
      pillBg: "#E6F7EC",
      pillText: "#157A34",
      delta: "+2 vs ayer",
    };
  }
  if (score >= 65) {
    return {
      text: "#B54708",
      pillBg: "#FFF2E6",
      pillText: "#B54708",
      delta: "−4 vs ayer",
    };
  }
  return {
    text: "#C41C16",
    pillBg: "#FDECEC",
    pillText: "#C41C16",
    delta: "−14 vs ayer",
  };
}

/** DB_01: Tri-Arco Fitness Score ring matching Penpot DB01_TriArco. */
function TriArcoRing({
  total,
  statusLabel,
  color,
}: {
  total: number;
  statusLabel: string;
  color: string;
}) {
  const r = 42;
  const cx = 54;
  const cy = 54;
  const C = 2 * Math.PI * r;
  // 3 balanced arcs with clean gaps matching Penpot (#5856D6 Descanso, #24A148 Nutrición, #E06500 Actividad)
  const seg1 = C * 0.27;
  const seg2 = C * 0.27;
  const seg3 = C * 0.34;
  const gap = C * 0.04;

  return (
    <div className="relative flex h-[104px] w-[104px] shrink-0 items-center justify-center">
      <svg width="104" height="104" viewBox="0 0 108 108" className="-rotate-90" aria-hidden="true">
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="#EFEFF4" strokeWidth="9" />
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="#5856D6"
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
          stroke="#24A148"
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
          stroke="#E06500"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={`${seg3} ${C - seg3}`}
          strokeDashoffset={-(seg1 + seg2 + gap * 2)}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-[28px] font-bold leading-none tabular-nums text-[#1C1C1E]">
          {total > 0 ? total : "—"}
        </span>
        <span
          className="mt-0.5 max-w-[72px] truncate text-[10.5px] font-semibold leading-tight"
          style={{ color }}
        >
          {statusLabel}
        </span>
      </div>
    </div>
  );
}

function ScoreSubBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11.5px]">
        <span className="font-medium text-[#5A5A60]">{label}</span>
        <span className="font-bold tabular-nums text-[#1C1C1E]">{value > 0 ? value : "—"}</span>
      </div>
      <div className="h-[5px] w-full overflow-hidden rounded-full bg-[#EFEFF4]">
        <div
          className="h-full rounded-full"
          style={{ width: `${Math.min(100, Math.max(0, value))}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

export function DayOverviewSlide({ profile }: { profile: ScenarioProfile }) {
  const today = getTodayPlanItem(profile.week1Days);
  const greetingName = profile.isColdStart ? "" : `, ${profile.shortName}`;
  const scoreTone = getScoreTone(profile.fitness.total);
  const streakLabel = profile.isColdStart ? "Semana 1" : "8 semanas";

  return (
    <div className="space-y-3">
      {/* Date & Greeting */}
      <div className="pt-0.5">
        <p className="text-[13px] font-medium text-[#5A5A60]">{BRIEFING_DATE_LABEL}</p>
        <h2 className="mt-0.5 text-[29px] font-bold leading-[1.15] tracking-[-0.02em] text-[#1C1C1E]">
          Buenos días{greetingName}
        </h2>
      </div>

      {/* Weather & Sync context pills */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="flex h-[32px] items-center justify-center rounded-full bg-white px-3 text-[12px] font-medium text-[#1C1C1E] shadow-[0_2px_8px_rgba(28,28,30,0.04)]">
          14° · Despejado · Madrid
        </div>
        <div className="flex h-[32px] items-center justify-center gap-1.5 rounded-full bg-white px-3 text-[12px] font-medium text-[#5A5A60] shadow-[0_2px_8px_rgba(28,28,30,0.04)]">
          <span className="h-[7px] w-[7px] shrink-0 rounded-full bg-[#24A148]" aria-hidden="true" />
          <span>{profile.isColdStart ? "Calibración · Día 1" : "Sincronizado · 07:14"}</span>
        </div>
      </div>

      {/* Fitness Score Tri-Arco Card */}
      <section className={`${CARD} flex items-center gap-3.5 py-3.5`}>
        <TriArcoRing
          total={profile.fitness.total}
          statusLabel={profile.fitness.statusLabel}
          color={scoreTone.text}
        />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-center justify-between gap-1.5">
            <h3 className="text-[14px] font-semibold text-[#1C1C1E]">Fitness Score</h3>
            <span
              className="shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-semibold"
              style={{ backgroundColor: scoreTone.pillBg, color: scoreTone.pillText }}
            >
              {profile.isColdStart ? "Inicial" : scoreTone.delta}
            </span>
          </div>
          <div className="space-y-1.5">
            <ScoreSubBar label="Descanso · 30%" value={profile.fitness.rest} color="#5856D6" />
            <ScoreSubBar
              label="Nutrición · 30%"
              value={profile.fitness.nutrition}
              color="#24A148"
            />
            <ScoreSubBar label="Actividad · 40%" value={profile.fitness.activity} color="#E06500" />
          </div>
        </div>
      </section>

      {/* Constancia semanal Card */}
      <section className={`${CARD} space-y-3 py-3.5`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <CheckCircleIcon color="#24A148" />
            <h3 className="text-[14.5px] font-semibold text-[#1C1C1E]">Constancia semanal</h3>
          </div>
          <span className="rounded-full bg-[#EAF3FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#005EC4]">
            {streakLabel}
          </span>
        </div>

        <ol aria-label="Semana actual" className="grid grid-cols-7 gap-1.5">
          {profile.week1Days.map((day) => {
            const isToday = day.dayKey === "V";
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
                    className="flex h-[32px] w-[32px] items-center justify-center rounded-full bg-[#24A148]"
                    aria-hidden="true"
                  >
                    <svg width="13" height="10" viewBox="0 0 13 10" fill="none" aria-hidden="true">
                      <path
                        d="M1.5 5.2L4.9 8.4L11.5 1.8"
                        stroke="#FFFFFF"
                        strokeWidth="2.1"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                ) : isToday ? (
                  <span
                    className="flex h-[32px] w-[32px] items-center justify-center rounded-full border-2 border-[#007AFF] bg-[#EAF3FF]"
                    aria-hidden="true"
                  >
                    <span className="h-[8px] w-[8px] rounded-full bg-[#007AFF]" />
                  </span>
                ) : isPlanned ? (
                  <span
                    className="flex h-[32px] w-[32px] items-center justify-center rounded-full border border-dashed border-[#C7C7CC] bg-white"
                    aria-hidden="true"
                  />
                ) : isMissed ? (
                  <span
                    className="flex h-[32px] w-[32px] items-center justify-center rounded-full border border-[#F5C2C0] bg-[#FDECEC]"
                    aria-hidden="true"
                  >
                    <span className="h-[2px] w-[8px] rounded-full bg-[#C41C16]" />
                  </span>
                ) : (
                  <span
                    className="flex h-[32px] w-[32px] items-center justify-center rounded-full border border-[#E5E5EA] bg-[#F2F2F7]"
                    aria-hidden="true"
                  >
                    <span className="h-[1.8px] w-[9px] rounded-full bg-[#AEAEB2]" />
                  </span>
                )}
                <span
                  className={`text-[11px] leading-none ${
                    isToday
                      ? "font-bold text-[#005EC4]"
                      : isDone
                        ? "font-semibold text-[#1C1C1E]"
                        : "font-medium text-[#6C6C72]"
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
      <div className="space-y-2">
        <p className="text-[13px] font-semibold text-[#5A5A60]">Agenda de hoy</p>
        <section className={`${CARD} divide-y divide-[#E5E5EA] py-1`}>
          <div className="flex items-center gap-3 py-2.5">
            <span className="w-[44px] shrink-0 text-[13px] font-semibold tabular-nums text-[#5A5A60]">
              10:30
            </span>
            <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-[#1C1C1E]">
              Revisión producto
            </span>
            <span className="shrink-0 text-[12px] font-medium text-[#6C6C72]">45 min</span>
          </div>

          <div className="flex items-center gap-3 py-2.5">
            <span className="w-[44px] shrink-0 text-[13px] font-semibold tabular-nums text-[#5A5A60]">
              14:00
            </span>
            <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-[#1C1C1E]">
              Comida equipo
            </span>
            <span className="shrink-0 text-[12px] font-medium text-[#6C6C72]">1 h</span>
          </div>

          <div className="flex items-center gap-2.5 py-2.5">
            <span
              className="h-[32px] w-[3px] shrink-0 rounded-full bg-[#007AFF]"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13.5px] font-bold text-[#005EC4]">
                {today?.title ?? profile.briefing.proposedTitle}
              </p>
              {today && (
                <p className="truncate text-[11.5px] font-medium text-[#5A5A60]">
                  {today.subtitle}
                </p>
              )}
            </div>
            <span className="shrink-0 rounded-full bg-[#EAF3FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#005EC4]">
              Hoy
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}

/** DB_02: Ticked Sleep Score Ring matching Penpot DB02_BigRing86. */
function SleepScoreRing({ score }: { score: number }) {
  const cx = 44;
  const cy = 44;
  const r = 36;
  const C = 2 * Math.PI * r;
  const pct = Math.min(100, Math.max(0, score));
  const filled = (pct / 100) * C;
  const label = score >= 80 ? "Alto" : score >= 60 ? "Medio" : score > 0 ? "Bajo" : "—";
  const ringColor = score >= 75 ? "#5856D6" : score >= 55 ? "#D97706" : "#E02820";

  const ticks = Array.from({ length: 24 }, (_, idx) => {
    const angle = (idx * 15 * Math.PI) / 180;
    const x1 = cx + Math.cos(angle) * 26.5;
    const y1 = cy + Math.sin(angle) * 26.5;
    const x2 = cx + Math.cos(angle) * 29;
    const y2 = cy + Math.sin(angle) * 29;
    return { idx, x1, y1, x2, y2 };
  });

  return (
    <div className="relative flex h-[86px] w-[86px] shrink-0 items-center justify-center">
      <svg width="86" height="86" viewBox="0 0 88 88" aria-hidden="true">
        {ticks.map((tick) => (
          <line
            key={tick.idx}
            x1={tick.x1}
            y1={tick.y1}
            x2={tick.x2}
            y2={tick.y2}
            stroke="#D1D1D6"
            strokeWidth="0.9"
            strokeLinecap="round"
          />
        ))}
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="#E5E5EA" strokeWidth="7" />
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
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[28px] font-bold leading-none tabular-nums text-[#1C1C1E]">
          {score > 0 ? score : "—"}
        </span>
        <span className="mt-0.5 text-[10.5px] font-semibold text-[#4340B8]">{label}</span>
      </div>
    </div>
  );
}

/** DB_02: Apple-Health style Hypnogram SVG matching Penpot DB02_Hypno. */
function SleepHypnogramSvg({ isShort }: { isShort: boolean }) {
  // Exact Penpot segments: row 0=Despierto(y=6), 1=REM(y=34), 2=Ligero(y=62), 3=Profundo(y=90)
  const blocks = isShort
    ? [
        { x: 58, y: 6, w: 12, color: "#E8563A" },
        { x: 70, y: 62, w: 46, color: "#007AFF" },
        { x: 116, y: 90, w: 28, color: "#4745C2" },
        { x: 144, y: 62, w: 34, color: "#007AFF" },
        { x: 178, y: 6, w: 18, color: "#E8563A" },
        { x: 196, y: 62, w: 42, color: "#007AFF" },
        { x: 238, y: 34, w: 32, color: "#0A8FC7" },
        { x: 270, y: 62, w: 36, color: "#007AFF" },
        { x: 306, y: 6, w: 16, color: "#E8563A" },
      ]
    : [
        { x: 58, y: 6, w: 8, color: "#E8563A" },
        { x: 66, y: 62, w: 30, color: "#007AFF" },
        { x: 96, y: 90, w: 35, color: "#4745C2" },
        { x: 130, y: 62, w: 24, color: "#007AFF" },
        { x: 155, y: 34, w: 27, color: "#0A8FC7" },
        { x: 181, y: 6, w: 8, color: "#E8563A" },
        { x: 189, y: 62, w: 32, color: "#007AFF" },
        { x: 222, y: 90, w: 30, color: "#4745C2" },
        { x: 251, y: 62, w: 21, color: "#007AFF" },
        { x: 272, y: 34, w: 32, color: "#0A8FC7" },
        { x: 305, y: 62, w: 13, color: "#007AFF" },
        { x: 318, y: 6, w: 8, color: "#E8563A" },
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
    <svg viewBox="0 0 326 132" className="h-[132px] w-full" role="img" aria-label="Fases del sueño">
      {/* Vertical guide lines */}
      {[58, 125, 192, 259, 326].map((x) => (
        <line key={x} x1={x} y1={0} x2={x} y2={112} stroke="#F0F0F5" strokeWidth="0.8" />
      ))}
      {/* Horizontal row hairlines */}
      {[28, 56, 84].map((y) => (
        <line key={y} x1={58} y1={y} x2={326} y2={y} stroke="#E5E5EA" strokeWidth="0.6" />
      ))}

      {/* Y-axis labels */}
      {rows.map((row) => (
        <text key={row.label} x={0} y={row.y} fill="#6C6C72" fontSize="10.5" fontWeight="500">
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
          fill="#6C6C72"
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
  const efficiency = health.sleepScore >= 80 ? 95 : health.sleepScore >= 65 ? 88 : 78;
  const windowLabel = isShort ? "01:40 – 06:25" : "23:24 – 07:12";
  const cyclesLabel = isShort ? "2 ciclos" : "4 ciclos";

  return (
    <div className="space-y-3">
      {/* Top Hero Row */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#4340B8]">
            Sueño de anoche
          </h2>
          {totalMins > 0 ? (
            <p className="mt-1 flex items-baseline gap-0.5 tabular-nums leading-none text-[#1C1C1E]">
              <span className="text-[42px] font-bold tracking-tight">{hours}</span>
              <span className="mr-1 text-[20px] font-semibold text-[#5A5A60]">h</span>
              <span className="text-[42px] font-bold tracking-tight">
                {String(mins).padStart(2, "0")}
              </span>
              <span className="text-[20px] font-semibold text-[#5A5A60]">m</span>
            </p>
          ) : (
            <p className="mt-1 text-[32px] font-bold leading-none text-[#1C1C1E]">Sin datos</p>
          )}
          <p className="mt-2 text-[12.5px] font-medium text-[#5A5A60]">
            {totalMins > 0
              ? `${windowLabel} · Eficiencia ${efficiency}%`
              : "Sincroniza tu reloj para medir fases"}
          </p>
          <p className="mt-0.5 text-[11.5px] font-medium text-[#6C6C72]">
            {totalMins > 0
              ? `Registrado: ${health.sleepDurationLabel} · Puntuación de sueño`
              : "Calibración de descanso pendiente"}
          </p>
        </div>

        <SleepScoreRing score={health.sleepScore} />
      </div>

      {/* Card 1: Hypnogram */}
      <section className={`${CARD} space-y-2.5`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <MoonIcon color="#4340B8" />
            <h3 className="text-[15px] font-semibold text-[#4340B8]">Fases de la noche</h3>
          </div>
          <span className="text-[12px] font-medium text-[#6C6C72]">
            {stages.length > 0 ? cyclesLabel : "Sin registros"}
          </span>
        </div>

        {stages.length > 0 ? (
          <SleepHypnogramSvg isShort={isShort} />
        ) : (
          <p className="py-6 text-center text-[12px] text-[#5A5A60]">
            Aún no hay noches suficientes para mostrar las fases del sueño.
          </p>
        )}
      </section>

      {/* Card 2: 2x2 Stage Breakdown Grid */}
      {stages.length > 0 && (
        <section className={`${CARD} p-0`}>
          <div className="grid grid-cols-2 divide-x divide-[#3C3C43]/[0.12]">
            {stages.slice(0, 2).map((stage) => (
              <div key={stage.key} className="space-y-1.5 p-3.5">
                <div className="flex items-center justify-between text-[12px] font-semibold">
                  <span className="text-[#5A5A60]">{stage.label}</span>
                  <span className="tabular-nums text-[#6C6C72]">{stage.percent}%</span>
                </div>
                <p className="text-[18px] font-bold leading-tight tabular-nums text-[#1C1C1E]">
                  {stage.durationLabel}
                </p>
                <div className="h-[3px] w-full overflow-hidden rounded-full bg-[#E5E5EA]">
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
          <div className="h-px bg-[#3C3C43]/[0.12]" />
          <div className="grid grid-cols-2 divide-x divide-[#3C3C43]/[0.12]">
            {stages.slice(2, 4).map((stage) => (
              <div key={stage.key} className="space-y-1.5 p-3.5">
                <div className="flex items-center justify-between text-[12px] font-semibold">
                  <span className="text-[#5A5A60]">{stage.label}</span>
                  <span className="tabular-nums text-[#6C6C72]">{stage.percent}%</span>
                </div>
                <p className="text-[18px] font-bold leading-tight tabular-nums text-[#1C1C1E]">
                  {stage.durationLabel}
                </p>
                <div className="h-[3px] w-full overflow-hidden rounded-full bg-[#E5E5EA]">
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
        className={`rounded-[16px] border px-4 py-3 text-[12.5px] font-semibold ${
          isShort
            ? "border-[#F5C2C0] bg-[#FDECEC] text-[#C41C16]"
            : "border-[#3C3C43]/[0.08] bg-[#EFEFFE] text-[#4340B8]"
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

  return (
    <svg
      viewBox="0 0 326 130"
      className="h-[130px] w-full"
      role="img"
      aria-label="Evolución VHR 7 días"
    >
      {/* Top & bottom gridlines */}
      <line
        x1={plotLeft}
        y1={plotTop}
        x2={plotRight}
        y2={plotTop}
        stroke="#E5E5EA"
        strokeWidth="0.75"
      />
      <line
        x1={plotLeft}
        y1={plotBottom}
        x2={plotRight}
        y2={plotBottom}
        stroke="#E5E5EA"
        strokeWidth="0.75"
      />

      {/* Shaded personal baseline band */}
      <rect
        x={plotLeft}
        y={bandTop}
        width={plotRight}
        height={Math.max(12, bandBottom - bandTop)}
        fill="#007AFF"
        fillOpacity={0.09}
      />
      <line
        x1={plotLeft}
        y1={bandTop}
        x2={plotRight}
        y2={bandTop}
        stroke="#007AFF"
        strokeOpacity={0.5}
        strokeWidth="0.8"
        strokeDasharray="3 3"
      />
      <line
        x1={plotLeft}
        y1={bandBottom}
        x2={plotRight}
        y2={bandBottom}
        stroke="#007AFF"
        strokeOpacity={0.5}
        strokeWidth="0.8"
        strokeDasharray="3 3"
      />
      <text x={4} y={bandTop - 4} fill="#005FD6" fontSize="9.5" fontWeight="600">
        Basal {low}–{high} ms
      </text>

      {/* Right Y-axis ticks */}
      <text x={296} y={plotTop + 3} fill="#8E8E93" fontSize="10" fontWeight="500">
        {maxVal}
      </text>
      <text x={296} y={bandTop + 3} fill="#005FD6" fontSize="10" fontWeight="600">
        {high}
      </text>
      <text x={296} y={bandBottom + 3} fill="#005FD6" fontSize="10" fontWeight="600">
        {low}
      </text>
      <text x={296} y={plotBottom + 3} fill="#8E8E93" fontSize="10" fontWeight="500">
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
              fill={pt.isToday ? "#1C1C1E" : pt.isLow ? "#D7193C" : "#6C6C72"}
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

export function RecoverySlide({ profile }: { profile: ScenarioProfile }) {
  const { health } = profile;
  const hasData = health.hrvMs > 0;
  const hrv = getHrvChartModel(profile);
  const isCritical = profile.briefing.hasSafetyVeto;
  const isModerate = profile.briefing.kind === "moderate_change";

  const pillClasses = isCritical
    ? "bg-[#FDECEC] text-[#C41C16]"
    : isModerate
      ? "bg-[#FFF2E6] text-[#B54708]"
      : "bg-[#E9F8EE] text-[#157A34]";

  const stressLevel =
    health.stressAvg === 0
      ? { label: "—", bg: "#F2F2F7", color: "#6C6C72" }
      : health.stressAvg <= 30
        ? { label: "Bajo", bg: "#E9F8EE", color: "#157A34" }
        : health.stressAvg <= 45
          ? { label: "Medio", bg: "#FFF2E6", color: "#B54708" }
          : { label: "Alto", bg: "#FDECEC", color: "#C41C16" };

  return (
    <div className="space-y-3">
      {/* Hero Row */}
      <div>
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#005EC4]">
          Variabilidad cardíaca (VHR)
        </h2>
        <div className="mt-1 flex items-center justify-between gap-2">
          <p className="flex items-baseline gap-1.5 leading-none tabular-nums">
            <span className="text-[42px] font-bold tracking-tight text-[#1C1C1E]">
              {hasData ? health.hrvMs : "—"}
            </span>
            <span className="text-[18px] font-semibold text-[#5A5A60]">
              {hasData ? "ms" : "Sin datos"}
            </span>
          </p>
          <span className={`rounded-full px-3 py-1 text-[12px] font-semibold ${pillClasses}`}>
            {health.hrvStatusLabel}
          </span>
        </div>
      </div>

      {/* Card 1: Personal Baseline Range Gauge */}
      <section className={`${CARD} space-y-3`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <PulseIcon color="#005EC4" />
            <h3 className="text-[14.5px] font-semibold text-[#005EC4]">Rango basal personal</h3>
          </div>
          <span className="text-[12px] font-medium text-[#6C6C72]">
            {hasData ? `Media 7D: ${hrv.avg7d} ms` : "Sin base"}
          </span>
        </div>

        <div className="space-y-2">
          <div className="relative flex h-[22px] items-center">
            <div className="flex h-[10px] w-full gap-[1.5px] overflow-hidden rounded-full">
              <div className="w-[23%] bg-[#E02820]" />
              <div className="w-[14%] bg-[#D97706]" />
              <div className="w-[39%] bg-[#24A148]" />
              <div className="w-[24%] bg-[#D97706]" />
            </div>
            {hasData && (
              <div
                className="absolute top-1/2 flex h-[22px] w-[8px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white shadow-sm"
                style={{ left: `${hrv.markerPercent}%` }}
                aria-hidden="true"
              >
                <span className="h-[18px] w-[4px] rounded-full bg-[#1C1C1E]" />
              </div>
            )}
          </div>
          <div className="flex items-center justify-between text-[11px] font-semibold">
            <span className="text-[#C41C16]">Bajo</span>
            <span className="text-[#157A34]">
              {hrv.low}–{hrv.high} ms · Equilibrado
            </span>
            <span className="text-[#A15200]">Desequil.</span>
          </div>
        </div>
      </section>

      {/* Card 2: 7-day HRV Evolution */}
      <section className={`${CARD} space-y-2`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <PulseIcon color="#005EC4" />
            <h3 className="text-[14.5px] font-semibold text-[#005EC4]">Evolución 7 días</h3>
          </div>
          <span className="text-[12px] font-medium text-[#6C6C72]">
            Basal {hrv.low}–{hrv.high}
          </span>
        </div>

        {hasData ? (
          <HrvSevenDaySvg low={hrv.low} high={hrv.high} points={hrv.dailyPoints} />
        ) : (
          <p className="py-5 text-center text-[12px] text-[#5A5A60]">
            Se calculará tu banda basal tras 4 noches de registro.
          </p>
        )}
      </section>

      {/* 3 Compact Metric Mini-Cards */}
      <div className="grid grid-cols-3 gap-2.5">
        <section className={`${CARD} p-3`}>
          <div className="flex items-center gap-1">
            <HeartIcon color="#E0244D" />
            <span className="truncate text-[11.5px] font-semibold text-[#BE183D]">FC reposo</span>
          </div>
          <p className="mt-2 flex items-baseline gap-0.5 tabular-nums">
            <span className="text-[21px] font-bold text-[#1C1C1E]">
              {health.restingHrBpm > 0 ? health.restingHrBpm : "—"}
            </span>
            {health.restingHrBpm > 0 && (
              <span className="text-[11px] font-medium text-[#5A5A60]">lpm</span>
            )}
          </p>
          <p className="mt-1.5 text-[10.5px] font-medium text-[#5A5A60]">Basal 47–52</p>
        </section>

        <section className={`${CARD} p-3`}>
          <div className="flex items-center gap-1">
            <PulseIcon color="#007AFF" size={13} />
            <span className="truncate text-[11.5px] font-semibold text-[#005EC4]">Pico VHR</span>
          </div>
          <p className="mt-2 flex items-baseline gap-0.5 tabular-nums">
            <span className="text-[21px] font-bold text-[#1C1C1E]">
              {hrv.peakMs > 0 ? hrv.peakMs : "—"}
            </span>
            {hrv.peakMs > 0 && <span className="text-[11px] font-medium text-[#5A5A60]">ms</span>}
          </p>
          <p className="mt-1.5 text-[10.5px] font-medium text-[#5A5A60]">03:40 h · +6</p>
        </section>

        <section className={`${CARD} p-3`}>
          <div className="flex items-center gap-1">
            <BoltIcon color="#24A148" size={13} />
            <span className="truncate text-[11.5px] font-semibold text-[#157A34]">Estrés</span>
          </div>
          <p className="mt-2 text-[21px] font-bold leading-tight tabular-nums text-[#1C1C1E]">
            {health.stressAvg > 0 ? health.stressAvg : "—"}
          </p>
          <span
            className="mt-1.5 inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold"
            style={{ backgroundColor: stressLevel.bg, color: stressLevel.color }}
          >
            {stressLevel.label}
          </span>
        </section>
      </div>

      {/* Bottom insight line */}
      <p
        className={`pt-0.5 text-center text-[12.5px] font-semibold ${
          isCritical ? "text-[#C41C16]" : isModerate ? "text-[#B54708]" : "text-[#005EC4]"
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

/** DB_04: ACWR Ratio Circular Ring matching Penpot DB04_RatioRing. */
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
  const r = 41;
  const C = 2 * Math.PI * r;
  const pct = ratioValue > 0 ? Math.min(92, Math.max(25, (ratioValue / 1.55) * 100)) : 0;
  const filled = (pct / 100) * C;
  const stroke = isAlert ? "#E02820" : "#24A148";

  return (
    <div className="relative flex h-[92px] w-[92px] shrink-0 items-center justify-center">
      <svg width="92" height="92" viewBox="0 0 104 104" className="-rotate-90" aria-hidden="true">
        <circle cx="52" cy="52" r={r} fill="none" stroke="#EFEFF4" strokeWidth="9" />
        <circle
          cx="52"
          cy="52"
          r={r}
          fill="none"
          stroke={stroke}
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={`${filled} ${C}`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-[20px] font-bold leading-none tabular-nums text-[#1C1C1E]">
          {ratioLabel}
        </span>
        <span
          className="mt-0.5 text-[10.5px] font-semibold"
          style={{ color: isAlert ? "#C41C16" : "#157A34" }}
        >
          {statusLabel}
        </span>
      </div>
    </div>
  );
}

function LoadFocusSlider({
  label,
  valueText,
  bandBg,
  dotColor,
  dotPercent,
}: {
  label: string;
  valueText: string;
  bandBg: string;
  dotColor: string;
  dotPercent: number;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[12.5px]">
        <span className="font-medium text-[#1C1C1E]">{label}</span>
        <span className="font-semibold tabular-nums text-[#1C1C1E]">{valueText}</span>
      </div>
      <div className="relative flex h-[16px] items-center">
        <div className="h-[6px] w-full rounded-full bg-[#EFEFF4]" />
        <div
          className="absolute left-[32%] h-[11px] w-[36%] rounded-full"
          style={{ backgroundColor: bandBg }}
        />
        <span
          className="absolute flex h-[14px] w-[14px] -translate-x-1/2 items-center justify-center rounded-full bg-white shadow-xs"
          style={{ left: `${dotPercent}%` }}
          aria-hidden="true"
        >
          <span className="h-[9px] w-[9px] rounded-full" style={{ backgroundColor: dotColor }} />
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
    ? { text: "Baja · Solo suave Z2", bg: "#FDECEC", color: "#C41C16", level: "Baja" }
    : isMod
      ? { text: "Moderada · Controlar", bg: "#FFF2E6", color: "#B54708", level: "Moderada" }
      : { text: "Alta · Apto intensidad", bg: "#EAF3FF", color: "#005EC4", level: "Alta" };

  const markerLeft = Math.max(6, Math.min(94, score > 0 ? score : 50));

  return (
    <div className="space-y-2.5">
      {/* Hero Row — strictly "Estado general", NEVER "(Readiness)" */}
      <div>
        <h2 className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#005EC4]">
          Estado general
        </h2>
        <div className="mt-0.5 flex items-center justify-between gap-2">
          <p className="flex items-baseline gap-1 leading-none tabular-nums">
            <span className="text-[38px] font-bold tracking-tight text-[#1C1C1E]">
              {score > 0 ? score : "—"}
            </span>
            <span className="text-[17px] font-semibold text-[#5A5A60]">/100</span>
          </p>
          <span
            className="rounded-full px-3 py-1 text-[11.5px] font-semibold"
            style={{ backgroundColor: statusPill.bg, color: statusPill.color }}
          >
            {profile.isColdStart ? "Calibración inicial" : statusPill.text}
          </span>
        </div>
      </div>

      {/* Card 1: 5-Zone Predisposición Bar */}
      <section className={`${CARD} space-y-2 py-2.5`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <BoltIcon color="#007AFF" />
            <h3 className="text-[14px] font-semibold text-[#1C1C1E]">Predisposición</h3>
          </div>
          <span className="text-[13px] font-semibold text-[#5A5A60]">
            {profile.isColdStart ? "Día 1" : statusPill.level}
          </span>
        </div>

        <div className="space-y-1">
          <div className="relative flex h-[18px] items-center">
            <div className="flex h-[9px] w-full gap-[2px] overflow-hidden rounded-full">
              <div className="w-[22%] bg-[#E02820]" />
              <div className="w-[24%] bg-[#D97706]" />
              <div className="w-[24%] bg-[#24A148]" />
              <div className="w-[20%] bg-[#007AFF]" />
              <div className="w-[10%] bg-[#9333EA]" />
            </div>
            <div
              className="absolute top-1/2 flex h-[18px] w-[8px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white shadow-sm"
              style={{ left: `${markerLeft}%` }}
              aria-hidden="true"
            >
              <span className="h-[14px] w-[4px] rounded-full bg-[#1C1C1E]" />
            </div>
          </div>
          <div className="flex items-center justify-between text-[10.5px] font-semibold tabular-nums">
            <span className="text-[#6C6C72]">0</span>
            <span className="text-[#157A34]">50 · Mod.</span>
            <span className="text-[#005EC4]">
              {score > 0 ? `${score} · ${statusPill.level}` : "—"}
            </span>
            <span className="text-[#7E22CE]">100</span>
          </div>
        </div>
      </section>

      {/* Card 2: Estado de entrenamiento (ACWR Ratio Ring + Acute/Chronic) */}
      <section className={`${CARD} space-y-2 py-2.5`}>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[14.5px] font-semibold text-[#1C1C1E]">Estado de entrenamiento</h3>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${
              acwr.isAlert ? "bg-[#FDECEC] text-[#C41C16]" : "bg-[#E6F7EC] text-[#157A34]"
            }`}
          >
            {acwr.badgeLabel}
          </span>
        </div>

        <div className="flex items-center gap-3.5">
          <AcwrRatioRing
            ratioLabel={acwr.ratioLabel}
            ratioValue={acwr.ratioValue}
            statusLabel={acwr.statusLabel}
            isAlert={acwr.isAlert}
          />
          <div className="min-w-0 flex-1 divide-y divide-[#E5E5EA]">
            <div className="flex items-center justify-between py-1.5 first:pt-0">
              <span className="text-[12px] font-medium text-[#5A5A60]">Carga aguda 7D</span>
              <span className="text-[13.5px] font-bold tabular-nums text-[#1C1C1E]">
                {acwr.acuteLoad > 0 ? acwr.acuteLoad : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between py-1.5">
              <span className="text-[12px] font-medium text-[#5A5A60]">Carga crónica 28D</span>
              <span className="text-[13.5px] font-bold tabular-nums text-[#1C1C1E]">
                {acwr.chronicLoad > 0 ? acwr.chronicLoad : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between py-1.5 last:pb-0">
              <span className="text-[12px] font-medium text-[#5A5A60]">Banda óptima</span>
              <span className="text-[13px] font-bold tabular-nums text-[#157A34]">0,80 – 1,30</span>
            </div>
          </div>
        </div>
      </section>

      {/* Card 3: Foco de carga · 4 semanas */}
      <section className={`${CARD} space-y-2 py-2.5`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <TrendUpIcon color="#1C1C1E" />
            <h3 className="text-[14px] font-semibold text-[#1C1C1E]">Foco de carga · 4 semanas</h3>
          </div>
          <span className="text-[12px] font-medium text-[#6C6C72]">Equilibrado</span>
        </div>

        <div className="flex items-center justify-between text-[10px] font-medium text-[#6C6C72]">
          <span>Bajo</span>
          <span className="text-[#5A5A60]">Zona óptima</span>
          <span>Alto</span>
        </div>

        <div className="space-y-1.5">
          <LoadFocusSlider
            label="Aeróbico bajo"
            valueText="52% · 45–60%"
            bandBg="#DCEBFF"
            dotColor="#007AFF"
            dotPercent={48}
          />
          <LoadFocusSlider
            label="Aeróbico alto"
            valueText="34% · 25–40%"
            bandBg="#FFE8D6"
            dotColor="#E06500"
            dotPercent={54}
          />
          <LoadFocusSlider
            label="Anaeróbico"
            valueText="14% · 10–20%"
            bandBg="#F1E4FF"
            dotColor="#9333EA"
            dotPercent={45}
          />
        </div>
      </section>

      {/* Bottom Summary Banner */}
      <div
        className={`rounded-[15px] border px-3 py-2 text-center text-[11.5px] font-semibold leading-snug ${
          acwr.isAlert
            ? "border-[#F5C2C0] bg-[#FDECEC] text-[#C41C16]"
            : "border-[#24A148]/35 bg-[#E6F7EC] text-[#157A34]"
        }`}
      >
        {health.recoverySummary}
      </div>
    </div>
  );
}
