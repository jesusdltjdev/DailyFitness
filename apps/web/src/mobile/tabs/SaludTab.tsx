import { getSleepStages } from "../briefing/briefingModel";
import { useMockStore } from "../MockStoreContext";
import { CANONICAL_MOCK_DATE, MOBILE_AI_NOTICE, type ScenarioId } from "../types";
import { HeartPulseIcon, MoonIcon, ProfileAvatarButton } from "./tabShared";

const WEEKLY_ACWR_SERIES: Record<ScenarioId, readonly number[]> = {
  hybrid_optimal: [0.96, 1.0, 0.98, 1.04, 1.06, 1.12, 1.08],
  fatigue_veto: [1.14, 1.18, 1.29, 1.35, 1.38, 1.28, 1.21],
  moderate_change: [1.02, 1.07, 1.11, 1.16, 1.19, 1.18, 1.13],
  missed_session: [0.95, 1.01, 0.99, 0.91, 0.98, 1.05, 1.02],
  onboarding: [0.9, 0.9, 0.9, 0.9, 0.95, 0.98, 0.96],
};

const SPARKLINE_DAYS = ["L", "M", "X", "J", "V", "S", "D"] as const;

function AcwrSparkline({ scenarioId, isAlert }: { scenarioId: ScenarioId; isAlert: boolean }) {
  const values = WEEKLY_ACWR_SERIES[scenarioId];
  const width = 280;
  const height = 78;
  const padX = 16;
  const padY = 12;
  const minVal = 0.75;
  const maxVal = 1.5;

  const points = values.map((val, index) => {
    const x = padX + (index / (values.length - 1)) * (width - padX * 2);
    const ratio = (val - minVal) / (maxVal - minVal);
    const y = height - padY - ratio * (height - padY * 2);
    return { x, y, val, day: SPARKLINE_DAYS[index] };
  });

  const polyline = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const areaPoints = `${padX},${height - padY} ${polyline} ${width - padX},${height - padY}`;
  const strokeColor = isAlert ? "#E0244D" : "#007AFF";
  const fillColor = isAlert ? "rgba(224, 36, 77, 0.12)" : "rgba(0, 122, 255, 0.12)";

  // Optimal band: 0.80 to 1.30
  const bandTop = height - padY - ((1.3 - minVal) / (maxVal - minVal)) * (height - padY * 2);
  const bandBottom = height - padY - ((0.8 - minVal) / (maxVal - minVal)) * (height - padY * 2);
  const todayPoint = points[4]; // Viernes 4

  return (
    <div className="mt-3">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-[78px] w-full overflow-visible"
        role="img"
        aria-label="Tendencia de carga y ACWR de los últimos 7 días"
      >
        <rect
          x={padX}
          y={bandTop}
          width={width - padX * 2}
          height={bandBottom - bandTop}
          rx="6"
          fill="#E9F8EE"
          opacity="0.7"
        />
        <polygon points={areaPoints} fill={fillColor} />
        <polyline
          fill="none"
          stroke={strokeColor}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={polyline}
        />
        {points.map((point, index) => {
          const isToday = index === 4;
          return (
            <circle
              key={point.day}
              cx={point.x}
              cy={point.y}
              r={isToday ? 4.5 : 2.6}
              fill={isToday ? strokeColor : "#FFFFFF"}
              stroke={strokeColor}
              strokeWidth={isToday ? 2 : 1.6}
            />
          );
        })}
        {todayPoint && (
          <circle
            cx={todayPoint.x}
            cy={todayPoint.y}
            r="8"
            fill="none"
            stroke={strokeColor}
            strokeOpacity="0.28"
            strokeWidth="2"
          />
        )}
      </svg>

      <div className="mt-1 grid grid-cols-7 text-center text-[10px] font-semibold">
        {SPARKLINE_DAYS.map((day) => (
          <span key={day} className={day === "V" ? "text-domain-running-ink" : "text-text-muted"}>
            {day}
          </span>
        ))}
      </div>
    </div>
  );
}

