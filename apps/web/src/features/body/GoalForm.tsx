import { useState } from "react";
import { setGoal } from "../../api/client";
import { EditForm, Field, SelectField } from "./fields";

type Phase = "deficit" | "maintenance" | "surplus";

const PHASES = [
  ["deficit", "Definición (perder grasa)"],
  ["maintenance", "Mantenimiento"],
  ["surplus", "Volumen (ganar músculo)"],
] as const;

const DEFAULT_KCAL = 300;

export function GoalForm({
  userId,
  goalDeltaKcal,
  onSaved,
  onCancel,
}: {
  userId: string;
  goalDeltaKcal: number;
  onSaved: (goalDeltaKcal: number) => void;
  onCancel: () => void;
}) {
  const [phase, setPhase] = useState<Phase>(
    goalDeltaKcal < 0 ? "deficit" : goalDeltaKcal > 0 ? "surplus" : "maintenance",
  );
  const [kcal, setKcal] = useState(String(Math.abs(goalDeltaKcal) || DEFAULT_KCAL));

  const save = async () => {
    const sign = { deficit: -1, maintenance: 0, surplus: 1 }[phase];
    const goal = sign === 0 ? 0 : sign * Number(kcal);
    const { error } = await setGoal({
      path: { user_id: userId },
      body: { goal_delta_kcal: goal },
    });
    if (!error) onSaved(goal);
    return error;
  };

  return (
    <EditForm label="Fijar objetivo" onSave={save} onCancel={onCancel}>
      <SelectField label="Etapa" value={phase} options={PHASES} onChange={setPhase} />
      {phase !== "maintenance" && (
        <Field
          label="Ajuste diario (kcal)"
          required
          min={1}
          max={1000}
          step={1}
          value={kcal}
          onChange={(event) => setKcal(event.target.value)}
        />
      )}
    </EditForm>
  );
}
