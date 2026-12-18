import { type ReactNode, useEffect, useState } from "react";
import { PLAN_PREVIEW_NETWORK_ERROR_MESSAGE, userFacingErrorMessage } from "../data";
import { useMockStore } from "../MockStoreContext";
import { formatShortRaceDate } from "../onboarding/dateUtils";
import { RaceDateModal } from "../onboarding/RaceDateModal";
import { ChevronRightIcon } from "../tabs/tabShared";
import {
  ALL_WEEKDAYS,
  type AthleteFocus,
  isDemoScenario,
  MOBILE_AI_NOTICE,
  SESSION_ONLY_NOTICE,
  type TrainingGoal,
  WEEKDAY_NAMES,
  type WeekdayKey,
} from "../types";
import {
  CheckGlyph,
  formatDaysPerWeek,
  IconTile,
  type IconTone,
  InlineNotice,
  OptionSheet,
  SettingsCard,
  SettingsNavBar,
  TONES,
  ToggleSwitch,
  ValueRow,
} from "./profileShared";
import { ArrowsVerticalIcon, RefreshIcon, SunIcon, TimerIcon } from "./settingsIcons";

const FOCUS_OPTIONS: ReadonlyArray<{ focus: AthleteFocus; label: string }> = [
  { focus: "health", label: "Salud general" },
  { focus: "muscle", label: "Ganar músculo" },
  { focus: "run", label: "Correr" },
  { focus: "hybrid", label: "Atleta híbrido" },
];

const GOAL_OPTIONS: ReadonlyArray<{ value: TrainingGoal; label: string }> = [
  { value: "5k", label: "5K" },
  { value: "10k", label: "10K" },
  { value: "half", label: "Media maratón" },
  { value: "marathon", label: "Maratón" },
  { value: "hyrox", label: "Hyrox" },
  { value: "fitness", label: "Salud y fitness" },
];

// Read-only zones derived from an estimated max HR of 190 bpm (mock data).
const HR_ZONES: ReadonlyArray<{ zone: string; name: string; range: string; color: string }> = [
  { zone: "Z1", name: "Recuperación", range: "< 114 lpm", color: "#8E8E93" },
  { zone: "Z2", name: "Aeróbico", range: "114 – 133 lpm", color: "#007AFF" },
  { zone: "Z3", name: "Tempo", range: "134 – 152 lpm", color: "#24A148" },
  { zone: "Z4", name: "Umbral", range: "153 – 171 lpm", color: "#E06500" },
  { zone: "Z5", name: "Máximo", range: "> 171 lpm", color: "#E0244D" },
];

const REST_OPTIONS = ["60", "90", "120", "180"] as const;

type Sheet = "goal" | "longRun" | "rest" | null;

function nextWeekdays(current: WeekdayKey[], day: WeekdayKey): WeekdayKey[] {
  if (current.includes(day)) {
    return current.filter((item) => item !== day);
  }
  return ALL_WEEKDAYS.filter((item) => item === day || current.includes(item));
}

function goalLabel(goal: TrainingGoal): string {
  return GOAL_OPTIONS.find((option) => option.value === goal)?.label ?? goal;
}

function MinusGlyph() {
  return <span className="h-0.5 w-3 rounded-full bg-current" />;
}

function PrefRow({
  icon,
  tone,
  label,
  children,
}: {
  icon: ReactNode;
  tone: IconTone;
  label: string;
  children: ReactNode;
}) {
  return (
    <li className="group flex items-center gap-3">
      <IconTile tone={tone}>{icon}</IconTile>
      <div className="flex min-h-[50px] flex-1 items-center justify-between gap-3 border-b border-border-hairline group-last:border-b-0">
        <span className="text-[14.5px] font-medium text-text-primary">{label}</span>
        {children}
      </div>
    </li>
  );
}

export interface TrainingConfigOverlayProps {
  readOnly?: boolean;
}

