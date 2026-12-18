import { type ReactNode, useState } from "react";
import { version as APP_VERSION } from "../../../package.json";
import { NUTRITION_GOAL_CONFIG, useMockStore } from "../MockStoreContext";
import { NutritionGoalModal } from "../tabs/NutritionGoalModal";
import { ChevronRightIcon, formatNumberEs } from "../tabs/tabShared";
import type { AthleteFocus, ScenarioId, SettingsPrefs } from "../types";
import {
  formatDaysPerWeek,
  IconTile,
  type IconTone,
  InlineNotice,
  SettingsGroup,
  SettingsNavBar,
  TONES,
} from "./profileShared";
import {
  AppleIcon,
  BarChartIcon,
  BellIcon,
  CalendarIcon,
  DumbbellTileIcon,
  ExportIcon,
  HeartIcon,
  RulerIcon,
  ShieldCheckIcon,
  SunIcon,
  TrashIcon,
} from "./settingsIcons";

const SCENARIO_EMAILS: Record<ScenarioId, string> = {
  hybrid_optimal: "carlos@ejemplo.com",
  fatigue_veto: "sofia@ejemplo.com",
  moderate_change: "marcos@ejemplo.com",
  missed_session: "elena@ejemplo.com",
  onboarding: "nuevo.perfil@ejemplo.com",
};

export const FOCUS_PILL_LABELS: Record<AthleteFocus, string> = {
  hybrid: "Atleta híbrido",
  run: "Corredor",
  muscle: "Fuerza e hipertrofia",
  health: "Salud general",
};

export const LOGOUT_NOTICE = "Modo demo local · Sin sesión de cuenta activa";

export function formatUnitsSummary(prefs: SettingsPrefs): string {
  const energy = prefs.energyUnit;
  const isMetric =
    prefs.distanceUnit === "km" &&
    prefs.weightUnit === "kg" &&
    energy === "kcal" &&
    prefs.temperatureUnit === "C";
  const system = isMetric ? "Métrico" : "Personalizado";
  return `${system} · ${prefs.distanceUnit}, ${prefs.weightUnit}, ${energy}`;
}

export function formatNotificationsSummary(prefs: SettingsPrefs): string {
  return prefs.notifications.briefing ? `${prefs.briefingTime} Briefing` : "Briefing desactivado";
}

interface SettingsRowProps {
  icon: ReactNode;
  tone: IconTone;
  label: string;
  trailing?: string;
  trailingClass?: string;
  destructive?: boolean;
  onClick?: () => void;
}

function SettingsRow({
  icon,
  tone,
  label,
  trailing,
  trailingClass = "text-text-muted",
  destructive = false,
  onClick,
}: SettingsRowProps) {
  const content = (
    <>
      <IconTile tone={tone}>{icon}</IconTile>
      <span className="flex min-w-0 flex-1 items-center gap-2 self-stretch border-b border-border-hairline py-3.5 pr-4 group-last:border-b-0">
        <span
          className={`min-w-0 flex-1 truncate text-left text-[14px] ${
            destructive ? "font-semibold text-[#D7261E]" : "font-medium text-text-primary"
          }`}
        >
          {label}
        </span>
        {trailing && (
          <span className={`shrink-0 text-[13px] tabular-nums ${trailingClass}`}>{trailing}</span>
        )}
        {onClick && (
          <ChevronRightIcon
            className={`h-3.5 w-3.5 shrink-0 ${destructive ? "text-[#D7261E]" : "text-text-tertiary"}`}
          />
        )}
      </span>
    </>
  );
  const rowClass = "group flex w-full items-center gap-3 pl-4";

  if (!onClick) {
    return <div className={rowClass}>{content}</div>;
  }
  return (
    <button type="button" onClick={onClick} className={`${rowClass} hover:bg-surface-subtle`}>
      {content}
    </button>
  );
}

