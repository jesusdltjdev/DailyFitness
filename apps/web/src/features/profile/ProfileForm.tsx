import { useState } from "react";
import { type ProfileDetail, updateProfile } from "../../api/client";
import { EditForm, Field, SelectField } from "../body/fields";
import { localToday } from "../body/format";

const SEXES = [
  ["female", "Mujer"],
  ["male", "Hombre"],
] as const;

const HRV_METRICS = [
  ["rmssd", "RMSSD"],
  ["sdnn", "SDNN"],
] as const;

const text = (value: number | null) => (value == null ? "" : String(value));
const optional = (value: string) => (value === "" ? null : Number(value));

export function ProfileForm({
  profile,
  onSaved,
  onCancel,
}: {
  profile: ProfileDetail;
  onSaved: (profile: ProfileDetail) => void;
  onCancel: () => void;
}) {
  const [sex, setSex] = useState(profile.sex);
  const [metric, setMetric] = useState(profile.preferred_hrv_metric);
  const [values, setValues] = useState(() => ({
    age_years: text(profile.age_years),
    weight_kg: text(profile.weight_kg),
    height_cm: text(profile.height_cm),
    hr_max: text(profile.hr_max),
    hr_rest: text(profile.hr_rest),
    target_sleep_hours: text(profile.target_sleep_hours),
    protein_g_per_kg: text(profile.protein_g_per_kg),
    neat_factor: text(profile.neat_factor),
  }));
  // 2,4 g/kg only in a deficit (math engine section 2.6).
  const proteinMax = profile.goal_delta_kcal < 0 ? 2.4 : 2.2;

  const bind = (name: keyof typeof values) => ({
    name,
    value: values[name],
    onChange: (event: { target: { value: string } }) =>
      setValues((current) => ({ ...current, [name]: event.target.value })),
  });

  const save = async () => {
    const { data, error } = await updateProfile({
      path: { user_id: profile.user_id },
      body: {
        age_years: Number(values.age_years),
        sex,
        weight_kg: Number(values.weight_kg),
        measured_on: localToday(),
        height_cm: Number(values.height_cm),
        hr_max: optional(values.hr_max),
        hr_rest: optional(values.hr_rest),
        target_sleep_hours: Number(values.target_sleep_hours),
        protein_g_per_kg: Number(values.protein_g_per_kg),
        neat_factor: Number(values.neat_factor),
        preferred_hrv_metric: metric,
      },
    });
    if (data) onSaved(data);
    return error;
  };

  return (
    <EditForm label="Editar datos del perfil" onSave={save} onCancel={onCancel}>
      <Field label="Edad (años)" required min={14} max={90} step={1} {...bind("age_years")} />
      <SelectField label="Sexo" value={sex} options={SEXES} onChange={setSex} />
      <Field
        label="Peso (kg)"
        required
        min={30.1}
        max={249.9}
        step={0.01}
        hint="Si lo cambias, queda registrado con fecha de hoy."
        {...bind("weight_kg")}
      />
      <Field label="Altura (cm)" required min={101} max={249} step={0.1} {...bind("height_cm")} />
      <Field
        label="FC máxima (lpm) · opcional"
        min={120}
        max={230}
        step={1}
        hint="Vacía se estima por edad. Si la escribes, Garmin no la cambia."
        {...bind("hr_max")}
      />
      <Field
        label="FC en reposo (lpm) · opcional"
        min={30}
        max={110}
        step={1}
        hint="Solo se usa sin lecturas nocturnas recientes."
        {...bind("hr_rest")}
      />
      <Field
        label="Objetivo de sueño (h)"
        required
        min={5}
        max={12}
        step={0.1}
        {...bind("target_sleep_hours")}
      />
      <Field
        label="Proteína (g/kg)"
        required
        min={1.6}
        max={proteinMax}
        step={0.01}
        hint={`Entre 1,6 y ${proteinMax.toLocaleString("es-ES")} g/kg con tu objetivo actual.`}
        {...bind("protein_g_per_kg")}
      />
      <Field
        label="Factor de actividad diaria (NEAT)"
        required
        min={1.15}
        max={1.55}
        step={0.01}
        hint="Actividad sin contar los entrenos: de 1,15 (sedentaria) a 1,55 (muy activa)."
        {...bind("neat_factor")}
      />
      <SelectField
        label="Métrica de VHR"
        value={metric}
        options={HRV_METRICS}
        onChange={setMetric}
        disabled={profile.hrv_metric_locked}
        hint={profile.hrv_metric_locked ? "Fija: ya hay noches registradas con ella." : undefined}
      />
    </EditForm>
  );
}
