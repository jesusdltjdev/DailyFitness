import { useState } from "react";
import { useMockStore } from "../MockStoreContext";
import {
  ALL_WEEKDAYS,
  type AthleteFocus,
  MOBILE_AI_NOTICE,
  type OnboardingPayload,
  type RunnerLevel,
  type TrainingGoal,
  WEEKDAY_NAMES,
  type WeekdayKey,
  type WeeklyVolumeRange,
} from "../types";
import { calculateWeeksUntilRace, formatShortRaceDate, planWeeksUntilRace } from "./dateUtils";
import { OnboardingStepper } from "./OnboardingStepper";
import { RaceDateModal } from "./RaceDateModal";
import { assessRaceLeadTime } from "./raceLeadTime";

interface OnboardingFlowProps {
  onComplete: (payload: OnboardingPayload) => void;
  isSubmitting?: boolean;
  errorMessage?: string | null;
  onClearError?: () => void;
}

type OnboardingStep = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

const RUNNING_FOCUS_STEPS: readonly OnboardingStep[] = [1, 2, 3, 4, 5, 6, 7, 8];
const NON_RUNNING_FOCUS_STEPS: readonly OnboardingStep[] = [1, 2, 4, 5, 6, 8];

export function getOnboardingStepsForFocus(focus: AthleteFocus): readonly OnboardingStep[] {
  return focus === "run" || focus === "hybrid" ? RUNNING_FOCUS_STEPS : NON_RUNNING_FOCUS_STEPS;
}

const STEP_TITLES: Record<OnboardingStep, string> = {
  1: "Bienvenida",
  2: "Enfoque",
  3: "Objetivo",
  4: "Disponibilidad",
  5: "Datos básicos",
  6: "Nivel de running",
  7: "Volumen semanal",
  8: "Permisos y conexiones",
};

const FOCUS_OPTIONS: ReadonlyArray<{
  id: AthleteFocus;
  title: string;
  description: string;
  accentBg: string;
  accentColor: string;
}> = [
  {
    id: "health",
    title: "Salud general",
    description: "Constancia, energía diaria y base cardiovascular sostenible.",
    accentBg: "bg-[#E9F8EE]",
    accentColor: "#157A34",
  },
  {
    id: "muscle",
    title: "Ganar músculo",
    description: "Fuerza progresiva con cardio complementario de bajo impacto.",
    accentBg: "bg-[#FFF2E6]",
    accentColor: "#E06500",
  },
  {
    id: "run",
    title: "Running",
    description: "Mejora de ritmos, resistencia y preparación de carreras.",
    accentBg: "bg-[#EAF3FF]",
    accentColor: "#007AFF",
  },
  {
    id: "hybrid",
    title: "Híbrido (Running + Fuerza)",
    description: "Combina objetivos de carrera con fuerza estructurada.",
    accentBg: "bg-[#F0EEFF]",
    accentColor: "#5856D6",
  },
];

const RACE_GOAL_OPTIONS: ReadonlyArray<{
  id: Exclude<TrainingGoal, "fitness">;
  title: string;
  description: string;
}> = [
  { id: "5k", title: "5K", description: "Velocidad y base aeróbica en distancia corta." },
  { id: "10k", title: "10K", description: "Equilibrio entre ritmo umbral y resistencia." },
  {
    id: "half",
    title: "Media maratón (21K)",
    description: "Resistencia sostenida y tiradas progresivas.",
  },
  {
    id: "marathon",
    title: "Maratón (42K)",
    description: "Construcción aeróbica de largo recorrido.",
  },
  {
    id: "hyrox",
    title: "Hyrox",
    description: "Carrera fraccionada y capacidad funcional híbrida.",
  },
];

const RUNNER_LEVEL_OPTIONS: ReadonlyArray<{
  id: RunnerLevel;
  title: string;
  description: string;
}> = [
  {
    id: "beginner",
    title: "Principiante",
    description:
      "Empiezas a correr o retomas tras un parón. Prioridad a la constancia y a progresar con calma.",
  },
  {
    id: "intermediate",
    title: "Intermedio",
    description: "Corres 2 a 4 días por semana y toleras rodajes continuos de 40 a 60 min.",
  },
  {
    id: "experienced",
    title: "Experimentado",
    description: "Entrenas con estructura, series y tiradas largas de forma habitual.",
  },
];

const VOLUME_OPTIONS: ReadonlyArray<{
  id: WeeklyVolumeRange;
  title: string;
  description: string;
  activeBars: 1 | 2 | 3 | 4;
}> = [
  {
    id: "0_10",
    title: "0–10 km/sem",
    description: "Empezando, retomando o menos de 2 salidas",
    activeBars: 1,
  },
  {
    id: "10_25",
    title: "10–25 km/sem",
    description: "Base habitual de 2 a 3 rodajes semanales",
    activeBars: 2,
  },
  {
    id: "25_40",
    title: "25–40 km/sem",
    description: "Volumen estable de 3 a 4 sesiones por semana",
    activeBars: 3,
  },
  {
    id: "40_plus",
    title: "40+ km/sem",
    description: "Volumen alto con rodajes largos frecuentes",
    activeBars: 4,
  },
];

