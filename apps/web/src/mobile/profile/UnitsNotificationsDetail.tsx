import { type ReactNode, useState } from "react";
import { useMockStore } from "../MockStoreContext";
import { ChevronRightIcon } from "../tabs/tabShared";
import type { NotificationPrefKey, SettingsPrefs } from "../types";
import {
  IconTile,
  type IconTone,
  OptionSheet,
  SegmentedControl,
  SettingsCard,
  SettingsNavBar,
  TONES,
  ToggleSwitch,
} from "./profileShared";
import {
  BellIcon,
  BoltTileIcon,
  MoonTileIcon,
  PulseIcon,
  SunIcon,
  TimerIcon,
} from "./settingsIcons";

const BRIEFING_TIMES = ["06:30", "07:00", "07:30", "08:00", "08:30"] as const;

const NOTIFICATION_ROWS: ReadonlyArray<{
  key: NotificationPrefKey;
  label: string;
  icon: ReactNode;
  tone: IconTone;
  sub?: string;
}> = [
  { key: "briefing", label: "Resumen matutino", icon: <SunIcon />, tone: TONES.blue },
  {
    key: "trainingReminder",
    label: "Recordatorio de entreno",
    icon: <BellIcon />,
    tone: TONES.blue,
    sub: "1 h antes",
  },
  {
    key: "fuelingAlert",
    label: "Aviso de combustible",
    icon: <BoltTileIcon />,
    tone: TONES.nutrition,
    sub: "Pre-sesión",
  },
  {
    key: "gymRestEnd",
    label: "Fin de descanso en gimnasio",
    icon: <TimerIcon />,
    tone: TONES.strength,
  },
  {
    key: "fatigueReschedule",
    label: "Reprogramación por fatiga",
    icon: <PulseIcon />,
    tone: TONES.sleep,
  },
];

type UnitRow = {
  label: string;
  field: "distanceUnit" | "weightUnit" | "energyUnit" | "temperatureUnit";
  options: ReadonlyArray<{ value: string; label: string }>;
};

const UNIT_ROWS: ReadonlyArray<UnitRow> = [
  {
    label: "Distancia",
    field: "distanceUnit",
    options: [
      { value: "km", label: "km" },
      { value: "mi", label: "mi" },
    ],
  },
  {
    label: "Peso",
    field: "weightUnit",
    options: [
      { value: "kg", label: "kg" },
      { value: "lb", label: "lb" },
    ],
  },
  {
    label: "Energía",
    field: "energyUnit",
    options: [
      { value: "kcal", label: "kcal" },
      { value: "kJ", label: "kJ" },
    ],
  },
  {
    label: "Temperatura",
    field: "temperatureUnit",
    options: [
      { value: "C", label: "°C" },
      { value: "F", label: "°F" },
    ],
  },
];

function unitPatch(field: UnitRow["field"], value: string): Partial<SettingsPrefs> {
  switch (field) {
    case "distanceUnit":
      return { distanceUnit: value === "mi" ? "mi" : "km" };
    case "weightUnit":
      return { weightUnit: value === "lb" ? "lb" : "kg" };
    case "energyUnit":
      return { energyUnit: value === "kJ" ? "kJ" : "kcal" };
    case "temperatureUnit":
      return { temperatureUnit: value === "F" ? "F" : "C" };
  }
}

function isMetric(prefs: SettingsPrefs): boolean {
  return (
    prefs.distanceUnit === "km" &&
    prefs.weightUnit === "kg" &&
    prefs.energyUnit === "kcal" &&
    prefs.temperatureUnit === "C"
  );
}

