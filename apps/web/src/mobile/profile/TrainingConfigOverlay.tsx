import { useState } from "react";
import { useMockStore } from "../MockStoreContext";
import { RaceDateModal } from "../onboarding/RaceDateModal";
import { ChevronRightIcon } from "../tabs/tabShared";
import {
  ALL_WEEKDAYS,
  SESSION_ONLY_NOTICE,
  type TrainingGoal,
  WEEKDAY_NAMES,
  type WeekdayKey,
} from "../types";
import { ConfigCard, formatDaysPerWeek, OverlayTopBar } from "./profileShared";

const GOAL_CHIPS: ReadonlyArray<{ goal: TrainingGoal; label: string }> = [
  { goal: "5k", label: "5K" },
  { goal: "10k", label: "10K" },
  { goal: "half", label: "Media maratón" },
  { goal: "marathon", label: "Maratón" },
  { goal: "hyrox", label: "Hyrox" },
  { goal: "fitness", label: "Salud y fitness" },
];

// Read-only zones derived from an estimated max HR of 188 bpm (mock data).
const HR_ZONES: ReadonlyArray<{ zone: string; name: string; range: string }> = [
  { zone: "Z1", name: "Recuperación", range: "94–113 lpm" },
  { zone: "Z2", name: "Aeróbico", range: "113–132 lpm" },
  { zone: "Z3", name: "Tempo", range: "132–150 lpm" },
  { zone: "Z4", name: "Umbral", range: "150–169 lpm" },
  { zone: "Z5", name: "VO2 máx", range: "169–188 lpm" },
];

const LIVE_GYM_DEFAULTS: ReadonlyArray<{ label: string; value: string }> = [
  { label: "Desplazamiento automático", value: "Activado" },
  { label: "Descanso entre series", value: "1:30 min" },
  { label: "Aviso al terminar el descanso", value: "Vibración" },
];

function chipClass(selected: boolean): string {
  return selected
    ? "bg-domain-running-ink text-white"
    : "bg-surface-subtle text-text-primary hover:bg-border-hairline";
}

function nextWeekdays(current: WeekdayKey[], day: WeekdayKey): WeekdayKey[] {
  if (current.includes(day)) {
    return current.filter((item) => item !== day);
  }
  return ALL_WEEKDAYS.filter((item) => item === day || current.includes(item));
}