const SEX_OPTIONS = ["Mujer", "Hombre", "No indicar"] as const;
const AGE_BAND_OPTIONS = ["18–29", "30–39", "40–49", "50+"] as const;
const RESTING_HR_OPTIONS = ["< 55 ppm", "55–65 ppm", "66–75 ppm", "No lo sé"] as const;
const NUTRITION_GOAL_OPTIONS = ["Perder grasa", "Mantener", "Ganar músculo"] as const;

function FocusIcon({ focus, color }: { focus: AthleteFocus; color: string }) {
  switch (focus) {
    case "health":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M12 20C12 20 4.5 15.2 4.5 9.8C4.5 7.2 6.5 5.2 9 5.2C10.5 5.2 11.4 6 12 6.9C12.6 6 13.5 5.2 15 5.2C17.5 5.2 19.5 7.2 19.5 9.8C19.5 15.2 12 20 12 20Z"
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "muscle":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M6.5 8.5V15.5M17.5 8.5V15.5M3.5 10.2V13.8M20.5 10.2V13.8M6.5 12H17.5"
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "run":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="14.5" cy="5.5" r="2" stroke={color} strokeWidth="2" />
          <path
            d="M8.5 19.5L11 14L14.5 15.5L13.5 20M6 12L10 9.5L14 11L17.5 9.5"
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "hybrid":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="9.5" cy="12" r="5" stroke={color} strokeWidth="2" />
          <circle cx="14.5" cy="12" r="5" stroke={color} strokeWidth="2" />
        </svg>
      );
  }
}

function VolumeBarsIcon({ activeBars }: { activeBars: 1 | 2 | 3 | 4 }) {
  const heights = [6, 10, 14, 18];
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      {heights.map((height, index) => {
        const isLit = index < activeBars;
        const x = 3 + index * 5;
        const y = 21 - height;
        return (
          <rect
            key={height}
            x={x}
            y={y}
            width="3.2"
            height={height}
            rx="1.4"
            fill={isLit ? "#0066DB" : "#C7DCF8"}
          />
        );
      })}
    </svg>
  );
}

function SelectionIndicator({ selected }: { selected: boolean }) {
  if (selected) {
    return (
      <span
        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-domain-running-ink text-white"
        aria-hidden="true"
      >
        <svg width="11" height="11" viewBox="0 0 14 14" fill="none" aria-hidden="true">
          <path
            d="M3 7.3L5.8 10.1L11.2 4.2"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    );
  }
  return (
    <span
      className="h-5 w-5 shrink-0 rounded-full border-[1.5px] border-[#C7C7CC] bg-transparent"
      aria-hidden="true"
    />
  );
}

