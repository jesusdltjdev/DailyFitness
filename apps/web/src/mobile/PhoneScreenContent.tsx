import { BriefingFlow } from "./briefing/BriefingFlow";
import { useMockStore } from "./MockStoreContext";
import { OnboardingFlow } from "./onboarding/OnboardingFlow";
import { EntrenoTab } from "./tabs/EntrenoTab";
import { NutricionTab } from "./tabs/NutricionTab";
import { ResumenTab } from "./tabs/ResumenTab";
import { SaludTab } from "./tabs/SaludTab";
import {
  ALL_WEEKDAYS,
  FOCUS_LABELS,
  GOAL_LABELS,
  RUNNER_LEVEL_LABELS,
  type TrainingGoal,
  WEEKDAY_NAMES,
  WEEKLY_VOLUME_LABELS,
  type WeekdayKey,
} from "./types";

const GOAL_OPTIONS: readonly TrainingGoal[] = ["5k", "10k", "half", "marathon", "hyrox", "fitness"];

function PerfilOverlayView() {
  const { state, setOverlay } = useMockStore();
  const { profile, sessionLogs } = state;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setOverlay(null)}
          className="text-[12.5px] font-semibold text-domain-running-ink"
        >
          ‹ Volver
        </button>
        <span className="text-[12px] font-bold text-text-primary">Perfil y ajustes</span>
        <span className="w-12" />
      </div>

      <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4 space-y-2.5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-domain-running-ink text-[13px] font-bold text-white">
            {profile.initials}
          </div>
          <div>
            <h2 className="text-[15px] font-bold text-text-primary">{profile.displayName}</h2>
            <p className="text-[11.5px] text-text-secondary">{FOCUS_LABELS[profile.focus]}</p>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-2 pt-1 text-[11.5px]">
          <div className="rounded-[14px] bg-surface-subtle p-2.5">
            <dt className="text-text-muted">Objetivo</dt>
            <dd className="font-semibold text-text-primary">{profile.goalLabel}</dd>
          </div>
          <div className="rounded-[14px] bg-surface-subtle p-2.5">
            <dt className="text-text-muted">Nivel carrera</dt>
            <dd className="font-semibold text-text-primary">
              {RUNNER_LEVEL_LABELS[profile.runnerLevel]}
            </dd>
          </div>
          <div className="rounded-[14px] bg-surface-subtle p-2.5">
            <dt className="text-text-muted">Volumen reciente</dt>
            <dd className="font-semibold text-text-primary">
              {WEEKLY_VOLUME_LABELS[profile.weeklyVolume]}
            </dd>
          </div>
          <div className="rounded-[14px] bg-surface-subtle p-2.5">
            <dt className="text-text-muted">Tirada larga</dt>
            <dd className="font-semibold text-text-primary">{WEEKDAY_NAMES[profile.longRunDay]}</dd>
          </div>
        </dl>

        <button
          type="button"
          onClick={() => setOverlay("config_entrenamiento")}
          className="w-full rounded-[14px] bg-domain-running-ink py-2.5 text-[12.5px] font-semibold text-white"
        >
          Configuración de entrenamiento
        </button>
      </section>

      <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4">
        <h3 className="text-[12.5px] font-bold text-text-primary">Actividad de esta sesión</h3>
        {sessionLogs.length === 0 ? (
          <p className="mt-1.5 text-[11.5px] text-text-secondary">
            Todavía no hay cambios locales en esta sesión.
          </p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {sessionLogs.map((entry) => (
              <li
                key={entry.id}
                className="rounded-[12px] bg-surface-subtle px-2.5 py-2 text-[11px] text-text-primary"
              >
                {entry.summary}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function ConfigEntrenamientoOverlayView() {
  const { state, setOverlay, updateTrainingConfig } = useMockStore();
  const { profile } = state;

  const toggleDay = (dayKey: WeekdayKey) => {
    const exists = profile.availableDays.includes(dayKey);
    const nextDays = exists
      ? profile.availableDays.filter((d) => d !== dayKey)
      : ALL_WEEKDAYS.filter((d) => d === dayKey || profile.availableDays.includes(d));
    if (nextDays.length === 0) return;
    updateTrainingConfig({ availableDays: nextDays });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setOverlay("perfil")}
          className="text-[12.5px] font-semibold text-domain-running-ink"
        >
          ‹ Perfil
        </button>
        <span className="text-[12px] font-bold text-text-primary">Entrenamiento</span>
        <span className="w-12" />
      </div>

      <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4 space-y-3">
        <div>
          <p className="text-[12px] font-bold text-text-primary">Meta del plan</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {GOAL_OPTIONS.map((goal) => {
              const selected = profile.goal === goal;
              return (
                <button
                  key={goal}
                  type="button"
                  onClick={() => updateTrainingConfig({ goal })}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                    selected
                      ? "bg-domain-running-ink text-white"
                      : "bg-surface-subtle text-text-primary"
                  }`}
                >
                  {GOAL_LABELS[goal]}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="text-[12px] font-bold text-text-primary">Días disponibles</p>
          <div className="mt-2 grid grid-cols-7 gap-1.5">
            {ALL_WEEKDAYS.map((day) => {
              const selected = profile.availableDays.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleDay(day)}
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-bold ${
                    selected
                      ? "bg-domain-running-ink text-white"
                      : "bg-surface-subtle text-text-secondary"
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between rounded-[14px] bg-surface-subtle px-3 py-2.5">
          <span className="text-[12px] font-semibold text-text-primary">Acceso a gimnasio</span>
          <button
            type="button"
            role="switch"
            aria-checked={profile.hasGymAccess}
            onClick={() => updateTrainingConfig({ hasGymAccess: !profile.hasGymAccess })}
            className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
              profile.hasGymAccess
                ? "bg-domain-nutrition text-white"
                : "bg-border-hairline text-text-primary"
            }`}
          >
            {profile.hasGymAccess ? "Activado" : "Desactivado"}
          </button>
        </div>
      </section>
    </div>
  );
}

export function PhoneScreenContent() {
  const { state, completeOnboarding } = useMockStore();
  const { activeTab, activeOverlay, profile } = state;

  if (activeOverlay === "briefing") {
    return <BriefingFlow />;
  }

  if (activeOverlay === "perfil") {
    return <PerfilOverlayView />;
  }

  if (activeOverlay === "config_entrenamiento") {
    return <ConfigEntrenamientoOverlayView />;
  }

  if (activeTab === "resumen" && profile.isColdStart && !profile.onboardingCompleted) {
    return <OnboardingFlow onComplete={completeOnboarding} />;
  }

  if (activeTab === "salud") {
    return <SaludTab />;
  }

  if (activeTab === "entreno") {
    return <EntrenoTab />;
  }

  if (activeTab === "nutricion") {
    return <NutricionTab />;
  }

  return <ResumenTab />;
}