export function TrainingConfigOverlay({ readOnly }: TrainingConfigOverlayProps = {}) {
  const { state, todayIso, setOverlay, updateTrainingConfig } = useMockStore();
  const { profile, activeScenarioId } = state;
  const isReadOnly = readOnly ?? isDemoScenario(activeScenarioId);

  const [draftFocus, setDraftFocus] = useState<AthleteFocus>(profile.focus);
  const [draftGoal, setDraftGoal] = useState<TrainingGoal>(profile.goal);
  const [draftRaceDate, setDraftRaceDate] = useState<string | null>(profile.raceDate);
  const [draftAvailableDays, setDraftAvailableDays] = useState<WeekdayKey[]>(profile.availableDays);
  const [draftLongRunDay, setDraftLongRunDay] = useState<WeekdayKey>(profile.longRunDay);
  const [draftHasGymAccess, setDraftHasGymAccess] = useState<boolean>(profile.hasGymAccess);

  const [isRaceModalOpen, setIsRaceModalOpen] = useState(false);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [restSeconds, setRestSeconds] = useState<string>("90");
  const [keepScreenOn, setKeepScreenOn] = useState(true);
  const [autoScroll, setAutoScroll] = useState(true);
  const [zonesRecalculated, setZonesRecalculated] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    setDraftFocus(profile.focus);
    setDraftGoal(profile.goal);
    setDraftRaceDate(profile.raceDate);
    setDraftAvailableDays(profile.availableDays);
    setDraftLongRunDay(profile.longRunDay);
    setDraftHasGymAccess(profile.hasGymAccess);
  }, [
    profile.focus,
    profile.goal,
    profile.raceDate,
    profile.availableDays,
    profile.longRunDay,
    profile.hasGymAccess,
  ]);

  const isGeneralFocus = draftFocus === "health" || draftFocus === "muscle";
  const displayedRaceDateLabel =
    isGeneralFocus || draftGoal === "fitness"
      ? "Sin fecha fija"
      : (formatShortRaceDate(draftRaceDate) ?? "Sin fecha fija");

  const handleSelectFocus = (focus: AthleteFocus) => {
    if (isReadOnly) return;
    setDraftFocus(focus);
    if (focus === "health" || focus === "muscle") {
      setDraftGoal("fitness");
      setDraftRaceDate(null);
      if (focus === "muscle") {
        setDraftHasGymAccess(true);
      }
    } else if (draftGoal === "fitness") {
      setDraftGoal("10k");
    }
  };

  const toggleDay = (day: WeekdayKey) => {
    if (isReadOnly) return;
    const availableDays = nextWeekdays(draftAvailableDays, day);
    // Guardrail: a plan always keeps at least one training day.
    if (availableDays.length === 0) return;
    const longRunDay = availableDays.includes(draftLongRunDay)
      ? draftLongRunDay
      : (availableDays[availableDays.length - 1] ?? draftLongRunDay);
    setDraftAvailableDays(availableDays);
    setDraftLongRunDay(longRunDay);
  };

  const handleConfirm = async () => {
    if (isReadOnly || isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      await updateTrainingConfig({
        focus: draftFocus,
        goal: draftGoal,
        raceDate: isGeneralFocus || draftGoal === "fitness" ? null : draftRaceDate,
        availableDays: draftAvailableDays,
        longRunDay: draftLongRunDay,
        hasGymAccess: draftHasGymAccess,
      });
      setOverlay("perfil");
    } catch (error) {
      const message = userFacingErrorMessage(error, PLAN_PREVIEW_NETWORK_ERROR_MESSAGE);
      setSubmitError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="space-y-3 pb-2"
      data-testid="training-config"
      data-readonly={isReadOnly ? "true" : "false"}
    >
      <SettingsNavBar
        backLabel="Ajustes"
        backAriaLabel="Volver a Perfil y ajustes"
        title="Entrenamiento"
        onBack={() => setOverlay("perfil")}
        rightAction={
          <button
            type="button"
            disabled={isReadOnly || isSubmitting}
            onClick={() => {
              void handleConfirm();
            }}
            className="hit-area relative text-[16px] font-semibold text-domain-running-ink hover:opacity-80 disabled:cursor-not-allowed disabled:text-text-muted"
          >
            {isSubmitting ? "Guardando..." : "Guardar"}
          </button>
        }
      />

      {submitError && (
        <div
          role="alert"
          className="rounded-[18px] border border-[#F5C2C0] bg-[#FCECEB] px-3.5 py-2.5"
        >
          <p className="text-[12.5px] font-bold text-[#C41C16]">No se pudo actualizar el plan</p>
          <p className="mt-0.5 text-[11.5px] leading-snug text-text-secondary">{submitError}</p>
        </div>
      )}

      {isReadOnly && (
        <div
          role="status"
          data-testid="training-config-readonly-banner"
          className="rounded-[18px] border border-[#C5DFFF] bg-[#EAF3FF] px-3.5 py-2.5"
        >
          <p className="text-[12.5px] font-bold text-domain-running-ink">
            Perfil de demostración en solo lectura
          </p>
          <p className="mt-0.5 text-[11.5px] leading-snug text-[#4A4A50]">
            En la demo los perfiles de ejemplo no modifican el plan. Completa el alta inicial
            (Onboarding) para probar cambios en esta sesión.
          </p>
        </div>
      )}

      <SettingsCard label="Enfoque principal" className="space-y-3">
        <h2 className="text-[15px] font-bold text-text-primary">Enfoque principal</h2>
        <fieldset aria-label="Enfoque principal" className="grid grid-cols-2 gap-2 border-0">
          {FOCUS_OPTIONS.map(({ focus, label }) => {
            const selected = draftFocus === focus;
            return (
              <button
                key={focus}
                type="button"
                disabled={isReadOnly}
                aria-pressed={selected}
                onClick={() => handleSelectFocus(focus)}
                className={`relative rounded-[14px] border py-3.5 text-[13.5px] font-semibold ${
                  selected
                    ? "border-domain-running-ink bg-[#EAF3FF] text-domain-running-ink"
                    : "border-border-hairline bg-[#F5F5F9] text-text-primary"
                } ${isReadOnly ? "cursor-not-allowed" : ""}`}
              >
                {label}
                {selected && (
                  <span className="absolute top-1/2 right-2.5 flex h-4 w-4 -translate-y-1/2 items-center justify-center rounded-full bg-domain-running-ink text-white">
                    <CheckGlyph className="h-2.5 w-2.5" />
                  </span>
                )}
              </button>
            );
          })}
        </fieldset>
      </SettingsCard>

      <SettingsCard label="Objetivo" className="py-3">
        <h2 className="text-[15px] font-bold text-text-primary">Objetivo</h2>
        <div className="divide-y divide-border-hairline">
          <ValueRow
            label="Meta del plan"
            value={goalLabel(draftGoal)}
            disabled={isReadOnly || isGeneralFocus}
            onClick={() => setSheet("goal")}
          />
          <ValueRow
            label="Fecha de carrera"
            value={displayedRaceDateLabel}
            disabled={isReadOnly || isGeneralFocus || draftGoal === "fitness"}
            onClick={() => setIsRaceModalOpen(true)}
          />
        </div>
      </SettingsCard>

      <SettingsCard label="Disponibilidad" className="space-y-3 pb-2">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-bold text-text-primary">Disponibilidad</h2>
          <span className="text-[12px] font-medium text-text-muted tabular-nums">
            {formatDaysPerWeek(draftAvailableDays.length)}
          </span>
        </div>
        <fieldset aria-label="Días de entrenamiento" className="grid grid-cols-7 border-0">
          {ALL_WEEKDAYS.map((day) => {
            const selected = draftAvailableDays.includes(day);
            return (
              <button
                key={day}
                type="button"
                disabled={isReadOnly}
                aria-label={`${WEEKDAY_NAMES[day]} (${day})`}
                aria-pressed={selected}
                onClick={() => toggleDay(day)}
                className={`flex flex-col items-center gap-1 ${
                  isReadOnly ? "cursor-not-allowed" : ""
                }`}
              >
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-full ${
                    selected
                      ? "bg-domain-running-ink text-white"
                      : "bg-border-hairline text-text-muted"
                  } ${isReadOnly ? "opacity-75" : ""}`}
                >
                  {selected ? <CheckGlyph className="h-4 w-4" /> : <MinusGlyph />}
                </span>
                <span
                  className={`text-[11px] font-semibold ${selected ? "text-text-primary" : "text-text-muted"}`}
                >
                  {day}
                </span>
              </button>
            );
          })}
        </fieldset>
        <div className="divide-y divide-border-hairline border-t border-border-hairline">
          <ValueRow
            label="Día de tirada larga"
            value={WEEKDAY_NAMES[draftLongRunDay]}
            disabled={isReadOnly}
            onClick={() => setSheet("longRun")}
          />
          <div className="flex items-center justify-between gap-3 py-2.5">
            <div>
              <p className="text-[14px] font-medium text-text-primary">Acceso a gimnasio</p>
              <p className="text-[11px] text-text-muted">Incluye sesiones de fuerza en el plan</p>
            </div>
            <ToggleSwitch
              label="Acceso a gimnasio"
              checked={draftHasGymAccess}
              disabled={isReadOnly}
              onChange={(hasGymAccess) => setDraftHasGymAccess(hasGymAccess)}
            />
          </div>
        </div>
      </SettingsCard>

      <SettingsCard label="Zonas de frecuencia cardíaca" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="whitespace-nowrap text-[14px] font-bold text-text-primary">
            Zonas de frecuencia cardíaca
          </h2>
          <span className="shrink-0 rounded-full bg-[#FDEBF0] px-2 py-0.5 text-[10.5px] font-semibold text-macro-protein">
            FC máx. 190 lpm
          </span>
        </div>
        <div className="flex gap-1" aria-hidden="true">
          {HR_ZONES.map((zone) => (
            <span
              key={zone.zone}
              className="h-2 flex-1 rounded-full"
              style={{ backgroundColor: zone.color }}
            />
          ))}
        </div>
        <ul className="space-y-2">
          {HR_ZONES.map((zone) => (
            <li key={zone.zone} className="flex items-center gap-2.5 text-[14px]">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: zone.color }} />
              <span className="rounded-[6px] bg-surface-subtle px-1.5 py-0.5 text-[11px] font-bold text-text-secondary">
                {zone.zone}
              </span>
              <span className="flex-1 text-text-primary">{zone.name}</span>
              <span className="w-[118px] rounded-[10px] bg-[#F5F5F9] py-1.5 text-center text-[13px] font-semibold text-text-primary tabular-nums">
                {zone.range}
              </span>
            </li>
          ))}
        </ul>
        <button
          type="button"
          disabled={isReadOnly}
          onClick={() => setZonesRecalculated(true)}
          className="hit-area relative mx-auto flex items-center gap-1.5 text-[13.5px] font-semibold text-domain-running-ink disabled:cursor-not-allowed disabled:text-text-muted"
        >
          <RefreshIcon />
          Recalcular automático
        </button>
        {zonesRecalculated && (
          <p role="status" className="text-center text-[12px] text-text-muted">
            Zonas recalculadas con tus últimas sesiones: sin cambios.
          </p>
        )}
      </SettingsCard>

      <SettingsCard label="Modo Gimnasio en Vivo" className="pt-3 pb-0 pr-0">
        <h2 className="pb-1 text-[15px] font-bold text-text-primary">Modo Gimnasio en Vivo</h2>
        <ul className="pr-4">
          <PrefRow icon={<TimerIcon />} tone={TONES.strength} label="Descanso por defecto">
            <button
              type="button"
              disabled={isReadOnly}
              aria-label={`Descanso por defecto: ${restSeconds} s`}
              onClick={() => setSheet("rest")}
              className="hit-area relative flex items-center gap-1 text-[14px] font-semibold text-domain-running-ink disabled:cursor-not-allowed disabled:text-text-muted"
            >
              {restSeconds} s
              {!isReadOnly && <ChevronRightIcon className="h-3.5 w-3.5 text-text-tertiary" />}
            </button>
          </PrefRow>
          <PrefRow icon={<SunIcon />} tone={TONES.blue} label="Mantener pantalla activa">
            <ToggleSwitch
              label="Mantener pantalla activa"
              checked={keepScreenOn}
              disabled={isReadOnly}
              onChange={setKeepScreenOn}
            />
          </PrefRow>
          <PrefRow
            icon={<ArrowsVerticalIcon />}
            tone={TONES.nutrition}
            label="Auto-scroll en superseries"
          >
            <ToggleSwitch
              label="Auto-scroll en superseries"
              checked={autoScroll}
              disabled={isReadOnly}
              onChange={setAutoScroll}
            />
          </PrefRow>
        </ul>
      </SettingsCard>

      <InlineNotice>
        {SESSION_ONLY_NOTICE} {MOBILE_AI_NOTICE}
      </InlineNotice>

      {!isReadOnly && sheet === "goal" && (
        <OptionSheet
          title="Meta del plan"
          options={GOAL_OPTIONS}
          value={draftGoal}
          onSelect={(goal) => {
            setDraftGoal(goal);
            if (goal === "fitness") {
              setDraftRaceDate(null);
            }
            setSheet(null);
          }}
          onClose={() => setSheet(null)}
        />
      )}
      {!isReadOnly && sheet === "longRun" && (
        <OptionSheet
          title="Día de tirada larga"
          options={draftAvailableDays.map((day) => ({ value: day, label: WEEKDAY_NAMES[day] }))}
          value={draftLongRunDay}
          onSelect={(longRunDay) => {
            setDraftLongRunDay(longRunDay);
            setSheet(null);
          }}
          onClose={() => setSheet(null)}
        />
      )}
      {!isReadOnly && sheet === "rest" && (
        <OptionSheet
          title="Descanso por defecto"
          options={REST_OPTIONS.map((seconds) => ({ value: seconds, label: `${seconds} s` }))}
          value={restSeconds}
          onSelect={(seconds) => {
            setRestSeconds(seconds);
            setSheet(null);
          }}
          onClose={() => setSheet(null)}
        />
      )}
      {!isReadOnly && isRaceModalOpen && (
        <RaceDateModal
          isOpen
          goal={draftGoal === "fitness" ? "10k" : draftGoal}
          initialRaceDate={draftRaceDate}
          todayIso={todayIso}
          onClose={() => setIsRaceModalOpen(false)}
          onSave={(raceDate) => {
            setDraftRaceDate(raceDate);
            setIsRaceModalOpen(false);
          }}
        />
      )}
    </div>
  );
}
