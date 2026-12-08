import { useCallback, useEffect, useState } from "react";
import {
  type AthleteLevels,
  getAthleteLevels,
  getProfile,
  type ProfileDetail,
} from "../../api/client";
import { StateNotice } from "../../components/StateNotice";
import { goalLabel } from "../body/format";
import { Card } from "../summary/Card";
import { AthleteLevelsCard } from "./AthleteLevelsCard";
import { needsFirstUseLevels } from "./athleteLevels";
import { ConnectionsCard } from "./ConnectionsCard";
import { FirstUseLevelsCard } from "./FirstUseLevelsCard";
import { ProfileForm } from "./ProfileForm";
import type { GarminSync } from "./useGarminSync";

type State =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; data: ProfileDetail; levels: AthleteLevels };

const HR_MAX_SOURCES: Record<ProfileDetail["hr_zones"]["hr_max_source"], string> = {
  observed: "registrada",
  tanaka_estimated: "estimada por edad (Tanaka)",
  gulati_estimated: "estimada por edad (Gulati)",
};

const ZONE_BARS: Record<string, string> = {
  Z1: "bg-text-muted",
  Z2: "bg-domain-running",
  Z3: "bg-domain-nutrition-ink",
  Z4: "bg-domain-strength-ink",
  Z5: "bg-macro-protein",
};

const number = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 });
const precise = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 2 });
const bpm = (value: number) => Math.round(value);

