import { MuscleMapSvg } from "../briefing/briefingIcons";
import { formatCompactWorkoutDateEs } from "../data/chartDateAxis";
import { useMockStore } from "../MockStoreContext";
import { CANONICAL_MOCK_DATE_ISO } from "../onboarding/dateUtils";
import type { MuscleGroupTag } from "../types";
import { DEFAULT_GYM_HISTORY, GYM_HISTORY_RECORDS, SRPE_LABELS } from "./entrenoData";
import { ChevronRightIcon, formatNumberEs, ShareIcon } from "./tabShared";

export function PostGymSummaryDetail() {
  const { state, setDetail } = useMockStore();
  const { profile, detailReturnTo, selectedGymHistoryId } = state;

  const isFromHistory = detailReturnTo === "activity_history";
  const liveSession = profile.lastGymSession;
  const matchedHistory = GYM_HISTORY_RECORDS.find((rec) => rec.id === selectedGymHistoryId);

  const useLive =
    (!matchedHistory && liveSession !== undefined) ||
    (selectedGymHistoryId === "latest_live" && liveSession !== undefined);

  const baseRecord = matchedHistory ?? DEFAULT_GYM_HISTORY;

  const activeRoutine =
    profile.savedRoutines.find((r) => r.id === (liveSession?.routineId ?? baseRecord.routineId)) ??
    profile.savedRoutines[0];

  const routineName = useLive && liveSession ? liveSession.routineName : baseRecord.routineName;
  const durationMin = useLive && liveSession ? liveSession.durationMin : baseRecord.durationMin;
  const volumeKg = useLive && liveSession ? liveSession.volumeKg : baseRecord.volumeKg;
  const completedSets =
    useLive && liveSession ? Math.max(liveSession.completedSets, 1) : baseRecord.completedSets;
  const srpe: 6 | 7 | 8 | 9 | 10 = useLive && liveSession ? liveSession.srpe : baseRecord.srpe;
  const validSetsLabel = completedSets === 1 ? "1 serie válida" : `${completedSets} series válidas`;
  const dateSubtitle = useLive
    ? `${formatCompactWorkoutDateEs(CANONICAL_MOCK_DATE_ISO)} · 18:15 — 19:03 · ${validSetsLabel}`
    : `${baseRecord.dateRangeLabel} · ${validSetsLabel}`;

  const muscleGroups: MuscleGroupTag[] =
    useLive && activeRoutine ? activeRoutine.muscleGroups : baseRecord.muscleGroups;

  const executedExercises =
    useLive && activeRoutine
      ? activeRoutine.exercises.map((ex) => ({
          name: ex.name,
          setsLabel: `${ex.sets} series`,
          bestSet: `Objetivo ${ex.reps}`,
        }))
      : baseRecord.executedExercises;

  const cnsLoadUa = srpe * durationMin;
  const recoveryHours = srpe >= 9 ? "~36 h" : srpe >= 8 ? "~30 h" : "~24 h";
  const srpePct = Math.round(((srpe - 1) / 9) * 100);

  const handleClose = () => {
    if (isFromHistory) {
      setDetail("activity_history", { returnTo: "entreno" });
      return;
    }
    setDetail(null);
  };

  return (
    <div data-testid="post-gym-summary-detail" className="space-y-3 pb-3">
      {/* Top Bar matching Summary_Gimnasio_PostSesion.png */}
      <header className="flex items-center justify-between gap-2 pb-1 pt-0.5">
        <button
          type="button"
          onClick={handleClose}
          className="min-w-[76px] text-left text-[15px] font-medium text-[#005EC4] hover:opacity-75"
        >
          {isFromHistory ? "‹ Historial" : "Cerrar"}
        </button>
        <h1 className="text-[16px] font-bold text-text-primary">Resumen</h1>
        <div className="flex min-w-[76px] justify-end">
          <span
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-text-primary shadow-2xs"
          >
            <ShareIcon className="h-4 w-4" />
          </span>
        </div>
      </header>

      {/* Hero Badge & Title */}
      <div className="px-0.5">
        <span className="inline-block rounded-full bg-[#FFF2E6] px-3 py-1 text-[10.5px] font-bold uppercase tracking-wider text-domain-strength-ink">
          SESIÓN COMPLETADA · FUERZA
        </span>
        <h2 className="mt-2 text-[25px] font-extrabold leading-tight tracking-tight text-text-primary">
          {routineName}
        </h2>
        <p className="tabular-nums mt-0.5 text-[12px] font-medium text-text-muted">
          {dateSubtitle}
        </p>
      </div>

      {/* 2x2 KPI Summary Card */}
      <section className="rounded-[24px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="grid grid-cols-2 divide-x divide-border-hairline">
          <div className="pr-3 pb-3">
            <p className="text-[11.5px] font-medium text-text-muted">Duración</p>
            <p className="tabular-nums mt-1 text-[23px] font-extrabold leading-none text-text-primary">
              {durationMin} min
            </p>
            <p className="mt-1 text-[11px] font-medium text-text-muted">En rango objetivo</p>
          </div>
          <div className="pl-3.5 pb-3">
            <p className="text-[11.5px] font-medium text-text-muted">Volumen total</p>
            <p className="tabular-nums mt-1 text-[23px] font-extrabold leading-none text-text-primary">
              {formatNumberEs(volumeKg)} kg
            </p>
            <p className="tabular-nums mt-1 text-[11px] font-bold text-macro-carbs">
              {baseRecord.volumeDeltaLabel}
            </p>
          </div>
        </div>

        <div className="h-px bg-border-hairline" />

        <div className="grid grid-cols-2 divide-x divide-border-hairline">
          <div className="pr-3 pt-3">
            <p className="text-[11.5px] font-medium text-text-muted">Series válidas</p>
            <p className="tabular-nums mt-1 text-[23px] font-extrabold leading-none text-text-primary">
              {completedSets}
            </p>
            <p className="mt-1 text-[11px] font-medium text-text-muted">
              +{baseRecord.warmupSetsExcluded} calentamiento excluidas
            </p>
          </div>
          <div className="pl-3.5 pt-3">
            <p className="text-[11.5px] font-medium text-text-muted">Récords</p>
            <span className="mt-1 inline-block rounded-full bg-[#FFF2E6] px-2.5 py-0.5 text-[12px] font-extrabold text-domain-strength-ink">
              {baseRecord.prCount} {baseRecord.prCount === 1 ? "PR" : "PRs"}
            </span>
            <p className="mt-1 truncate text-[11px] font-medium text-text-muted">
              {baseRecord.prSummaryShort}
            </p>
          </div>
        </div>
      </section>

      {/* Músculos trabajados with Penpot Frontal + Posterior SVG */}
      <section className="rounded-[24px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[14.5px] font-bold text-domain-strength-ink">Músculos trabajados</h3>
          <span className="text-[11.5px] font-medium text-text-muted">Estímulo sesión</span>
        </div>

        <div className="mt-2">
          <MuscleMapSvg muscleGroups={muscleGroups} />
        </div>

        <div className="mt-2 rounded-[14px] bg-surface-canvas px-3 py-2 text-[11px] leading-relaxed text-text-secondary">
          <p>
            <strong className="text-domain-strength-ink">Alto:</strong> {baseRecord.stimulusHigh}
          </p>
          <p>
            <strong className="text-text-primary">Medio:</strong> {baseRecord.stimulusMedium}
          </p>
        </div>
      </section>

      {/* Récords y progresión */}
      <section className="space-y-2.5 rounded-[24px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[14.5px] font-bold text-domain-strength-ink">Récords y progresión</h3>
          <span className="text-[11.5px] font-medium text-text-muted">e1RM estimado</span>
        </div>

        {baseRecord.prHighlights.map((pr) => (
          <div
            key={pr.exercise}
            className="flex items-center justify-between gap-2 rounded-[16px] bg-[#FFF8F1] px-3.5 py-2.5"
          >
            <div className="min-w-0">
              <p className="truncate text-[13.5px] font-bold text-text-primary">{pr.exercise}</p>
              <p className="tabular-nums mt-0.5 text-[11.5px] text-text-secondary">
                {pr.detail} · <strong className="text-macro-carbs">{pr.delta}</strong>
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-[#FFE9D6] px-2.5 py-0.5 text-[10.5px] font-bold text-domain-strength-ink">
              {pr.badge}
            </span>
          </div>
        ))}
      </section>

      {/* Esfuerzo y carga SNC */}
      <section className="space-y-3 rounded-[24px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[14.5px] font-bold text-domain-strength-ink">Esfuerzo y carga SNC</h3>
          <span className="tabular-nums rounded-full bg-[#FFF2E6] px-2.5 py-0.5 text-[11.5px] font-bold text-domain-strength-ink">
            sRPE {srpe} · {SRPE_LABELS[srpe]}
          </span>
        </div>

        <div>
          <div className="relative h-2 w-full rounded-full bg-border-hairline">
            <div
              className="h-full rounded-full bg-domain-strength"
              style={{ width: `${srpePct}%` }}
            />
            <span
              className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-domain-strength bg-white shadow-xs"
              style={{ left: `${srpePct}%` }}
              aria-hidden="true"
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[10px] font-medium text-text-muted">
            <span>1 Muy suave</span>
            <span>5 Moderado</span>
            <span>10 Máximo</span>
          </div>
        </div>

        <div className="grid grid-cols-2 divide-x divide-border-hairline rounded-[16px] bg-[#F7F7FA] p-3">
          <div className="pr-2.5">
            <p className="text-[11px] font-medium text-text-muted">Carga SNC</p>
            <p className="tabular-nums mt-0.5 text-[13.5px] font-extrabold text-text-primary">
              {cnsLoadUa} UA{" "}
              <span className="text-[11px] font-medium text-text-muted">
                ({srpe} × {durationMin} min)
              </span>
            </p>
          </div>
          <div className="pl-3">
            <p className="text-[11px] font-medium text-text-muted">Recuperación estimada</p>
            <p className="tabular-nums mt-0.5 text-[13.5px] font-extrabold text-macro-carbs">
              {recoveryHours}
            </p>
          </div>
        </div>
      </section>

      {/* Ejercicios ejecutados */}
      <section className="rounded-[24px] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[14px] font-bold text-text-primary">Ejercicios ejecutados</h3>
          <span className="tabular-nums text-[11.5px] font-medium text-text-muted">
            {executedExercises.length} ejercicios
          </span>
        </div>

        <ul className="mt-2 divide-y divide-border-hairline text-[12.5px]">
          {executedExercises.map((item) => (
            <li key={item.name} className="flex items-center justify-between gap-2 py-2.5">
              <span className="truncate font-semibold text-text-primary">
                {item.name} · <span className="font-normal text-text-muted">{item.setsLabel}</span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-0.5 tabular-nums font-medium text-text-secondary">
                {item.bestSet}
                <ChevronRightIcon className="h-3.5 w-3.5 text-text-tertiary" />
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* Primary Return CTA */}
      <button
        type="button"
        onClick={handleClose}
        className="w-full rounded-full bg-domain-running-ink py-3.5 text-[14.5px] font-bold text-white shadow-[0_4px_12px_rgba(0,102,219,0.25)] transition-opacity hover:opacity-90"
      >
        {isFromHistory ? "Volver al historial" : "Volver a Entreno"}
      </button>
    </div>
  );
}
