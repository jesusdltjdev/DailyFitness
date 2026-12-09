import type { ReactNode } from "react";
import type { ScenarioProfile } from "../types";
import { BRIEFING_DATE_LABEL, getSleepStages, getTodayPlanItem } from "./briefingModel";

const CARD_CLASS = "rounded-[22px] border border-border-hairline bg-surface-card p-4";

function SlideHeading({
  eyebrow,
  title,
  color,
}: {
  eyebrow: string;
  title: string;
  color: string;
}) {
  return (
    <div className="space-y-0.5">
      <p className="text-[11px] font-bold uppercase tracking-wide" style={{ color }}>
        {eyebrow}
      </p>
      <h2 className="text-[24px] font-bold leading-tight tracking-tight text-text-primary">
        {title}
      </h2>
    </div>
  );
}

function StatRow({ label, value, detail }: { label: string; value: string; detail?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 border-t border-border-hairline py-2.5 first:border-t-0 first:pt-0 last:pb-0">
      <span className="text-[12.5px] font-medium text-text-secondary">{label}</span>
      <span className="flex flex-col items-end">
        <span className="text-[14px] font-bold tabular-nums text-text-primary">{value}</span>
        {detail && <span className="text-[10.5px] text-text-muted">{detail}</span>}
      </span>
    </div>
  );
}

export function DayOverviewSlide({ profile }: { profile: ScenarioProfile }) {
  const today = getTodayPlanItem(profile.week1Days);
  const greetingName = profile.isColdStart ? "" : `, ${profile.shortName}`;

  return (
    <div className="space-y-3">
      <SlideHeading
        eyebrow={BRIEFING_DATE_LABEL}
        title={`Buenos días${greetingName}`}
        color="#0066DB"
      />

      <ol aria-label="Semana actual" className="grid grid-cols-7 gap-1">
        {profile.week1Days.map((day) => {
          const isToday = day.dayKey === "V";
          return (
            <li
              key={day.dayKey}
              aria-current={isToday ? "date" : undefined}
              className={`flex flex-col items-center rounded-[14px] py-1.5 ${
                isToday ? "bg-domain-running-ink text-white" : "bg-surface-card text-text-primary"
              }`}
            >
              <span
                className={`text-[10px] font-semibold ${isToday ? "text-white" : "text-text-muted"}`}
              >
                {day.dayKey}
              </span>
              <span className="text-[13px] font-bold tabular-nums">{day.dayNumber}</span>
            </li>
          );
        })}
      </ol>

      <section className={CARD_CLASS}>
        <p className="text-[12px] font-bold text-domain-running-ink">Hoy en tu calendario</p>
        <h3 className="mt-1 text-[16px] font-bold leading-snug text-text-primary">
          {today?.title ?? profile.briefing.proposedTitle}
        </h3>
        {today && <p className="mt-0.5 text-[11.5px] text-text-secondary">{today.subtitle}</p>}
        <p className="mt-2.5 border-t border-border-hairline pt-2.5 text-[11.5px] text-text-secondary">
          {profile.profileSummary}
        </p>
      </section>

      <p className="text-[11.5px] leading-relaxed text-text-secondary">
        Tu briefing ya está preparado con los datos de esta noche. Desliza para revisar sueño,
        recuperación y la propuesta de hoy.
      </p>
    </div>
  );
}