export function ProfileHubOverlay() {
  const { state, setOverlay } = useMockStore();
  const { profile, activeScenarioId, nutritionGoalMode, settingsPrefs } = state;
  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
  const [showLogoutNotice, setShowLogoutNotice] = useState(false);

  const calendarTrailing = settingsPrefs.calendarSync ? "Activo · 2 eventos hoy" : "Desactivado";

  return (
    <div className="space-y-4 pb-2" data-testid="profile-hub">
      <SettingsNavBar
        backLabel="Resumen"
        backAriaLabel="Volver a Resumen"
        title="Perfil y ajustes"
        onBack={() => setOverlay(null)}
      />

      <button
        type="button"
        onClick={() => setOverlay("config_entrenamiento")}
        className="flex w-full items-center gap-3.5 rounded-[22px] bg-surface-card px-4 py-5 text-left hover:bg-surface-subtle"
      >
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#EAF3FF] text-[20px] font-bold text-domain-running-ink">
          {profile.initials}
        </span>
        <span className="min-w-0 flex-1 space-y-1">
          <span className="block text-[20px] font-bold leading-tight text-text-primary">
            {profile.shortName}
          </span>
          <span className="block truncate text-[13px] text-text-muted">
            {SCENARIO_EMAILS[activeScenarioId]}
          </span>
          <span className="inline-block rounded-full bg-[#EAF3FF] px-3 py-0.5 text-[12px] font-semibold text-domain-running-ink">
            {FOCUS_PILL_LABELS[profile.focus]}
          </span>
        </span>
        <ChevronRightIcon className="h-3.5 w-3.5 shrink-0 text-text-muted" />
      </button>

      <SettingsGroup title="Salud y conexiones">
        <SettingsRow
          icon={<HeartIcon />}
          tone={TONES.hr}
          label="Apple Salud / Dispositivos"
          trailing="Conectado"
          trailingClass="font-medium text-macro-carbs"
          onClick={() => setOverlay("conexiones_salud")}
        />
        <SettingsRow
          icon={<CalendarIcon />}
          tone={TONES.blue}
          label="Google Calendar"
          trailing={calendarTrailing}
          onClick={() => setOverlay("conexiones_salud")}
        />
      </SettingsGroup>

      <SettingsGroup title="Plan y entrenamiento">
        <SettingsRow
          icon={<DumbbellTileIcon />}
          tone={TONES.strength}
          label="Entrenamiento y zonas FC"
          trailing={formatDaysPerWeek(profile.availableDays.length)}
          onClick={() => setOverlay("config_entrenamiento")}
        />
        <SettingsRow
          icon={<AppleIcon />}
          tone={TONES.nutrition}
          label="Meta nutricional"
          trailing={`${NUTRITION_GOAL_CONFIG[nutritionGoalMode].label} · ${formatNumberEs(profile.nutrition.kcalTarget)} kcal`}
          onClick={() => setIsGoalModalOpen(true)}
        />
        <SettingsRow
          icon={<BarChartIcon />}
          tone={TONES.sleep}
          label="Resumen semanal"
          trailing="Ver semana"
          onClick={() => setOverlay("resumen_semanal")}
        />
      </SettingsGroup>

      <SettingsGroup title="Preferencias">
        <SettingsRow
          icon={<RulerIcon />}
          tone={TONES.neutral}
          label="Unidades"
          trailing={formatUnitsSummary(settingsPrefs)}
          onClick={() => setOverlay("unidades_notificaciones")}
        />
        <SettingsRow
          icon={<BellIcon />}
          tone={TONES.sleep}
          label="Notificaciones"
          trailing={formatNotificationsSummary(settingsPrefs)}
          onClick={() => setOverlay("unidades_notificaciones")}
        />
        <SettingsRow
          icon={<SunIcon />}
          tone={TONES.neutral}
          label="Apariencia"
          trailing="Modo claro"
        />
      </SettingsGroup>

      <SettingsGroup title="Privacidad y cuenta">
        <SettingsRow
          icon={<ExportIcon />}
          tone={TONES.blue}
          label="Exportar mis datos"
          trailing="JSON / CSV"
          onClick={() => setOverlay("privacidad_cuenta")}
        />
        <SettingsRow
          icon={<ShieldCheckIcon />}
          tone={TONES.neutral}
          label="Política de privacidad y términos"
          onClick={() => setOverlay("privacidad_cuenta")}
        />
        <SettingsRow
          icon={<TrashIcon />}
          tone={TONES.destructive}
          label="Eliminar cuenta"
          destructive
          onClick={() => setOverlay("privacidad_cuenta")}
        />
      </SettingsGroup>

      <div className="space-y-2.5 text-center">
        <button
          type="button"
          aria-expanded={showLogoutNotice}
          onClick={() => setShowLogoutNotice((current) => !current)}
          className="w-full rounded-[14px] bg-surface-card py-3 text-[15px] font-semibold text-[#D7261E] hover:bg-surface-subtle"
        >
          Cerrar sesión
        </button>
        {showLogoutNotice && <InlineNotice>{LOGOUT_NOTICE}</InlineNotice>}
        <p className="text-[12px] font-medium text-text-muted">DailyFitness v{APP_VERSION}</p>
      </div>

      {isGoalModalOpen && <NutritionGoalModal onClose={() => setIsGoalModalOpen(false)} />}
    </div>
  );
}
