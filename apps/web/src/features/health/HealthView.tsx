import { useEffect, useState } from "react";
import { type BiometricsOverview, type Dashboard, getBiometrics } from "../../api/client";
import { ConsistencyCalendar, HrvTrendCard, RestingHrCard, SleepTrendCard } from "./cards";
import { FitnessAgeCard, NightVitalsCard, StepsCard } from "./vitals";

const RANGES = [7, 14, 30] as const;

type State =
  | { status: "loading" | "empty" | "error" }
  | { status: "ready"; data: BiometricsOverview };

/** PC_02 (overview) and PC_08 (extended analysis). Remount per profile and after new data. */
export function HealthView({
  userId,
  fitness,
}: {
  userId: string;
  fitness: Dashboard["fitness"] | undefined;
}) {
  const [state, setState] = useState<State>({ status: "loading" });
  const [isDetail, setIsDetail] = useState(false);
  const [days, setDays] = useState<(typeof RANGES)[number]>(7);

  useEffect(() => {
    let cancelled = false;
    getBiometrics({ path: { user_id: userId } })
      .then((res) => {
        if (cancelled) return;
        if (res.data) setState({ status: "ready", data: res.data });
        else setState({ status: res.response?.status === 404 ? "empty" : "error" });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (state.status !== "ready") {
    const message = {
      loading: "Cargando tus datos de salud…",
      empty: "Todavía no hay noches registradas para este perfil.",
      error: "No se pudieron cargar los datos de salud.",
    }[state.status];
    return (
      <p role="status" className="rounded-[22px] bg-surface-card p-5 text-sm text-text-secondary">
        {message}
      </p>
    );
  }

  const { data } = state;

  if (!isDetail) {
    return (
      <div className="grid gap-5 xl:grid-cols-2">
        <div className="flex flex-wrap items-center justify-between gap-3 xl:col-span-2">
          <p className="tabular-nums text-sm text-text-secondary">
            {fitness?.rest_score != null &&
              `Fitness Score · Descanso ${Math.round(fitness.rest_score)}/100`}
          </p>
          <button
            type="button"
            onClick={() => setIsDetail(true)}
            className="rounded-full bg-surface-card px-4 py-2 text-sm font-semibold text-domain-running-ink shadow-xs"
          >
            Ver análisis completo ›
          </button>
        </div>
        <SleepTrendCard data={data} days={7} title="Sueño · 7 días" />
        <HrvTrendCard data={data} days={7} title="Variabilidad (VHR)" />
        <RestingHrCard data={data} days={7} title="FC en reposo · 7 días" />
        <FitnessAgeCard data={data} />
        <StepsCard data={data} />
        <NightVitalsCard night={data.nights.at(-1)} />
      </div>
    );
  }

  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <div className="flex flex-wrap items-end justify-between gap-3 xl:col-span-2">
        <div>
          <button
            type="button"
            onClick={() => setIsDetail(false)}
            className="text-sm font-semibold text-domain-running-ink"
          >
            ‹ Salud
          </button>
          <h2 className="text-xl font-semibold tracking-tight">Análisis biométrico y constancia</h2>
        </div>
        <fieldset className="flex gap-1 rounded-full bg-surface-subtle p-1">
          <legend className="sr-only">Periodo de las gráficas</legend>
          {RANGES.map((range) => (
            <button
              key={range}
              type="button"
              aria-pressed={days === range}
              onClick={() => setDays(range)}
              className={`tabular-nums rounded-full px-4 py-1.5 text-sm ${
                days === range ? "bg-surface-card font-semibold shadow-xs" : "text-text-secondary"
              }`}
            >
              {range} días
            </button>
          ))}
        </fieldset>
      </div>
      <SleepTrendCard data={data} days={days} title="Sueño" />
      <HrvTrendCard data={data} days={days} title="VHR nocturna" detailed />
      <RestingHrCard data={data} days={days} title="FC en reposo" />
      <ConsistencyCalendar data={data} />
    </div>
  );
}