export function SleepSlide({ profile }: { profile: ScenarioProfile }) {
  const { health } = profile;
  const stages = getSleepStages(health.sleepScore);

  return (
    <div className="space-y-3">
      <SlideHeading eyebrow="Esta noche" title="Sueño" color="#5856D6" />
      <section className={CARD_CLASS}>
        <div className="flex items-end justify-between">
          <div>
            <p className="text-[30px] font-bold leading-none tabular-nums text-text-primary">
              {health.sleepDurationLabel}
            </p>
            <p className="mt-1 text-[12px] font-semibold text-domain-sleep">
              {health.sleepDeltaLabel}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[11px] font-medium text-text-muted">Puntuación</p>
            <p className="text-[22px] font-bold tabular-nums text-text-primary">
              {health.sleepScore > 0 ? health.sleepScore : "—"}
            </p>
          </div>
        </div>

        {stages.length > 0 ? (
          <div className="mt-4 space-y-2">
            <div
              role="img"
              aria-label="Fases del sueño"
              className="flex h-[12px] w-full overflow-hidden rounded-full"
            >
              {stages.map((stage) => (
                <div
                  key={stage.key}
                  style={{ width: `${stage.percent}%`, backgroundColor: stage.color }}
                />
              ))}
            </div>
            <ul className="grid grid-cols-2 gap-x-3 gap-y-1">
              {stages.map((stage) => (
                <li key={stage.key} className="flex items-center gap-1.5 text-[11px]">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: stage.color }}
                    aria-hidden="true"
                  />
                  <span className="text-text-secondary">{stage.label}</span>
                  <span className="ml-auto font-semibold tabular-nums text-text-primary">
                    {stage.percent} %
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="mt-3 text-[11.5px] text-text-secondary">
            Aún no hay noches suficientes para mostrar las fases del sueño.
          </p>
        )}
      </section>
    </div>
  );
}

export function RecoverySlide({ profile }: { profile: ScenarioProfile }) {
  const { health } = profile;
  const hasData = health.hrvMs > 0;

  return (
    <div className="space-y-3">
      <SlideHeading eyebrow="Recuperación nocturna" title="VHR y pulso" color="#E0244D" />
      <section className={CARD_CLASS}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-medium text-text-muted">VHR nocturna</p>
            <p className="text-[30px] font-bold leading-none tabular-nums text-text-primary">
              {hasData ? `${health.hrvMs} ms` : "Sin datos"}
            </p>
            <p className="mt-1 text-[11px] text-text-secondary">{health.hrvRangeLabel}</p>
          </div>
          <span className="rounded-full bg-surface-subtle px-2.5 py-1 text-[10.5px] font-semibold text-text-primary">
            {health.hrvStatusLabel}
          </span>
        </div>
      </section>

      <section className={CARD_CLASS}>
        <StatRow
          label="Pulso en reposo"
          value={health.restingHrBpm > 0 ? `${health.restingHrBpm} lpm` : "Sin datos"}
        />
        <StatRow
          label="Body Battery"
          value={health.bodyBattery > 0 ? `${health.bodyBattery} / 100` : "Sin datos"}
        />
        <StatRow
          label="Estrés medio"
          value={health.stressAvg > 0 ? `${health.stressAvg}` : "Sin datos"}
          detail="Escala 0–100"
        />
      </section>
    </div>
  );
}

function BreakdownBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[12px]">
        <span className="font-medium text-text-secondary">{label}</span>
        <span className="font-semibold tabular-nums text-text-primary">{value}</span>
      </div>
      <div className="h-[6px] w-full overflow-hidden rounded-full bg-surface-subtle">
        <div
          className="h-full rounded-full"
          style={{ width: `${Math.min(100, Math.max(0, value))}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

export function GeneralStatusSlide({ profile }: { profile: ScenarioProfile }) {
  const { fitness, health } = profile;
  const circumference = 2 * Math.PI * 40;
  const filled = (Math.min(100, Math.max(0, fitness.total)) / 100) * circumference;

  return (
    <div className="space-y-3">
      <SlideHeading eyebrow="Resumen de la noche" title="Estado general" color="#157A34" />
      <section className={CARD_CLASS}>
        <div className="flex items-center gap-4">
          <div className="relative flex h-[96px] w-[96px] shrink-0 items-center justify-center">
            <svg
              width="96"
              height="96"
              viewBox="0 0 96 96"
              className="-rotate-90"
              aria-hidden="true"
            >
              <circle cx="48" cy="48" r="40" fill="none" stroke="#E5E5EA" strokeWidth="8" />
              <circle
                cx="48"
                cy="48"
                r="40"
                fill="none"
                stroke="#157A34"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={`${filled} ${circumference}`}
              />
            </svg>
            <span className="absolute text-[26px] font-bold tabular-nums text-text-primary">
              {fitness.total}
            </span>
          </div>
          <div className="flex-1 space-y-2">
            <p className="text-[15px] font-bold text-text-primary">{fitness.statusLabel}</p>
            <BreakdownBar label="Descanso" value={fitness.rest} color="#5856D6" />
            <BreakdownBar label="Actividad" value={fitness.activity} color="#007AFF" />
            <BreakdownBar label="Nutrición" value={fitness.nutrition} color="#157A34" />
          </div>
        </div>
      </section>

      <section className={CARD_CLASS}>
        <p className="text-[12px] font-bold text-text-primary">Preparado esta noche</p>
        <p className="mt-1 text-[11.5px] leading-relaxed text-text-secondary">
          {health.recoverySummary}
        </p>
        <p className="mt-2 text-[11px] text-text-muted">Carga aguda:crónica {health.acwrLabel}</p>
      </section>
    </div>
  );
}