export function SaludTab() {
  const { state, setOverlay } = useMockStore();
  const { activeScenarioId, profile } = state;
  const { health } = profile;

  const sleepStages = getSleepStages(health.sleepScore);
  const isSleepNegative =
    health.sleepDeltaLabel.startsWith("−") || health.sleepDeltaLabel.startsWith("-");
  const isVetoAlert = profile.accentTone === "hr";

  const hrvBadgeClass = isVetoAlert
    ? "bg-[#FDECEC] text-[#C41E16]"
    : profile.accentTone === "strength"
      ? "bg-[#FFF2E6] text-domain-strength-ink"
      : "bg-[#E9F8EE] text-domain-nutrition-ink";

  return (
    <div className="space-y-3">
      {/* Header */}
      <header className="flex items-start justify-between gap-2 pt-1">
        <div>
          <h1 className="text-[26px] font-bold leading-tight tracking-tight text-text-primary">
            Salud
          </h1>
          <p className="text-[11.5px] font-medium text-text-muted">Viernes, 4 dic</p>
        </div>
        <ProfileAvatarButton initials={profile.initials} onClick={() => setOverlay("perfil")} />
      </header>

      {profile.isColdStart && !profile.onboardingCompleted ? (
        <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4 space-y-2">
          <h2 className="text-[15px] font-bold text-text-primary">Salud en calibración inicial</h2>
          <p className="text-[12px] leading-relaxed text-text-secondary">
            Todavía no hay noches registradas. Completa el alta inicial para comenzar la calibración
            de 7 noches de sueño, VFC y frecuencia cardíaca en reposo.
          </p>
          <p className="border-t border-border-hairline pt-2 text-[10px] text-text-muted">
            {MOBILE_AI_NOTICE}
          </p>
        </section>
      ) : (
        <>
          {/* Sueño card (#5856D6 accent) */}
          <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-domain-sleep">
                <MoonIcon className="h-4 w-4" />
                <h2 className="text-[14.5px] font-bold text-text-primary">Sueño</h2>
              </div>
              <span className="tabular-nums rounded-full bg-[#EFEFFC] px-2.5 py-0.5 text-[11px] font-semibold text-domain-sleep">
                {health.sleepScore > 0 ? `Puntuación ${health.sleepScore}/100` : "Calibrando"}
              </span>
            </div>

            <div className="mt-2.5 flex items-baseline justify-between gap-2">
              <p className="tabular-nums text-[26px] font-bold tracking-tight text-text-primary">
                {health.sleepDurationLabel}
              </p>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  isSleepNegative
                    ? "bg-[#FDECEC] text-[#C41E16]"
                    : "bg-[#E9F8EE] text-domain-nutrition-ink"
                }`}
              >
                {health.sleepDeltaLabel}
              </span>
            </div>

            {sleepStages.length > 0 ? (
              <div className="mt-3 space-y-2">
                <div
                  className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full bg-surface-subtle"
                  role="img"
                  aria-label="Fases del sueño"
                >
                  {sleepStages.map((stage) => (
                    <div
                      key={stage.key}
                      style={{ width: `${stage.percent}%`, backgroundColor: stage.color }}
                      className="h-full first:rounded-l-full last:rounded-r-full"
                    />
                  ))}
                </div>
                <div className="grid grid-cols-4 gap-1 text-[10.5px]">
                  {sleepStages.map((stage) => (
                    <div key={stage.key} className="flex flex-col">
                      <span className="inline-flex items-center gap-1 text-text-secondary">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: stage.color }}
                          aria-hidden="true"
                        />
                        <span className="truncate">{stage.label}</span>
                      </span>
                      <span className="tabular-nums pl-3 font-semibold text-text-primary">
                        {stage.percent} %
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="mt-2.5 text-[11.5px] text-text-secondary">
                Las fases de sueño aparecerán tras registrar tus primeras noches.
              </p>
            )}
          </section>

          {/* VFC y recuperación card */}
          <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-domain-hr">
                <HeartPulseIcon className="h-4 w-4" />
                <h2 className="text-[14.5px] font-bold text-text-primary">VFC y recuperación</h2>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${hrvBadgeClass}`}
              >
                {health.hrvStatusLabel}
              </span>
            </div>

            <div className="mt-2.5 flex items-baseline justify-between gap-2">
              <p className="tabular-nums text-[26px] font-bold tracking-tight text-text-primary">
                {health.hrvMs > 0 ? `${health.hrvMs} ms` : "Sin datos"}
              </p>
              <span className="tabular-nums text-[11.5px] font-medium text-text-secondary">
                {health.hrvRangeLabel}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2">
              <div className="rounded-[14px] bg-surface-subtle p-2.5">
                <p className="text-[10.5px] font-semibold text-text-secondary">FC reposo</p>
                <p className="tabular-nums mt-1 text-[15px] font-bold text-text-primary">
                  {health.restingHrBpm > 0 ? `${health.restingHrBpm} lpm` : "—"}
                </p>
              </div>
              <div className="rounded-[14px] bg-surface-subtle p-2.5">
                <p className="text-[10.5px] font-semibold text-text-secondary">Body Battery</p>
                <p className="tabular-nums mt-1 text-[15px] font-bold text-domain-running-ink">
                  {health.bodyBattery > 0 ? `${health.bodyBattery}` : "—"}
                </p>
              </div>
              <div className="rounded-[14px] bg-surface-subtle p-2.5">
                <p className="text-[10.5px] font-semibold text-text-secondary">Estrés medio</p>
                <p className="tabular-nums mt-1 text-[15px] font-bold text-text-primary">
                  {health.stressAvg > 0 ? `${health.stressAvg}` : "—"}
                </p>
              </div>
            </div>
          </section>

          {/* Carga y ACWR card */}
          <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[14.5px] font-bold text-text-primary">Carga y ACWR</h2>
              <span
                className={`tabular-nums rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${hrvBadgeClass}`}
              >
                {health.acwrLabel}
              </span>
            </div>

            <p className="mt-1.5 text-[12px] leading-relaxed text-text-secondary">
              {health.recoverySummary}
            </p>

            <AcwrSparkline scenarioId={activeScenarioId} isAlert={isVetoAlert} />

            <div className="mt-3 flex items-center justify-between border-t border-border-hairline pt-2 text-[10px] text-text-muted">
              <span>Zona óptima 0,80–1,30 · {CANONICAL_MOCK_DATE}</span>
            </div>
            <p className="mt-1 text-[10px] text-text-muted">{MOBILE_AI_NOTICE}</p>
          </section>
        </>
      )}
    </div>
  );
}