/** PC_12. Only the personal profile and its athlete levels can be edited. */
export function ProfileView({
  userId,
  sync,
  onProfileSaved,
  onLevelsUpdated,
}: {
  userId: string;
  sync: GarminSync;
  /** The nutrition budget and the zones elsewhere depend on these values. */
  onProfileSaved?: () => void;
  onLevelsUpdated?: (levels: AthleteLevels) => void;
}) {
  const [state, setState] = useState<State>({ status: "loading" });

  const load = useCallback(
    async (isStale: () => boolean = () => false) => {
      try {
        const [profileRes, levelsRes] = await Promise.all([
          getProfile({ path: { user_id: userId } }),
          getAthleteLevels({ path: { user_id: userId } }),
        ]);
        if (!isStale()) {
          setState(
            profileRes.data && levelsRes.data
              ? { status: "ready", data: profileRes.data, levels: levelsRes.data }
              : { status: "error" },
          );
        }
      } catch {
        if (!isStale()) setState({ status: "error" });
      }
    },
    [userId],
  );

  // Reload after a sync: it can change max heart rate, last data date, and automatic levels.
  const syncStatus = sync.state.status;
  useEffect(() => {
    if (syncStatus === "running") return;
    let cancelled = false;
    void load(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [load, syncStatus]);

  if (state.status === "loading") {
    return <StateNotice kind="loading" message="Cargando el perfil…" />;
  }
  if (state.status === "error") {
    return (
      <StateNotice
        kind="error"
        message="No se pudo cargar el perfil."
        onRetry={() => {
          setState({ status: "loading" });
          void load();
        }}
      />
    );
  }

  const { data, levels } = state;
  const handleLevelsUpdated = (next: AthleteLevels) => {
    setState({
      status: "ready",
      data: { ...data, runner_level: next.running.level },
      levels: next,
    });
    onLevelsUpdated?.(next);
  };

  if (!data.is_demo && needsFirstUseLevels(levels)) {
    return <FirstUseLevelsCard userId={userId} levels={levels} onCompleted={handleLevelsUpdated} />;
  }

  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <div className="xl:col-span-2">
        <ConnectionsCard isDemo={data.is_demo} lastDataDate={data.last_data_date} sync={sync} />
      </div>
      <div className="grid content-start gap-5">
        <ProfileCard
          profile={data}
          onSaved={(next) => {
            setState({ status: "ready", data: next, levels });
            onProfileSaved?.();
          }}
        />
        <AthleteLevelsCard
          userId={userId}
          isDemo={data.is_demo}
          levels={levels}
          onUpdated={handleLevelsUpdated}
        />
      </div>
      <ZonesCard zones={data.hr_zones} />
      <PrivacyCard isDemo={data.is_demo} />
    </div>
  );
}

function ProfileCard({
  profile,
  onSaved,
}: {
  profile: ProfileDetail;
  onSaved: (profile: ProfileDetail) => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const bpmOr = (value: number | null, fallback: string) =>
    value == null ? fallback : `${value} lpm`;
  const rows: Array<[string, string]> = [
    ["Edad", `${profile.age_years} años`],
    ["Sexo", profile.sex === "male" ? "Hombre" : "Mujer"],
    ["Peso", `${number.format(profile.weight_kg)} kg`],
    ["Altura", `${number.format(profile.height_cm)} cm`],
    ["FC máxima", bpmOr(profile.hr_max, "Estimada por edad")],
    ["FC en reposo", bpmOr(profile.hr_rest, "Sin indicar")],
    ["Objetivo de sueño", `${number.format(profile.target_sleep_hours)} h`],
    ["Proteína objetivo", `${precise.format(profile.protein_g_per_kg)} g/kg`],
    ["Factor de actividad (NEAT)", precise.format(profile.neat_factor)],
    ["Métrica de VHR", profile.preferred_hrv_metric.toUpperCase()],
    ["Objetivo de energía", goalLabel(profile.goal_delta_kcal)],
  ];
  return (
    <Card
      title="Datos del perfil"
      aside={profile.is_demo ? "Demo · solo lectura" : "Perfil personal local"}
    >
      <p className="mb-2 text-lg font-semibold">{profile.display_label}</p>
      {isEditing ? (
        <ProfileForm
          profile={profile}
          onSaved={(next) => {
            setIsEditing(false);
            onSaved(next);
          }}
          onCancel={() => setIsEditing(false)}
        />
      ) : (
        <>
          <dl className="divide-y divide-border-hairline text-sm">
            {rows.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-3 py-2">
                <dt className="text-text-secondary">{label}</dt>
                <dd className="tabular-nums font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
          {profile.is_demo ? (
            <p className="mt-3 text-xs text-text-muted">
              Los perfiles demo no se pueden modificar.
            </p>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="mt-4 rounded-full bg-surface-subtle px-5 py-2 text-sm font-semibold text-domain-running-ink"
              >
                Editar datos
              </button>
              <p className="mt-2 text-xs text-text-muted">
                El objetivo de energía se fija en Nutrición.
              </p>
            </>
          )}
        </>
      )}
    </Card>
  );
}

function ZonesCard({ zones }: { zones: ProfileDetail["hr_zones"] }) {
  const method =
    zones.method === "karvonen_hrr" && zones.hr_rest_used != null
      ? `Karvonen con FC en reposo de ${bpm(zones.hr_rest_used)} lpm`
      : "porcentaje de la FC máxima";
  return (
    <Card title="Zonas de frecuencia cardiaca">
      <p className="mb-2 text-sm text-text-secondary">
        FC máx. {bpm(zones.hr_max_used)} lpm, {HR_MAX_SOURCES[zones.hr_max_source]} · {method}
      </p>
      <ul className="divide-y divide-border-hairline text-sm">
        {zones.zones.map((zone) => (
          <li key={zone.zone} className="flex items-center gap-3 py-2.5">
            <span aria-hidden="true" className={`h-2 w-8 rounded-full ${ZONE_BARS[zone.zone]}`} />
            <span className="font-semibold">{zone.zone}</span>
            <span className="tabular-nums ml-auto">
              {bpm(zone.min_bpm)} – {bpm(zone.max_bpm)} lpm
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function PrivacyCard({ isDemo }: { isDemo: boolean }) {
  return (
    <Card title="Privacidad" className="xl:col-span-2">
      <ul className="list-disc space-y-1.5 pl-5 text-sm text-text-secondary">
        {isDemo ? (
          <li>Los datos de este perfil son sintéticos y no pertenecen a ninguna persona.</li>
        ) : (
          <>
            <li>
              Los datos sincronizados se guardan en la base de datos de esta instalación local.
            </li>
            <li>
              Al pedir una sesión en modo Live se envían métricas de salud, sin nombre ni
              identificadores, al modelo elegido. Siguen siendo datos personales. Las rutas GPS no
              se envían a la IA.
            </li>
          </>
        )}
        <li>
          El contenido del Coach lo genera una IA. Es orientación deportiva, no consejo médico.
        </li>
      </ul>
    </Card>
  );
}