function BrandHeroRings() {
  return (
    <div
      className="mx-auto flex h-16 w-16 items-center justify-center rounded-[20px] border border-border-hairline bg-surface-card shadow-[0_6px_18px_rgba(28,28,30,0.06)]"
      aria-hidden="true"
    >
      <svg width="42" height="42" viewBox="0 0 42 42" fill="none" aria-hidden="true">
        <circle
          cx="21"
          cy="21"
          r="15.5"
          stroke="var(--color-domain-running)"
          strokeWidth="4.2"
          strokeDasharray="28 72"
          strokeLinecap="round"
        />
        <circle
          cx="21"
          cy="21"
          r="15.5"
          stroke="var(--color-domain-strength)"
          strokeWidth="4.2"
          strokeDasharray="28 72"
          strokeDashoffset="-32.5"
          strokeLinecap="round"
        />
        <circle
          cx="21"
          cy="21"
          r="15.5"
          stroke="var(--color-domain-nutrition)"
          strokeWidth="4.2"
          strokeDasharray="28 72"
          strokeDashoffset="-65"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

export function OnboardingFlow({
  onComplete,
  isSubmitting = false,
  errorMessage = null,
  onClearError,
}: OnboardingFlowProps) {
  const { todayIso } = useMockStore();
  const [step, setStep] = useState<OnboardingStep>(1);
  const [focus, setFocus] = useState<AthleteFocus>("run");
  const [goal, setGoal] = useState<TrainingGoal>("10k");
  const [raceDate, setRaceDate] = useState<string | null>(null);
  const [isRaceModalOpen, setIsRaceModalOpen] = useState(false);

  const [availableDays, setAvailableDays] = useState<WeekdayKey[]>(["L", "X", "V", "S"]);
  const [longRunDay, setLongRunDay] = useState<WeekdayKey>("S");
  const [hasGymAccess, setHasGymAccess] = useState<boolean>(false);

  // Step 5 closed-option baseline fields (zero free text)
  const [biologicalSex, setBiologicalSex] = useState<(typeof SEX_OPTIONS)[number]>("No indicar");
  const [ageBand, setAgeBand] = useState<(typeof AGE_BAND_OPTIONS)[number]>("30–39");
  const [heightCm, setHeightCm] = useState<number>(176);
  const [weightKg, setWeightKg] = useState<number>(73);
  const [restingHrBand, setRestingHrBand] =
    useState<(typeof RESTING_HR_OPTIONS)[number]>("55–65 ppm");
  const [nutritionGoal, setNutritionGoal] =
    useState<(typeof NUTRITION_GOAL_OPTIONS)[number]>("Mantener");

  const [runnerLevel, setRunnerLevel] = useState<RunnerLevel>("intermediate");
  const [weeklyVolume, setWeeklyVolume] = useState<WeeklyVolumeRange>("10_25");

  // Step 8 connection switches
  const [appleHealthEnabled, setAppleHealthEnabled] = useState<boolean>(true);
  const [garminManualEnabled, setGarminManualEnabled] = useState<boolean>(false);
  const [googleCalendarEnabled, setGoogleCalendarEnabled] = useState<boolean>(false);

  const requiresRunningSteps = focus === "run" || focus === "hybrid";
  const activeSteps = getOnboardingStepsForFocus(focus);
  const currentStepIndex = Math.max(0, activeSteps.indexOf(step));
  const displayStepNumber = currentStepIndex + 1;
  const totalSteps = activeSteps.length;

  const handleSelectFocus = (nextFocus: AthleteFocus) => {
    setFocus(nextFocus);
    if (nextFocus === "muscle" || nextFocus === "hybrid") {
      setHasGymAccess(true);
    }
    if (nextFocus === "health" || nextFocus === "muscle") {
      setGoal("fitness");
      setRaceDate(null);
    } else if (goal === "fitness") {
      setGoal("10k");
    }
  };

  const handleNext = () => {
    if (step === 2) {
      if (requiresRunningSteps) {
        if (goal === "fitness") {
          setGoal("10k");
        }
      } else {
        setGoal("fitness");
        setRaceDate(null);
      }
    }
    const nextStep = activeSteps[currentStepIndex + 1];
    if (nextStep) {
      setStep(nextStep);
    }
  };

  const handleBack = () => {
    if (errorMessage) {
      onClearError?.();
    }
    const prevStep = activeSteps[currentStepIndex - 1];
    if (prevStep) {
      setStep(prevStep);
    }
  };

  const toggleWeekday = (dayKey: WeekdayKey) => {
    const isSelected = availableDays.includes(dayKey);
    const nextDays = isSelected
      ? availableDays.filter((item) => item !== dayKey)
      : ALL_WEEKDAYS.filter((item) => item === dayKey || availableDays.includes(item));

    if (nextDays.length === 0) return;

    setAvailableDays(nextDays);
    if (!nextDays.includes(longRunDay)) {
      const fallback = nextDays.includes("S")
        ? "S"
        : nextDays.includes("D")
          ? "D"
          : (nextDays[nextDays.length - 1] ?? "S");
      setLongRunDay(fallback);
    }
  };

  const handleFinish = () => {
    const finalGoal: TrainingGoal = requiresRunningSteps ? goal : "fitness";
    const finalRaceDate: string | null = requiresRunningSteps ? raceDate : null;
    const finalWeeklyVolume: WeeklyVolumeRange = requiresRunningSteps ? weeklyVolume : "0_10";

    onComplete({
      focus,
      goal: finalGoal,
      raceDate: finalRaceDate,
      availableDays,
      longRunDay,
      hasGymAccess,
      runnerLevel,
      weeklyVolume: finalWeeklyVolume,
      connectedSources: {
        appleHealth: appleHealthEnabled,
        garminManual: garminManualEnabled,
        googleCalendar: googleCalendarEnabled,
      },
    });
  };

  const formattedRaceDate = formatShortRaceDate(raceDate);
  const raceWeeks = raceDate ? calculateWeeksUntilRace(raceDate, todayIso) : null;
  const raceWeeksLabel = raceWeeks === 1 ? "1 semana" : `${raceWeeks} semanas`;
  const raceLeadTime = raceDate
    ? assessRaceLeadTime(goal, planWeeksUntilRace(raceDate, todayIso))
    : null;

  return (
    <div className="flex min-h-full flex-col justify-between gap-4 pb-1">
      <div className="space-y-4">
        <OnboardingStepper
          currentStep={displayStepNumber}
          totalSteps={totalSteps}
          stepTitle={STEP_TITLES[step]}
          canGoBack={currentStepIndex > 0}
          onBack={handleBack}
        />

        {/* Step 1: Bienvenida */}
        {step === 1 && (
          <section className="space-y-4 pt-2">
            <div className="space-y-2.5 text-center">
              <BrandHeroRings />
              <h1 className="text-[22px] font-bold leading-tight tracking-tight text-text-primary">
                Bienvenido a DailyFitness
              </h1>
              <p className="text-[13px] leading-relaxed text-text-secondary">
                Crea tu plan adaptativo de running y fuerza en bloques móviles de 4 semanas.
                Empezamos con tus respuestas y ajustamos cada mañana con tus datos reales.
              </p>
            </div>

            <div className="space-y-2 rounded-[22px] border border-border-hairline bg-surface-card p-3.5">
              <div className="flex items-start gap-3 rounded-[14px] bg-surface-subtle/60 p-2.5">
                <span
                  className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#EAF3FF] text-domain-running-ink"
                  aria-hidden="true"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <rect
                      x="3.5"
                      y="5"
                      width="17"
                      height="15.5"
                      rx="3"
                      stroke="currentColor"
                      strokeWidth="2"
                    />
                    <path
                      d="M8 3V6.5M16 3V6.5M3.5 10H20.5"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
                <div>
                  <p className="text-[12.5px] font-bold text-text-primary">
                    Plan móvil de 4 semanas
                  </p>
                  <p className="text-[11.5px] text-text-secondary">
                    Solo los próximos 7 días detallados; el resto se adapta cada semana.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-[14px] bg-surface-subtle/60 p-2.5">
                <span
                  className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#FFF2E6] text-domain-strength"
                  aria-hidden="true"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M6.5 8.5V15.5M17.5 8.5V15.5M3.5 10.2V13.8M20.5 10.2V13.8M6.5 12H17.5"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
                <div>
                  <p className="text-[12.5px] font-bold text-text-primary">
                    Running y fuerza sin fricción
                  </p>
                  <p className="text-[11.5px] text-text-secondary">
                    Rutinas estables en gimnasio integradas con tu carga aeróbica.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-[14px] bg-surface-subtle/60 p-2.5">
                <span
                  className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#E9F8EE] text-domain-nutrition-ink"
                  aria-hidden="true"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M4 12.5H8L10.5 6.5L13.5 17.5L16 12.5H20"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                <div>
                  <p className="text-[12.5px] font-bold text-text-primary">
                    Ajuste honesto por descanso
                  </p>
                  <p className="text-[11.5px] text-text-secondary">
                    Si tu VHR o sueño caen, protegemos el día sin sobrescribir tu plan.
                  </p>
                </div>
              </div>
            </div>

            <p className="rounded-[16px] border border-border-hairline bg-surface-card px-3.5 py-2.5 text-[11px] leading-relaxed text-text-muted">
              {MOBILE_AI_NOTICE}
            </p>
          </section>
        )}

        {/* Step 2: Enfoque */}
        {step === 2 && (
          <section className="space-y-3">
            <div>
              <h1 className="text-[22px] font-bold leading-tight tracking-tight text-text-primary">
                ¿Cuál es tu enfoque principal?
              </h1>
              <p className="mt-1 text-[13px] text-text-secondary">
                Usaremos tu elección para equilibrar carrera, fuerza y recuperación.
              </p>
            </div>

            <div className="space-y-2.5">
              {FOCUS_OPTIONS.map((option) => {
                const isSelected = focus === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectFocus(option.id)}
                    className={`flex w-full items-center gap-3 rounded-[22px] border p-3.5 text-left transition-all ${
                      isSelected
                        ? "border-domain-running-ink bg-[#EAF3FF]/65 ring-1 ring-domain-running-ink/25"
                        : "border-border-hairline bg-surface-card hover:bg-surface-subtle/40"
                    }`}
                  >
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] ${
                        isSelected ? "bg-surface-card" : option.accentBg
                      }`}
                    >
                      <FocusIcon focus={option.id} color={option.accentColor} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-[14.5px] font-bold ${
                          isSelected ? "text-domain-running-ink" : "text-text-primary"
                        }`}
                      >
                        {option.title}
                      </p>
                      <p className="mt-0.5 text-[12px] leading-snug text-text-secondary">
                        {option.description}
                      </p>
                    </div>
                    <SelectionIndicator selected={isSelected} />
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Step 3: Objetivo (only for run / hybrid) */}
        {step === 3 && (
          <section className="space-y-3">
            <div>
              <h1 className="text-[22px] font-bold leading-tight tracking-tight text-text-primary">
                ¿Qué objetivo quieres preparar?
              </h1>
              <p className="mt-1 text-[13px] text-text-secondary">
                Define la distancia principal y una fecha orientativa si tienes carrera.
              </p>
            </div>

            <div className="space-y-2">
              {RACE_GOAL_OPTIONS.map((option) => {
                const isSelected = goal === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setGoal(option.id)}
                    className={`flex w-full items-center justify-between gap-3 rounded-[20px] border px-4 py-3 text-left transition-all ${
                      isSelected
                        ? "border-domain-running-ink bg-[#EAF3FF]/65 ring-1 ring-domain-running-ink/25"
                        : "border-border-hairline bg-surface-card hover:bg-surface-subtle/40"
                    }`}
                  >
                    <div className="min-w-0">
                      <p
                        className={`text-[14.5px] font-bold ${
                          isSelected ? "text-domain-running-ink" : "text-text-primary"
                        }`}
                      >
                        {option.title}
                      </p>
                      <p className="mt-0.5 text-[11.5px] text-text-secondary">
                        {option.description}
                      </p>
                    </div>
                    <SelectionIndicator selected={isSelected} />
                  </button>
                );
              })}
            </div>

            {/* Fecha objetivo row */}
            <button
              type="button"
              onClick={() => setIsRaceModalOpen(true)}
              className="flex w-full items-center justify-between gap-3 rounded-[22px] border border-border-hairline bg-surface-card px-4 py-3.5 text-left transition-colors hover:bg-surface-subtle/50"
            >
              <div className="flex items-center gap-3">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[#EAF3FF] text-domain-running-ink"
                  aria-hidden="true"
                >
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <rect
                      x="3.5"
                      y="5"
                      width="17"
                      height="15.5"
                      rx="3"
                      stroke="currentColor"
                      strokeWidth="2"
                    />
                    <path
                      d="M8 3V6.5M16 3V6.5M3.5 10H20.5"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
                <div>
                  <p className="text-[13.5px] font-bold text-text-primary">Fecha objetivo</p>
                  <p
                    className={`text-[11.5px] ${
                      raceLeadTime?.isShortLeadTime
                        ? "font-medium text-domain-strength-ink"
                        : "text-text-secondary"
                    }`}
                  >
                    {raceWeeks !== null
                      ? raceLeadTime?.isShortLeadTime && raceLeadTime.minimumWeeks !== null
                        ? `Plazo corto · ${raceWeeksLabel} (mín. ${raceLeadTime.minimumWeeks} sem)`
                        : `${raceWeeksLabel} · bloques de 4 semanas`
                      : "Opcional · bloques continuos de 4 semanas"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[13px] font-semibold text-domain-running-ink">
                  {formattedRaceDate ?? "Sin fecha"}
                </span>
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 16 16"
                  fill="none"
                  aria-hidden="true"
                  className="text-text-muted"
                >
                  <path
                    d="M6 3.5L10.5 8L6 12.5"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            </button>
          </section>
        )}

        {/* Step 4: Disponibilidad */}
        {step === 4 && (
          <section className="space-y-3">
            <div>
              <h1 className="text-[22px] font-bold leading-tight tracking-tight text-text-primary">
                ¿Qué días puedes entrenar?
              </h1>
              <p className="mt-1 text-[13px] text-text-secondary">
                Solo programaremos sesiones en tus días activos. El plan ajusta la duración.
              </p>
            </div>

            {/* Weekday availability circles (Home "Constancia" style) */}
            <div className="rounded-[22px] border border-border-hairline bg-surface-card p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-[13.5px] font-bold text-text-primary">Días disponibles</h2>
                <span className="tabular-nums text-[12px] font-semibold text-domain-running-ink">
                  {availableDays.length} {availableDays.length === 1 ? "día" : "días"}/sem
                </span>
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {ALL_WEEKDAYS.map((day) => {
                  const isSelected = availableDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      aria-pressed={isSelected}
                      aria-label={`${WEEKDAY_NAMES[day]} (${day})`}
                      onClick={() => toggleWeekday(day)}
                      className="hit-area relative flex flex-col items-center gap-1.5 rounded-[12px] py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
                    >
                      <span
                        className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
                          isSelected
                            ? "bg-domain-running text-white shadow-xs"
                            : "bg-surface-subtle text-text-muted"
                        }`}
                      >
                        {isSelected ? (
                          <svg
                            width="15"
                            height="15"
                            viewBox="0 0 14 14"
                            fill="none"
                            aria-hidden="true"
                          >
                            <path
                              d="M3 7.5L5.8 10.2L11.2 4.3"
                              stroke="currentColor"
                              strokeWidth="2.1"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        ) : (
                          <span className="h-[2px] w-2.5 rounded-full bg-text-muted/70" />
                        )}
                      </span>
                      <span
                        className={`text-[11px] font-bold ${
                          isSelected ? "text-domain-running-ink" : "text-text-muted"
                        }`}
                      >
                        {day}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2.5 text-[11px] text-text-muted">
                Mantén al menos 1 día activo. Puedes cambiar tu disponibilidad más adelante.
              </p>
            </div>

            {/* Preferred long-run day */}
            <div className="rounded-[22px] border border-border-hairline bg-surface-card p-4 space-y-2.5">
              <div>
                <h2 className="text-[13.5px] font-bold text-text-primary">
                  Día preferido de tirada larga
                </h2>
                <p className="text-[11.5px] text-text-secondary">
                  Elige cuál de tus días activos prefieres para la sesión más larga.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {availableDays.map((day) => {
                  const isSelected = longRunDay === day;
                  return (
                    <button
                      key={day}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setLongRunDay(day)}
                      className={`hit-area relative rounded-full px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                        isSelected
                          ? "bg-domain-running-ink text-white"
                          : "bg-surface-subtle text-text-primary hover:bg-border-hairline/70"
                      }`}
                    >
                      {WEEKDAY_NAMES[day]}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Gym access toggle */}
            <div className="flex items-center justify-between gap-3 rounded-[22px] border border-border-hairline bg-surface-card p-4">
              <div className="min-w-0">
                <h2 className="text-[13.5px] font-bold text-text-primary">Acceso a gimnasio</h2>
                <p className="text-[11.5px] text-text-secondary">
                  Actívalo para incluir rutinas con pesas o máquinas.
                </p>
              </div>
              <fieldset
                aria-label="Acceso a gimnasio"
                className="flex shrink-0 border-0 rounded-full bg-surface-subtle p-1"
              >
                <button
                  type="button"
                  aria-pressed={hasGymAccess}
                  onClick={() => setHasGymAccess(true)}
                  className={`hit-area relative rounded-full px-3 py-1 text-[12px] font-semibold transition-colors ${
                    hasGymAccess
                      ? "bg-domain-running-ink text-white"
                      : "text-text-secondary hover:text-text-primary"
                  }`}
                >
                  Sí
                </button>
                <button
                  type="button"
                  aria-pressed={!hasGymAccess}
                  onClick={() => setHasGymAccess(false)}
                  className={`hit-area relative rounded-full px-3 py-1 text-[12px] font-semibold transition-colors ${
                    !hasGymAccess
                      ? "bg-text-primary text-white"
                      : "text-text-secondary hover:text-text-primary"
                  }`}
                >
                  No
                </button>
              </fieldset>
            </div>
          </section>
        )}

        {/* Step 5: Datos básicos (closed options only, NO "Ritmo semanal") */}
        {step === 5 && (
          <section className="space-y-3">
            <div>
              <h1 className="text-[22px] font-bold leading-tight tracking-tight text-text-primary">
                Calibra tu punto de partida
              </h1>
              <p className="mt-1 text-[13px] text-text-secondary">
                Usamos estos datos básicos para ajustar calorías y cargas iniciales.
              </p>
            </div>

            <div className="space-y-3 rounded-[22px] border border-border-hairline bg-surface-card p-4">
              <p className="text-[12px] font-bold text-text-secondary">Datos básicos</p>

              {/* Sexo biológico */}
              <div className="space-y-1.5">
                <p className="text-[12.5px] font-semibold text-text-primary">Sexo biológico</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {SEX_OPTIONS.map((option) => (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={biologicalSex === option}
                      onClick={() => setBiologicalSex(option)}
                      className={`hit-area relative rounded-[12px] border py-1.5 text-[11.5px] font-semibold transition-colors ${
                        biologicalSex === option
                          ? "border-domain-running-ink bg-[#EAF3FF] text-domain-running-ink"
                          : "border-transparent bg-surface-subtle text-text-secondary"
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>

              {/* Franja de edad */}
              <div className="space-y-1.5">
                <p className="text-[12.5px] font-semibold text-text-primary">Franja de edad</p>
                <div className="grid grid-cols-4 gap-1.5">
                  {AGE_BAND_OPTIONS.map((band) => (
                    <button
                      key={band}
                      type="button"
                      aria-pressed={ageBand === band}
                      onClick={() => setAgeBand(band)}
                      className={`hit-area tabular-nums relative rounded-[12px] border py-1.5 text-[11.5px] font-semibold transition-colors ${
                        ageBand === band
                          ? "border-domain-running-ink bg-[#EAF3FF] text-domain-running-ink"
                          : "border-transparent bg-surface-subtle text-text-secondary"
                      }`}
                    >
                      {band}
                    </button>
                  ))}
                </div>
              </div>

              {/* Altura stepper */}
              <div className="flex items-center justify-between border-t border-border-hairline pt-2.5">
                <span className="text-[13px] font-medium text-text-primary">Altura</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Reducir altura"
                    onClick={() => setHeightCm((prev) => Math.max(145, prev - 2))}
                    className="hit-area relative flex h-7 w-7 items-center justify-center rounded-full bg-surface-subtle text-[15px] font-bold text-text-primary"
                  >
                    −
                  </button>
                  <span className="tabular-nums min-w-[54px] text-center text-[13.5px] font-bold text-domain-running-ink">
                    {heightCm} cm
                  </span>
                  <button
                    type="button"
                    aria-label="Aumentar altura"
                    onClick={() => setHeightCm((prev) => Math.min(210, prev + 2))}
                    className="hit-area relative flex h-7 w-7 items-center justify-center rounded-full bg-surface-subtle text-[15px] font-bold text-text-primary"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Peso stepper */}
              <div className="flex items-center justify-between border-t border-border-hairline pt-2.5">
                <span className="text-[13px] font-medium text-text-primary">Peso actual</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Reducir peso"
                    onClick={() => setWeightKg((prev) => Math.max(45, prev - 1))}
                    className="hit-area relative flex h-7 w-7 items-center justify-center rounded-full bg-surface-subtle text-[15px] font-bold text-text-primary"
                  >
                    −
                  </button>
                  <span className="tabular-nums min-w-[54px] text-center text-[13.5px] font-bold text-domain-running-ink">
                    {weightKg} kg
                  </span>
                  <button
                    type="button"
                    aria-label="Aumentar peso"
                    onClick={() => setWeightKg((prev) => Math.min(130, prev + 1))}
                    className="hit-area relative flex h-7 w-7 items-center justify-center rounded-full bg-surface-subtle text-[15px] font-bold text-text-primary"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* FC en reposo */}
              <div className="space-y-1.5 border-t border-border-hairline pt-2.5">
                <p className="text-[12.5px] font-semibold text-text-primary">
                  FC en reposo habitual
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {RESTING_HR_OPTIONS.map((option) => (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={restingHrBand === option}
                      onClick={() => setRestingHrBand(option)}
                      className={`hit-area relative rounded-[12px] border py-1.5 text-[11.5px] font-semibold transition-colors ${
                        restingHrBand === option
                          ? "border-domain-running-ink bg-[#EAF3FF] text-domain-running-ink"
                          : "border-transparent bg-surface-subtle text-text-secondary"
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Objetivo nutricional card (matches Penpot reference) */}
            <div className="rounded-[22px] border border-border-hairline bg-surface-card p-4 space-y-2">
              <div>
                <p className="text-[12.5px] font-bold text-text-secondary">Objetivo nutricional</p>
                <p className="text-[11.5px] text-text-muted">
                  Ajusta tu presupuesto diario de calorías
                </p>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {NUTRITION_GOAL_OPTIONS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={nutritionGoal === option}
                    onClick={() => setNutritionGoal(option)}
                    className={`hit-area relative rounded-[14px] border py-2 text-[11.5px] font-semibold transition-colors ${
                      nutritionGoal === option
                        ? "border-domain-running-ink bg-[#EAF3FF] text-domain-running-ink"
                        : "border-transparent bg-surface-subtle text-text-secondary"
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Step 6: Nivel de running */}
        {step === 6 && (
          <section className="space-y-3">
            <div>
              <h1 className="text-[22px] font-bold leading-tight tracking-tight text-text-primary">
                ¿Cuál es tu nivel de running?
              </h1>
              <p className="mt-1 text-[13px] text-text-secondary">
                Ajustamos la progresión y las zonas iniciales sin sobrecargarte.
              </p>
            </div>

            <div className="space-y-2.5">
              {RUNNER_LEVEL_OPTIONS.map((option) => {
                const isSelected = runnerLevel === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setRunnerLevel(option.id)}
                    className={`flex w-full items-center justify-between gap-3 rounded-[22px] border p-4 text-left transition-all ${
                      isSelected
                        ? "border-domain-running-ink bg-[#EAF3FF]/65 ring-1 ring-domain-running-ink/25"
                        : "border-border-hairline bg-surface-card hover:bg-surface-subtle/40"
                    }`}
                  >
                    <div className="min-w-0">
                      <p
                        className={`text-[15px] font-bold ${
                          isSelected ? "text-domain-running-ink" : "text-text-primary"
                        }`}
                      >
                        {option.title}
                      </p>
                      <p className="mt-1 text-[12px] leading-snug text-text-secondary">
                        {option.description}
                      </p>
                    </div>
                    <SelectionIndicator selected={isSelected} />
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Step 7: Volumen semanal */}
        {step === 7 && (
          <section className="space-y-3">
            <div>
              <h1 className="text-[22px] font-bold leading-tight tracking-tight text-text-primary">
                ¿Cuánto corres ahora por semana?
              </h1>
              <p className="mt-1 text-[13px] text-text-secondary">
                Nos ayuda a fijar tu carga inicial sin pasarnos.
              </p>
            </div>

            <div className="space-y-2.5">
              {VOLUME_OPTIONS.map((option) => {
                const isSelected = weeklyVolume === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setWeeklyVolume(option.id)}
                    className={`flex w-full items-center gap-3 rounded-[22px] border p-3.5 text-left transition-all ${
                      isSelected
                        ? "border-domain-running-ink bg-[#EAF3FF]/65 ring-1 ring-domain-running-ink/25"
                        : "border-border-hairline bg-surface-card hover:bg-surface-subtle/40"
                    }`}
                  >
                    <span
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] ${
                        isSelected ? "bg-surface-card" : "bg-[#EAF3FF]"
                      }`}
                    >
                      <VolumeBarsIcon activeBars={option.activeBars} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-[14.5px] font-bold ${
                          isSelected ? "text-domain-running-ink" : "text-text-primary"
                        }`}
                      >
                        {option.title}
                      </p>
                      <p className="mt-0.5 text-[12px] leading-snug text-text-secondary">
                        {option.description}
                      </p>
                    </div>
                    <SelectionIndicator selected={isSelected} />
                  </button>
                );
              })}
            </div>

            <p className="text-[11.5px] leading-relaxed text-text-secondary">
              Es solo un punto de partida: al llegar tus entrenamientos, el plan se ajusta
              automáticamente.
            </p>
          </section>
        )}

        {/* Step 8: Permisos y conexiones (no top shield icon) */}
        {step === 8 && (
          <section className="space-y-3">
            <div>
              <h1 className="text-[22px] font-bold leading-tight tracking-tight text-text-primary">
                Permisos y conexiones
              </h1>
              <p className="mt-1 text-[13px] text-text-secondary">
                Conecta tus fuentes para calibrar sueño, VHR y sesiones cada mañana.
              </p>
            </div>

            <div className="divide-y divide-border-hairline rounded-[22px] border border-border-hairline bg-surface-card px-4">
              {/* Apple Salud */}
              <div className="flex items-center justify-between gap-3 py-3.5">
                <div className="flex items-center gap-3">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[#FDECEC] text-domain-hr"
                    aria-hidden="true"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path
                        d="M12 20C12 20 4.5 15.2 4.5 9.8C4.5 7.2 6.5 5.2 9 5.2C10.5 5.2 11.4 6 12 6.9C12.6 6 13.5 5.2 15 5.2C17.5 5.2 19.5 7.2 19.5 9.8C19.5 15.2 12 20 12 20Z"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                  <div>
                    <p className="text-[13.5px] font-bold text-text-primary">Apple Salud</p>
                    <p className="text-[11.5px] text-text-secondary">
                      Sueño, VHR y pulso en reposo
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={appleHealthEnabled}
                  aria-label="Apple Salud"
                  onClick={() => setAppleHealthEnabled((prev) => !prev)}
                  className={`hit-area relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                    appleHealthEnabled ? "bg-domain-nutrition" : "bg-[#D1D1D6]"
                  }`}
                >
                  <span
                    className={`block h-5.5 w-5.5 rounded-full bg-white shadow-xs transition-transform ${
                      appleHealthEnabled ? "translate-x-[22px]" : "translate-x-[3px]"
                    }`}
                  />
                </button>
              </div>

              {/* Garmin (sincronización manual) */}
              <div className="flex items-center justify-between gap-3 py-3.5">
                <div className="flex items-center gap-3">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[#EAF3FF] text-domain-running-ink"
                    aria-hidden="true"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <circle cx="12" cy="12" r="6.5" stroke="currentColor" strokeWidth="2" />
                      <path
                        d="M9.5 3.5H14.5M9.5 20.5H14.5M12 9V12L14 13.5"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                  <div>
                    <p className="text-[13.5px] font-bold text-text-primary">
                      Garmin (sincronización manual)
                    </p>
                    <p className="text-[11.5px] text-text-secondary">
                      Carreras GPS y métricas nocturnas
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={garminManualEnabled}
                  aria-label="Garmin (sincronización manual)"
                  onClick={() => setGarminManualEnabled((prev) => !prev)}
                  className={`hit-area relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                    garminManualEnabled ? "bg-domain-nutrition" : "bg-[#D1D1D6]"
                  }`}
                >
                  <span
                    className={`block h-5.5 w-5.5 rounded-full bg-white shadow-xs transition-transform ${
                      garminManualEnabled ? "translate-x-[22px]" : "translate-x-[3px]"
                    }`}
                  />
                </button>
              </div>

              {/* Google Calendar */}
              <div className="flex items-center justify-between gap-3 py-3.5">
                <div className="flex items-center gap-3">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[#E9F8EE] text-domain-nutrition-ink"
                    aria-hidden="true"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <rect
                        x="3.5"
                        y="5"
                        width="17"
                        height="15.5"
                        rx="3"
                        stroke="currentColor"
                        strokeWidth="2"
                      />
                      <path
                        d="M8 3V6.5M16 3V6.5M3.5 10H20.5"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </svg>
                  </span>
                  <div>
                    <p className="text-[13.5px] font-bold text-text-primary">Google Calendar</p>
                    <p className="text-[11.5px] text-text-secondary">
                      Respeta tus huecos libres de la semana
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={googleCalendarEnabled}
                  aria-label="Google Calendar"
                  onClick={() => setGoogleCalendarEnabled((prev) => !prev)}
                  className={`hit-area relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                    googleCalendarEnabled ? "bg-domain-nutrition" : "bg-[#D1D1D6]"
                  }`}
                >
                  <span
                    className={`block h-5.5 w-5.5 rounded-full bg-white shadow-xs transition-transform ${
                      googleCalendarEnabled ? "translate-x-[22px]" : "translate-x-[3px]"
                    }`}
                  />
                </button>
              </div>
            </div>

            <div className="rounded-[18px] border border-border-hairline bg-surface-card p-3.5 space-y-1.5">
              <p className="text-[12px] font-bold text-text-primary">Privacidad y control local</p>
              <p className="text-[11.5px] leading-relaxed text-text-secondary">
                Solo leemos métricas estructuradas para ajustar tu carga diaria. Puedes revocar
                cualquier conexión en todo momento desde Perfil y ajustes.
              </p>
              <p className="pt-1 text-[10.5px] text-text-muted">{MOBILE_AI_NOTICE}</p>
            </div>
          </section>
        )}
      </div>

      {/* Bottom primary CTA */}
      <div className="space-y-2 pt-1">
        {step === 1 && (
          <button
            type="button"
            onClick={() => setStep(2)}
            className="w-full rounded-full bg-domain-running-ink py-3 text-[14px] font-semibold text-white transition-opacity hover:opacity-90"
          >
            Empezar configuración
          </button>
        )}

        {step === 2 && (
          <button
            type="button"
            onClick={handleNext}
            className="w-full rounded-full bg-domain-running-ink py-3 text-[14px] font-semibold text-white transition-opacity hover:opacity-90"
          >
            Continuar
          </button>
        )}

        {(step === 3 || step === 4 || step === 5 || step === 6 || step === 7) && (
          <>
            <button
              type="button"
              onClick={handleNext}
              className="w-full rounded-full bg-domain-running-ink py-3 text-[14px] font-semibold text-white transition-opacity hover:opacity-90"
            >
              Continuar
            </button>
            {step === 5 && (
              <button
                type="button"
                onClick={handleNext}
                className="min-h-11 w-full py-1.5 text-[13px] font-semibold text-text-secondary hover:text-text-primary"
              >
                Omitir por ahora
              </button>
            )}
          </>
        )}

        {step === 8 && (
          <div className="space-y-2.5">
            {errorMessage && (
              <div
                role="alert"
                className="space-y-2 rounded-[18px] border border-[#F3B6BE] bg-[#FDECEC] p-3.5 text-left"
              >
                <p className="text-[13px] font-bold text-macro-protein">
                  No se pudo crear tu plan inicial
                </p>
                <p className="text-[12px] leading-snug text-text-primary">{errorMessage}</p>
                <p className="text-[11px] leading-snug text-text-secondary">
                  No se ha mostrado ningún plan provisional sin respuesta del servidor.
                </p>
                <button
                  type="button"
                  disabled={isSubmitting}
                  aria-busy={isSubmitting || undefined}
                  onClick={handleFinish}
                  className="min-h-[44px] w-full rounded-full bg-macro-protein py-2.5 text-[13px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  {isSubmitting ? "Reintentando…" : "Reintentar"}
                </button>
              </div>
            )}

            {!errorMessage && (
              <button
                type="button"
                disabled={isSubmitting}
                aria-busy={isSubmitting || undefined}
                onClick={handleFinish}
                className="w-full rounded-full bg-domain-running-ink py-3 text-[14px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {isSubmitting ? "Creando plan inicial…" : "Crear plan inicial"}
              </button>
            )}
          </div>
        )}
      </div>

      {isRaceModalOpen && (
        <RaceDateModal
          isOpen={isRaceModalOpen}
          goal={goal === "fitness" ? "10k" : goal}
          initialRaceDate={raceDate}
          todayIso={todayIso}
          onClose={() => setIsRaceModalOpen(false)}
          onSave={(savedDate) => {
            setRaceDate(savedDate);
            setIsRaceModalOpen(false);
          }}
        />
      )}
    </div>
  );
}
