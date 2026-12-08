import { useState } from "react";
import { logWeight, type WeightHistory } from "../../api/client";
import { EditForm, Field } from "./fields";
import { localToday } from "./format";

// Same window as the API.
const HISTORY_DAYS = 730;

export function WeightForm({
  userId,
  onSaved,
  onCancel,
}: {
  userId: string;
  onSaved: (history: WeightHistory) => void;
  onCancel: () => void;
}) {
  const [day, setDay] = useState(localToday);
  const [weight, setWeight] = useState("");
  const [bodyFat, setBodyFat] = useState("");

  const save = async () => {
    const { data, error } = await logWeight({
      path: { user_id: userId },
      body: {
        measured_on: day,
        weight_kg: Number(weight),
        body_fat_pct: bodyFat === "" ? null : Number(bodyFat),
      },
    });
    if (data) onSaved(data);
    return error;
  };

  return (
    <EditForm label="Registrar peso" onSave={save} onCancel={onCancel}>
      <Field
        label="Peso (kg)"
        required
        min={30.1}
        max={249.9}
        step={0.01}
        value={weight}
        onChange={(event) => setWeight(event.target.value)}
      />
      <Field
        label="Fecha"
        type="date"
        required
        min={localToday(-HISTORY_DAYS)}
        max={localToday()}
        value={day}
        onChange={(event) => setDay(event.target.value)}
        hint="Un registro por día: el nuevo sustituye al anterior."
      />
      <Field
        label="Grasa corporal (%) · opcional"
        min={3}
        max={60}
        step={0.1}
        value={bodyFat}
        onChange={(event) => setBodyFat(event.target.value)}
      />
    </EditForm>
  );
}