export function TrainingConfigOverlay() {
  const { state, setOverlay, updateTrainingConfig } = useMockStore();
  const { profile } = state;
  const [isRaceModalOpen, setIsRaceModalOpen] = useState(false);

  const toggleDay = (day: WeekdayKey) => {
    const availableDays = nextWeekdays(profile.availableDays, day);
    // Guardrail: a plan always keeps at least one training day.
    if (availableDays.length === 0) return;
    const longRunDay = availableDays.includes(profile.longRunDay)
      ? profile.longRunDay
      : (availableDays[availableDays.length - 1] ?? profile.longRunDay);
    updateTrainingConfig({ availableDays, longRunDay });
  };

  return (
    <div className="space-y-4" data-testid="training-config">
      <OverlayTopBar
        backLabel="Perfil y ajustes"
        title="Entrenamiento y zonas FC"
        onBack={() => setOverlay("perfil")}
      />

      <ConfigCard title="Objetivo">
        <fieldset aria-label="Objetivo del plan" className="flex flex-wrap gap-1.5 border-0">
          {GOAL_CHIPS.map(({ goal, label }) => (
            <button
              key={goal}
              type="button"
              aria-pressed={profile.goal === goal}
              onClick={() => updateTrainingConfig({ goal })}
              className={`rounded-full px-3 py-1.5 text-[12px] font-semibold ${chipClass(profile.goal === goal)}`}
            >
              {label}
            </button>
          ))}
        </fieldset>
        <button
          type="button"
          onClick={() => setIsRaceModalOpen(true)}
          className="flex w-full items-center justify-between rounded-[14px] bg-surface-subtle px-3 py-2.5 text-left"
        >
          <span className="text-[12.5px] font-semibold text-text-primary">Fecha objetivo</span>
          <span className="flex items-center gap-1 text-[12px] text-text-secondary">
            {profile.raceDateLabel ?? "Sin fecha fija"}
            <ChevronRightIcon className="h-3.5 w-3.5 text-text-muted" />
          </span>
        </button>
      </ConfigCard>

      <ConfigCard title="Disponibilidad semanal">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <p className="text-[12px] font-semibold text-text-primary">Días de entrenamiento</p>
            <span className="text-[11.5px] font-semibold text-domain-running-ink tabular-nums">
              {formatDaysPerWeek(profile.availableDays.length)}
            </span>
          </div>
          <fieldset
            aria-label="Días de entrenamiento"
            className="grid grid-cols-7 gap-1.5 border-0"
          >
            {ALL_WEEKDAYS.map((day) => {
              const selected = profile.availableDays.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  aria-label={`${WEEKDAY_NAMES[day]} (${day})`}
                  aria-pressed={selected}
                  onClick={() => toggleDay(day)}
                  className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full text-[11.5px] font-semibold ${
                    selected
                      ? "bg-domain-running-ink text-white"
                      : "border border-border-hairline bg-surface-card text-text-secondary"
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </fieldset>
        </div>

        <div className="space-y-1.5">
          <p className="text-[12px] font-semibold text-text-primary">Día de tirada larga</p>
          <fieldset aria-label="Día de tirada larga" className="flex flex-wrap gap-1.5 border-0">
            {profile.availableDays.map((day) => (
              <button
                key={day}
                type="button"
                aria-pressed={profile.longRunDay === day}
                onClick={() => updateTrainingConfig({ longRunDay: day })}
                className={`rounded-full px-3 py-1.5 text-[12px] font-semibold ${chipClass(profile.longRunDay === day)}`}
              >
                {WEEKDAY_NAMES[day]}
              </button>
            ))}
          </fieldset>
        </div>

        <div className="flex items-center justify-between gap-3">
          <p className="text-[12px] font-semibold text-text-primary">Acceso a gimnasio</p>
          <fieldset
            aria-label="Acceso a gimnasio"
            className="flex shrink-0 rounded-full border-0 bg-surface-subtle p-1"
          >
            <button
              type="button"
              aria-pressed={profile.hasGymAccess}
              onClick={() => updateTrainingConfig({ hasGymAccess: true })}
              className={`rounded-full px-3 py-1 text-[12px] font-semibold ${
                profile.hasGymAccess ? "bg-domain-running-ink text-white" : "text-text-secondary"
              }`}
            >
              Sí
            </button>
            <button
              type="button"
              aria-pressed={!profile.hasGymAccess}
              onClick={() => updateTrainingConfig({ hasGymAccess: false })}
              className={`rounded-full px-3 py-1 text-[12px] font-semibold ${
                profile.hasGymAccess ? "text-text-secondary" : "bg-text-primary text-white"
              }`}
            >
              No
            </button>
          </fieldset>
        </div>
      </ConfigCard>

      <ConfigCard title="Zonas de frecuencia cardiaca">
        <ul className="space-y-1.5">
          {HR_ZONES.map((zone) => (
            <li key={zone.zone} className="flex items-center gap-2 text-[12px]">
              <span className="w-7 font-bold text-[#E0244D]">{zone.zone}</span>
              <span className="flex-1 text-text-primary">{zone.name}</span>
              <span className="text-text-secondary tabular-nums">{zone.range}</span>
            </li>
          ))}
        </ul>
        <p className="text-[11px] text-text-muted">
          Estimadas con FC máxima de 188 lpm · Solo lectura
        </p>
      </ConfigCard>

      <ConfigCard title="Gimnasio en vivo">
        <dl className="space-y-1.5 text-[12px]">
          {LIVE_GYM_DEFAULTS.map((item) => (
            <div key={item.label} className="flex items-center justify-between gap-2">
              <dt className="text-text-primary">{item.label}</dt>
              <dd className="text-text-secondary">{item.value}</dd>
            </div>
          ))}
        </dl>
      </ConfigCard>

      <p className="px-3 pb-2 text-[11px] text-text-muted">{SESSION_ONLY_NOTICE}</p>

      {isRaceModalOpen && (
        <RaceDateModal
          isOpen
          goal={profile.goal === "fitness" ? "10k" : profile.goal}
          initialRaceDate={profile.raceDate}
          onClose={() => setIsRaceModalOpen(false)}
          onSave={(raceDate) => {
            updateTrainingConfig({ raceDate });
            setIsRaceModalOpen(false);
          }}
        />
      )}
    </div>
  );
}
