import { useState } from "react";
import { MuscleMapSvg } from "../briefing/briefingIcons";
import { MUSCLE_GROUP_LABELS } from "../briefing/briefingModel";
import { useMockStore } from "../MockStoreContext";
import type { GymExercise, GymRoutine } from "../types";
import {
  DEFAULT_RUNNING_WORKOUT,
  DEFAULT_TEMPLATE_ROUTINE,
  EQUIPMENT_LABELS,
  EXERCISE_PRESET_CUES,
  RUNNING_CATALOG_ITEMS,
  RUNNING_FILTER_PILLS,
  type RunningFilterId,
  TEMPLATE_GYM_ROUTINES,
} from "./entrenoData";
import { ChevronRightIcon, DetailBackBar } from "./tabShared";

type CatalogMainTab = "running" | "gimnasio";
type ExerciseDetailTab = "resumen" | "historial" | "guia";
type OneRmRange = "30D" | "90D" | "Todo";

function ExerciseDetailSubView({
  exercise,
  onBack,
}: {
  exercise: GymExercise;
  onBack: () => void;
}) {
  const [subTab, setSubTab] = useState<ExerciseDetailTab>("resumen");
  const [range, setRange] = useState<OneRmRange>("90D");
  const [cueIndex, setCueIndex] = useState(0);

  const rangeStats =
    range === "30D"
      ? { value: "104,5", delta: "+1,8 %", points: "12,56 76,48 140,42 204,35 268,26" }
      : range === "90D"
        ? { value: "104,5", delta: "+3,1 %", points: "12,68 76,58 140,51 204,40 268,24" }
        : { value: "104,5", delta: "+9,4 %", points: "12,78 76,66 140,52 204,38 268,22" };

  return (
    <div data-testid="exercise-detail-view" className="space-y-3 pb-3">
      <DetailBackBar backLabel="Volver" title="Ejercicio" onBack={onBack} />

      <div className="px-0.5">
        <h2 className="text-[22px] font-extrabold leading-tight tracking-tight text-text-primary">
          {exercise.name}
        </h2>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <span className="rounded-full bg-[#FFF2E6] px-3 py-1 text-[11.5px] font-bold text-[#B54708]">
            {MUSCLE_GROUP_LABELS[exercise.muscleGroup]}
          </span>
          <span className="rounded-full bg-[#E5E5EA] px-3 py-1 text-[11.5px] font-semibold text-[#5A5A60]">
            {EQUIPMENT_LABELS[exercise.equipment]}
          </span>
        </div>
      </div>

      {/* Segmented: Resumen | Historial | Guía */}
      <div
        role="tablist"
        aria-label="Detalle del ejercicio"
        className="grid grid-cols-3 rounded-full bg-[#E5E5EA]/90 p-[3px]"
      >
        {(
          [
            { id: "resumen", label: "Resumen" },
            { id: "historial", label: "Historial" },
            { id: "guia", label: "Guía" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={subTab === tab.id}
            onClick={() => setSubTab(tab.id)}
            className={`rounded-full py-1.5 text-[12.5px] font-semibold transition-all ${
              subTab === tab.id
                ? "bg-white text-text-primary shadow-xs"
                : "text-[#5A5A60] hover:text-text-primary"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {subTab === "resumen" && (
        <>
          {/* Fuerza estimada (1RM) */}
          <section className="rounded-[24px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[14px] font-bold text-text-primary">Fuerza estimada (1RM)</h3>
              <div className="inline-flex rounded-full bg-[#F2F2F7] p-0.5 text-[10.5px] font-semibold">
                {(["30D", "90D", "Todo"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={range === r}
                    onClick={() => setRange(r)}
                    className={`rounded-full px-2 py-0.5 ${
                      range === r ? "bg-white text-text-primary shadow-2xs" : "text-[#6C6C72]"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-2 flex items-baseline gap-2">
              <span className="tabular-nums text-[28px] font-extrabold leading-none text-text-primary">
                {rangeStats.value}
              </span>
              <span className="text-[13px] font-semibold text-[#6C6C72]">kg</span>
              <span className="tabular-nums rounded-full bg-[#E8F8EE] px-2 py-0.5 text-[11px] font-bold text-[#157A34]">
                {rangeStats.delta}
              </span>
            </div>

            <svg
              viewBox="0 0 294 96"
              className="mt-2.5 h-[94px] w-full"
              role="img"
              aria-label={`Progresión de 1RM para ${exercise.name}`}
            >
              <defs>
                <linearGradient id="oneRmGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#E06500" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#E06500" stopOpacity="0.01" />
                </linearGradient>
              </defs>
              <line x1="12" y1="18" x2="274" y2="18" stroke="#F0F0F5" strokeWidth="1" />
              <line x1="12" y1="46" x2="274" y2="46" stroke="#F0F0F5" strokeWidth="1" />
              <line x1="12" y1="74" x2="274" y2="74" stroke="#F0F0F5" strokeWidth="1" />
              <polygon points={`${rangeStats.points} 268,78 12,78`} fill="url(#oneRmGrad)" />
              <polyline
                points={rangeStats.points}
                fill="none"
                stroke="#E06500"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="268" cy="24" r="4.5" fill="#E06500" stroke="#FFFFFF" strokeWidth="2" />
              <text x="12" y="92" fill="#8E8E93" fontSize="9.5">
                Sep
              </text>
              <text x="98" y="92" fill="#8E8E93" fontSize="9.5">
                Oct
              </text>
              <text x="184" y="92" fill="#8E8E93" fontSize="9.5">
                Nov
              </text>
              <text x="256" y="92" fill="#1C1C1E" fontSize="9.5" fontWeight="700">
                Hoy
              </text>
            </svg>
          </section>

          {/* Récords personales 2x2 */}
          <section className="rounded-[24px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
            <h3 className="text-[14px] font-bold text-text-primary">Récords personales</h3>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <div className="rounded-[14px] bg-[#F7F7FA] p-3">
                <p className="text-[11px] font-medium text-[#6C6C72]">Mayor peso</p>
                <p className="tabular-nums mt-0.5 text-[15px] font-extrabold text-text-primary">
                  82,5 kg
                </p>
              </div>
              <div className="rounded-[14px] bg-[#F7F7FA] p-3">
                <p className="text-[11px] font-medium text-[#6C6C72]">Mejor 1RM</p>
                <p className="tabular-nums mt-0.5 text-[15px] font-extrabold text-[#B54708]">
                  104,5 kg
                </p>
              </div>
              <div className="rounded-[14px] bg-[#F7F7FA] p-3">
                <p className="text-[11px] font-medium text-[#6C6C72]">Mejor serie</p>
                <p className="tabular-nums mt-0.5 text-[15px] font-extrabold text-text-primary">
                  660 kg <span className="text-[11px] font-medium text-[#6C6C72]">(82,5×8)</span>
                </p>
              </div>
              <div className="rounded-[14px] bg-[#F7F7FA] p-3">
                <p className="text-[11px] font-medium text-[#6C6C72]">Mejor sesión</p>
                <p className="tabular-nums mt-0.5 text-[15px] font-extrabold text-text-primary">
                  2.580 kg
                </p>
              </div>
            </div>
          </section>

          {/* Mejores marcas por reps */}
          <section className="rounded-[24px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
            <h3 className="text-[14px] font-bold text-text-primary">Mejores marcas por reps</h3>
            <div className="mt-2 divide-y divide-border-hairline text-[13px]">
              {[
                { reps: "1 rep", value: "—", isPr: false },
                { reps: "5 reps", value: "87,5 kg", isPr: false },
                { reps: "8 reps", value: "82,5 kg", isPr: true },
                { reps: "10 reps", value: "77,5 kg", isPr: false },
              ].map((row) => (
                <div key={row.reps} className="flex items-center justify-between py-2.5">
                  <span className="font-medium text-[#5A5A60]">{row.reps}</span>
                  <div className="flex items-center gap-2">
                    {row.isPr && (
                      <span className="rounded-full bg-[#FFF2E6] px-2 py-0.5 text-[10px] font-bold text-[#B54708]">
                        PR
                      </span>
                    )}
                    <span className="tabular-nums font-bold text-text-primary">{row.value}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Nota fijada (closed preset cues, zero free-text RF-05) */}
          <section className="rounded-[24px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[14px] font-bold text-text-primary">Nota fijada</h3>
              <button
                type="button"
                onClick={() => setCueIndex((prev) => (prev + 1) % EXERCISE_PRESET_CUES.length)}
                className="text-[12px] font-semibold text-[#005EC4] hover:underline"
              >
                Cambiar pauta
              </button>
            </div>
            <p className="mt-2 rounded-[14px] bg-[#F7F7FA] px-3.5 py-2.5 text-[12.5px] font-medium text-text-primary">
              {EXERCISE_PRESET_CUES[cueIndex]}
            </p>
            <p className="mt-1.5 text-[10.5px] text-[#6C6C72]">
              Pautas técnicas cerradas · Sin texto libre enviado al asistente IA.
            </p>
          </section>
        </>
      )}

      {subTab === "historial" && (
        <section className="divide-y divide-border-hairline rounded-[24px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
          {[
            { date: "Mar, 1 dic", detail: "4×8 · 82,5 kg · e1RM 104,5 kg" },
            { date: "Mar, 24 nov", detail: "4×8 · 80 kg · e1RM 101,3 kg" },
            { date: "Mar, 17 nov", detail: "4×8 · 77,5 kg · e1RM 98,1 kg" },
          ].map((entry) => (
            <div key={entry.date} className="py-2.5 first:pt-0 last:pb-0">
              <p className="text-[12px] font-bold text-text-primary">{entry.date}</p>
              <p className="tabular-nums mt-0.5 text-[12px] text-[#5A5A60]">{entry.detail}</p>
            </div>
          ))}
        </section>
      )}

      {subTab === "guia" && (
        <section className="space-y-2 rounded-[24px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
          <h3 className="text-[14px] font-bold text-text-primary">Claves de ejecución</h3>
          <ul className="space-y-1.5 text-[12.5px] text-[#5A5A60]">
            <li>1. Mantén el tronco estable y controla el descenso en 2 segundos.</li>
            <li>2. Respeta el descanso prescrito de {exercise.restSec} s entre series.</li>
            <li>3. Detén la serie con 1–2 repeticiones en reserva si hay fatiga elevada.</li>
          </ul>
        </section>
      )}
    </div>
  );
}

function RoutineDetailSubView({
  routine,
  isActive,
  backLabel,
  onBack,
  onSelectExercise,
  onSelectForToday,
  onStartLiveGym,
}: {
  routine: GymRoutine;
  isActive: boolean;
  backLabel: string;
  onBack: () => void;
  onSelectExercise: (exercise: GymExercise) => void;
  onSelectForToday: () => void;
  onStartLiveGym: () => void;
}) {
  const muscleSummary = routine.muscleGroups.map((g) => MUSCLE_GROUP_LABELS[g]).join(" · ");

  return (
    <div data-testid="routine-detail-view" className="space-y-3 pb-3">
      <DetailBackBar
        backLabel={backLabel}
        title="Rutina"
        onBack={onBack}
        rightContent={
          <span className="rounded-full bg-[#EAF3FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#005EC4]">
            {isActive ? "Activa" : "Disponible"}
          </span>
        }
      />

      <div className="px-0.5">
        <div className="flex items-center gap-2">
          <h2 className="text-[22px] font-extrabold leading-tight tracking-tight text-text-primary">
            {routine.name}
          </h2>
        </div>
        <div className="mt-1.5 flex items-center gap-2">
          <span className="rounded-full bg-[#FFF2E6] px-2.5 py-0.5 text-[11px] font-bold text-[#B54708]">
            {routine.isCustom ? "Rutina propia" : "Torso / Pierna"}
          </span>
          <span className="tabular-nums text-[12px] font-medium text-[#6C6C72]">
            {routine.exercises.length} ejercicios · {routine.totalSets} series · ~
            {routine.durationMin} min
          </span>
        </div>
        {routine.isCustom && (
          <p className="mt-1.5 text-[11px] font-medium text-[#5A5A60]">
            Solo metadatos cerrados (grupos musculares, series y equipo) se comparten con el motor
            de planificación.
          </p>
        )}
      </div>

      {/* Músculos de la rutina card matching Detail_Rutina_Gimnasio */}
      <section className="rounded-[24px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[14px] font-bold text-text-primary">Músculos de la rutina</h3>
          <div className="flex items-center gap-2.5 text-[10.5px] font-medium text-[#6C6C72]">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#E06500]" />
              Principal
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#FDBA74]" />
              Secundario
            </span>
          </div>
        </div>
        <div className="mt-2">
          <MuscleMapSvg muscleGroups={routine.muscleGroups} />
        </div>
        <p className="mt-1 text-center text-[11.5px] font-medium text-[#5A5A60]">{muscleSummary}</p>
      </section>

      {/* Ejercicios list card matching Detail_Rutina_Gimnasio */}
      <section className="rounded-[24px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[14px] font-bold text-text-primary">
            Ejercicios ({routine.exercises.length})
          </h3>
          <span className="tabular-nums text-[11.5px] font-medium text-[#6C6C72]">
            {routine.totalSets} series totales
          </span>
        </div>

        <div className="mt-2.5 divide-y divide-border-hairline">
          {routine.exercises.map((exercise, index) => {
            const isSupersetStart = index === 1 && routine.exercises.length >= 3;
            return (
              <div
                key={exercise.id}
                className={
                  index === 1 || index === 2 ? "border-l-[3px] border-[#007AFF] pl-2.5" : ""
                }
              >
                {isSupersetStart && (
                  <span className="mt-2 inline-block rounded-full bg-[#EAF3FF] px-2 py-0.5 text-[10px] font-bold text-[#005EC4]">
                    Superserie A
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onSelectExercise(exercise)}
                  className="flex w-full items-center justify-between gap-2.5 py-2.5 text-left transition-colors hover:bg-[#F7F7FA]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="tabular-nums flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F2F2F7] text-[11px] font-bold text-text-primary">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-bold text-text-primary">
                        {exercise.name}
                      </p>
                      <p className="tabular-nums text-[11.5px] text-[#6C6C72]">
                        {exercise.sets} series ·{" "}
                        {/\bs\b|min/i.test(exercise.reps) ? exercise.reps : `${exercise.reps} reps`}{" "}
                        · Descanso {exercise.restSec} s
                      </p>
                    </div>
                  </div>
                  <ChevronRightIcon className="h-4 w-4 shrink-0 text-[#8E8E93]" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Action CTAs */}
      <div className="space-y-2 pt-0.5">
        <button
          type="button"
          onClick={onStartLiveGym}
          className="w-full rounded-[18px] bg-[#0066DB] py-3.5 text-[14.5px] font-bold text-white shadow-[0_4px_12px_rgba(0,102,219,0.22)] transition-opacity hover:opacity-90"
        >
          Empezar entrenamiento
        </button>
        <button
          type="button"
          onClick={onSelectForToday}
          className="w-full rounded-[18px] bg-white py-3 text-[13.5px] font-semibold text-[#005EC4] shadow-[0_2px_8px_rgba(28,28,30,0.04)] transition-colors hover:bg-[#F2F2F7]"
        >
          Seleccionar para hoy
        </button>
      </div>
    </div>
  );
}

export function RoutinesCatalogDetail() {
  const { state, selectRoutine, cloneRoutine, setDetail } = useMockStore();
  const { profile } = state;

  const [mainTab, setMainTab] = useState<CatalogMainTab>("running");
  const [runFilter, setRunFilter] = useState<RunningFilterId>("suave_z2");
  const directRoutineId = state.selectedRoutineDetailId ?? null;
  const [selectedRoutine, setSelectedRoutine] = useState<GymRoutine | null>(
    () => profile.savedRoutines.find((routine) => routine.id === directRoutineId) ?? null,
  );
  const [selectedExercise, setSelectedExercise] = useState<GymExercise | null>(null);
  const [clonedBanner, setClonedBanner] = useState<string | null>(null);

  if (selectedExercise && selectedRoutine) {
    return (
      <ExerciseDetailSubView exercise={selectedExercise} onBack={() => setSelectedExercise(null)} />
    );
  }

  if (selectedRoutine) {
    return (
      <RoutineDetailSubView
        routine={selectedRoutine}
        isActive={profile.activeRoutineId === selectedRoutine.id}
        backLabel={directRoutineId === selectedRoutine.id ? "Entreno" : "Rutinas"}
        onBack={() => {
          // Opened straight from the Entreno session card: back returns there, not to the catalog.
          if (directRoutineId === selectedRoutine.id) {
            setDetail(null, { routineDetailId: null });
          } else {
            setSelectedRoutine(null);
          }
        }}
        onSelectExercise={(exercise) => setSelectedExercise(exercise)}
        onSelectForToday={() => {
          if (!profile.savedRoutines.some((r) => r.id === selectedRoutine.id)) {
            cloneRoutine(selectedRoutine);
          } else {
            selectRoutine(selectedRoutine.id);
          }
          setDetail(null);
        }}
        onStartLiveGym={() => {
          if (!profile.savedRoutines.some((r) => r.id === selectedRoutine.id)) {
            cloneRoutine(selectedRoutine);
          } else {
            selectRoutine(selectedRoutine.id);
          }
          setDetail("live_gym", { returnTo: "entreno" });
        }}
      />
    );
  }

  const recommendedRun = DEFAULT_RUNNING_WORKOUT;
  const catalogRuns = RUNNING_CATALOG_ITEMS.slice(1);
  const visibleCatalogRuns =
    runFilter === "suave_z2"
      ? catalogRuns
      : catalogRuns.filter((item) => item.filter === runFilter || item.id === "run-z2-45");

  const handleCloneTemplate = (template: GymRoutine) => {
    const cloned: GymRoutine = {
      ...template,
      id: `${template.id}-custom`,
      name: `${template.name} · Propia`,
      isCustom: true,
    };
    cloneRoutine(cloned);
    setClonedBanner(`Añadida a Mis rutinas: ${cloned.name}`);
  };

  return (
    <div data-testid="routines-catalog-detail" className="space-y-3 pb-3">
      <DetailBackBar
        backLabel="Entreno"
        title="Rutinas y catálogo"
        onBack={() => setDetail(null)}
        rightContent={
          <button
            type="button"
            onClick={() => handleCloneTemplate(DEFAULT_TEMPLATE_ROUTINE)}
            className="text-[13.5px] font-semibold text-[#005EC4] hover:opacity-75"
          >
            + Crear
          </button>
        }
      />

      {/* Segmented control: Running | Gimnasio */}
      <div
        role="tablist"
        aria-label="Catálogo de entrenamientos"
        className="grid grid-cols-2 rounded-full bg-[#E5E5EA]/90 p-[3px]"
      >
        {(
          [
            { id: "running", label: "Running" },
            { id: "gimnasio", label: "Gimnasio" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={mainTab === tab.id}
            onClick={() => setMainTab(tab.id)}
            className={`rounded-full py-1.5 text-[13px] font-semibold transition-all ${
              mainTab === tab.id
                ? "bg-white text-text-primary shadow-xs"
                : "text-[#5A5A60] hover:text-text-primary"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {clonedBanner && (
        <div className="rounded-[16px] bg-[#E8F8EE] px-3.5 py-2 text-[12px] font-semibold text-[#157A34]">
          {clonedBanner}
        </div>
      )}

      {mainTab === "running" && (
        <>
          {/* Filter chips row matching Hub_Rutinas_y_Catalogo.png */}
          <div className="flex items-center justify-between gap-1">
            {RUNNING_FILTER_PILLS.map((pill) => {
              const active = runFilter === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setRunFilter(pill.id)}
                  className={`rounded-full px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? "bg-[#0066DB] text-white"
                      : "bg-white text-text-primary shadow-[0_1px_4px_rgba(28,28,30,0.05)] hover:bg-[#F2F2F7]"
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>

          {/* RECOMENDADA HOY card */}
          <section className="rounded-[24px] border border-[#BBD9FF] bg-white p-4 shadow-[0_2px_10px_rgba(0,102,219,0.06)]">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-[#EAF3FF] px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wide text-[#005EC4]">
                RECOMENDADA HOY
              </span>
              <span className="tabular-nums text-[11.5px] font-bold text-[#157A34]">
                VHR {profile.health.hrvMs} · {profile.briefing.hasSafetyVeto ? "Veto Z2" : "Lista"}
              </span>
            </div>

            <h2 className="mt-2 text-[18px] font-extrabold leading-snug text-text-primary">
              {recommendedRun.title} · VO2 Max
            </h2>
            <p className="mt-0.5 text-[12px] text-[#5A5A60]">{recommendedRun.subtitle}</p>

            {/* Mini interval bar preview */}
            <div className="mt-3 flex h-[44px] items-end gap-1" aria-hidden="true">
              <span className="h-[22px] w-9 shrink-0 rounded-[5px] bg-[#85BEFF]" />
              {[1, 2, 3, 4, 5].flatMap((n) => [
                <span key={`w-${n}`} className="h-[38px] flex-1 rounded-[5px] bg-[#E02820]" />,
                ...(n < 5
                  ? [
                      <span
                        key={`r-${n}`}
                        className="h-[14px] w-2 shrink-0 rounded-[4px] bg-[#D1D1D6]"
                      />,
                    ]
                  : []),
              ])}
              <span className="h-[22px] w-9 shrink-0 rounded-[5px] bg-[#C7C7CC]" />
            </div>

            <div className="mt-3 flex items-center justify-between text-[12.5px]">
              <span className="tabular-nums font-bold text-text-primary">
                {recommendedRun.durationMin} min · {recommendedRun.distanceKm} · +
                {recommendedRun.loadDelta}
              </span>
              <button
                type="button"
                onClick={() =>
                  setDetail("running_pre_session", {
                    returnTo: "routines_catalog",
                    runningPreviewId: recommendedRun.id,
                  })
                }
                className="inline-flex items-center gap-0.5 font-bold text-[#005EC4] hover:underline"
              >
                <span>Editar bloques</span>
                <ChevronRightIcon className="h-3.5 w-3.5" />
              </button>
            </div>
          </section>

          {/* CATÁLOGO RUNNING (BAJO DEMANDA) */}
          <div className="space-y-2">
            <h3 className="px-1 text-[11px] font-bold uppercase tracking-wider text-[#5A5A60]">
              Catálogo running (bajo demanda)
            </h3>
            <div className="divide-y divide-border-hairline rounded-[22px] bg-white shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
              {visibleCatalogRuns.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    setDetail("running_pre_session", {
                      returnTo: "routines_catalog",
                      runningPreviewId: item.id,
                    })
                  }
                  className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left transition-colors first:rounded-t-[22px] last:rounded-b-[22px] hover:bg-[#F7F7FA]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[14.5px] font-bold text-text-primary">
                      {item.title}
                    </p>
                    <p className="tabular-nums mt-0.5 truncate text-[12px] text-[#6C6C72]">
                      {item.subtitle}
                    </p>
                  </div>
                  <ChevronRightIcon className="h-4 w-4 shrink-0 text-[#8E8E93]" />
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {/* MIS RUTINAS DE GIMNASIO (EDITABLES) — visible on both tabs matching Hub_Rutinas_y_Catalogo.png */}
      <div className="space-y-2">
        <h3 className="px-1 text-[11px] font-bold uppercase tracking-wider text-[#5A5A60]">
          Mis rutinas de gimnasio (editables)
        </h3>
        <div className="divide-y divide-border-hairline rounded-[24px] bg-white shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
          {profile.savedRoutines.map((routine) => {
            const isSelected = routine.id === profile.activeRoutineId;
            const muscleLine = routine.muscleGroups
              .slice(0, 3)
              .map((g) => MUSCLE_GROUP_LABELS[g])
              .join(", ");
            return (
              <div key={routine.id} className="space-y-2.5 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-[16px] font-extrabold text-text-primary">
                        {routine.name}
                      </p>
                      {isSelected && (
                        <span className="shrink-0 rounded-full bg-[#EAF3FF] px-2 py-0.5 text-[10px] font-bold text-[#005EC4]">
                          Activa
                        </span>
                      )}
                      {routine.isCustom && (
                        <span className="shrink-0 rounded-full bg-[#FFF2E6] px-2 py-0.5 text-[10px] font-bold text-[#B54708]">
                          Propia
                        </span>
                      )}
                    </div>
                    <p className="tabular-nums mt-0.5 text-[12px] text-[#6C6C72]">
                      {routine.exercises.length} ejercicios · {routine.durationMin} min ·{" "}
                      {muscleLine}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      selectRoutine(routine.id);
                      setDetail("live_gym", { returnTo: "entreno" });
                    }}
                    className="rounded-[12px] bg-[#0066DB] py-2 text-[12.5px] font-bold text-white transition-opacity hover:opacity-90"
                  >
                    Empezar ahora
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedRoutine(routine)}
                    className="rounded-[12px] bg-[#F2F2F7] py-2 text-[12.5px] font-semibold text-text-primary transition-colors hover:bg-[#E5E5EA]"
                  >
                    Ver rutina
                  </button>
                </div>
              </div>
            );
          })}

          {/* Plantillas del plan (cloneable) */}
          {TEMPLATE_GYM_ROUTINES.map((template) => {
            const muscleLine = template.muscleGroups
              .slice(0, 3)
              .map((g) => MUSCLE_GROUP_LABELS[g])
              .join(", ");
            return (
              <div key={template.id} className="space-y-2.5 p-4">
                <div>
                  <p className="text-[16px] font-extrabold text-text-primary">{template.name}</p>
                  <p className="tabular-nums mt-0.5 text-[12px] text-[#6C6C72]">
                    {template.exercises.length} ejercicios · {template.durationMin} min ·{" "}
                    {muscleLine}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleCloneTemplate(template)}
                    className="rounded-[12px] bg-[#FFF2E6] px-3.5 py-2 text-[12px] font-bold text-[#B54708] transition-colors hover:bg-[#FFE6CE]"
                  >
                    Clonar a Mis rutinas
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedRoutine(template)}
                    className="inline-flex items-center gap-0.5 text-[12.5px] font-semibold text-[#005EC4] hover:underline"
                  >
                    <span>Ver ejercicios</span>
                    <ChevronRightIcon className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* RF-05 closed-metadata transparency note */}
      <p className="px-1 text-[10.5px] leading-snug text-[#6C6C72]">
        Solo metadatos cerrados (músculos, series y equipamiento). Sin texto libre enviado al
        asistente IA.
      </p>

      {/* Bottom 2-pill actions matching Hub_Rutinas_y_Catalogo.png */}
      <div className="grid grid-cols-2 gap-2.5 pt-0.5">
        <button
          type="button"
          onClick={() => handleCloneTemplate(DEFAULT_TEMPLATE_ROUTINE)}
          className="rounded-full bg-white py-3 text-[13px] font-bold text-[#005EC4] shadow-[0_2px_8px_rgba(28,28,30,0.05)] hover:bg-[#F7F7FA]"
        >
          + Nueva rutina
        </button>
        <button
          type="button"
          onClick={() => setDetail("live_gym", { returnTo: "entreno" })}
          className="rounded-full bg-white py-3 text-[13px] font-bold text-text-primary shadow-[0_2px_8px_rgba(28,28,30,0.05)] hover:bg-[#F7F7FA]"
        >
          + Entreno libre
        </button>
      </div>
    </div>
  );
}