export function UnitsNotificationsDetail() {
  const { state, setOverlay, updateSettingsPrefs } = useMockStore();
  const prefs = state.settingsPrefs;
  const [isTimeSheetOpen, setIsTimeSheetOpen] = useState(false);

  const setNotification = (key: NotificationPrefKey, value: boolean) => {
    updateSettingsPrefs({ notifications: { ...prefs.notifications, [key]: value } });
  };

  return (
    <div className="space-y-4 pb-2" data-testid="units-notifications-detail">
      <SettingsNavBar
        backLabel="Ajustes"
        backAriaLabel="Volver a Perfil y ajustes"
        title="Preferencias"
        onBack={() => setOverlay("perfil")}
      />

      <SettingsCard label="Unidades" className="py-3">
        <div className="flex items-center justify-between border-b border-border-hairline pb-2.5">
          <h2 className="text-[15.5px] font-bold text-text-primary">Unidades</h2>
          <span className="text-[12.5px] font-medium text-text-muted">
            {isMetric(prefs) ? "Sistema métrico" : "Personalizado"}
          </span>
        </div>
        {UNIT_ROWS.map((row) => (
          <div
            key={row.field}
            className="flex items-center justify-between gap-3 border-b border-border-hairline py-2.5 last:border-b-0 last:pb-0.5"
          >
            <span className="text-[15px] font-medium text-text-primary">{row.label}</span>
            <SegmentedControl
              label={row.label}
              options={row.options}
              value={prefs[row.field]}
              onChange={(value) => updateSettingsPrefs(unitPatch(row.field, value))}
            />
          </div>
        ))}
      </SettingsCard>

      <SettingsCard label="Notificaciones" className="pt-3 pb-0">
        <h2 className="border-b border-border-hairline pb-2.5 text-[15.5px] font-bold text-text-primary">
          Notificaciones
        </h2>
        <ul>
          {NOTIFICATION_ROWS.map((row) => (
            <li key={row.key} className="group flex items-center gap-3">
              <IconTile tone={row.tone}>{row.icon}</IconTile>
              <div className="flex min-h-[52px] min-w-0 flex-1 items-center gap-3 border-b border-border-hairline py-2 group-last:border-b-0">
                <div className="min-w-0 flex-1">
                  <p className="text-[14.5px] font-medium leading-tight text-text-primary">
                    {row.label}
                  </p>
                  {row.key === "briefing" ? (
                    <button
                      type="button"
                      onClick={() => setIsTimeSheetOpen(true)}
                      aria-label={`Hora del resumen matutino: ${prefs.briefingTime}`}
                      className="mt-0.5 flex items-center gap-0.5 text-[12.5px] font-semibold text-domain-running-ink"
                    >
                      {prefs.briefingTime}
                      <ChevronRightIcon className="h-3 w-3" />
                    </button>
                  ) : (
                    row.sub && (
                      <p className="mt-0.5 text-[12.5px] font-medium text-text-secondary">
                        {row.sub}
                      </p>
                    )
                  )}
                </div>
                <ToggleSwitch
                  label={row.label}
                  checked={prefs.notifications[row.key]}
                  onChange={(value) => setNotification(row.key, value)}
                />
              </div>
            </li>
          ))}
        </ul>
      </SettingsCard>

      <SettingsCard label="Horas de silencio" className="py-3">
        <div className="flex items-center gap-3 border-b border-border-hairline pb-3">
          <IconTile tone={TONES.sleep}>
            <MoonTileIcon />
          </IconTile>
          <h2 className="flex-1 text-[15.5px] font-bold text-text-primary">Horas de silencio</h2>
          <ToggleSwitch
            label="Horas de silencio"
            checked={prefs.quietHours}
            onChange={(value) => updateSettingsPrefs({ quietHours: value })}
          />
        </div>
        <div className="flex items-center justify-between pt-3">
          <span className="text-[14.5px] font-medium text-text-secondary">Horario activo</span>
          <span
            className={`text-[14.5px] font-semibold ${prefs.quietHours ? "text-domain-running-ink" : "text-text-tertiary"}`}
          >
            {prefs.quietHours ? "De 22:30 a 07:00 ›" : "Desactivado"}
          </span>
        </div>
      </SettingsCard>

      <SettingsCard label="Calendario" className="flex items-center justify-between gap-3 py-3">
        <div>
          <p className="text-[12.5px] font-semibold text-text-muted">Calendario</p>
          <p className="text-[15px] font-medium text-text-primary">Inicio de semana</p>
        </div>
        <SegmentedControl
          label="Inicio de semana"
          options={[
            { value: "lunes", label: "Lunes" },
            { value: "domingo", label: "Domingo" },
          ]}
          value={prefs.weekStart}
          onChange={(value) => updateSettingsPrefs({ weekStart: value })}
          optionWidthClass="w-[76px]"
        />
      </SettingsCard>

      {isTimeSheetOpen && (
        <OptionSheet
          title="Resumen matutino"
          options={BRIEFING_TIMES.map((time) => ({ value: time, label: time }))}
          value={prefs.briefingTime}
          onSelect={(time) => {
            updateSettingsPrefs({ briefingTime: time });
            setIsTimeSheetOpen(false);
          }}
          onClose={() => setIsTimeSheetOpen(false)}
        />
      )}
    </div>
  );
}
