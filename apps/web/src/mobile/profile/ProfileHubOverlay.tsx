import { type ReactNode, useState } from "react";
import { useMockStore } from "../MockStoreContext";
import { ChevronRightIcon, formatNumberEs } from "../tabs/tabShared";
import {
  type AthleteFocus,
  type DayPlanItem,
  MOBILE_AI_NOTICE,
  type ScenarioId,
  SESSION_ONLY_NOTICE,
} from "../types";
import { formatDaysPerWeek, InlineNotice, OverlayTopBar, SettingsGroup } from "./profileShared";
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

const FOCUS_PILL_LABELS: Record<AthleteFocus, string> = {
  hybrid: "Atleta híbrido",
  run: "Corredor",
  muscle: "Fuerza e hipertrofia",
  health: "Salud general",
};

type DetailId = "weekly" | "export" | "privacy" | "delete" | "logout";

interface IconTone {
  fg: string;
  bg: string;
}

const TONES = {
  hr: { fg: "text-[#E0244D]", bg: "bg-[#FDEBF0]" },
  blue: { fg: "text-[#0066DB]", bg: "bg-[#EAF3FF]" },
  strength: { fg: "text-[#E06500]", bg: "bg-[#FFF2E6]" },
  nutrition: { fg: "text-[#157A34]", bg: "bg-[#E9F8EE]" },
  sleep: { fg: "text-[#5856D6]", bg: "bg-[#EEF0FF]" },
  neutral: { fg: "text-[#5A5A60]", bg: "bg-[#EFEFF4]" },
  destructive: { fg: "text-[#D7261E]", bg: "bg-[#FDECEC]" },
} as const satisfies Record<string, IconTone>;

interface SettingsRowProps {
  icon: ReactNode;
  tone: IconTone;
  label: string;
  trailing?: string;
  destructive?: boolean;
  expanded?: boolean;
  onClick?: () => void;
}

function SettingsRow({
  icon,
  tone,
  label,
  trailing,
  destructive = false,
  expanded,
  onClick,
}: SettingsRowProps) {
  const content = (
    <>
      <span
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] ${tone.bg} ${tone.fg}`}
      >
        {icon}
      </span>
      <span
        className={`min-w-0 flex-1 truncate text-left text-[13px] font-medium ${
          destructive ? "text-[#D7261E]" : "text-text-primary"
        }`}
      >
        {label}
      </span>
      {trailing && (
        <span className="shrink-0 text-[11.5px] text-text-muted tabular-nums">{trailing}</span>
      )}
      {onClick && <ChevronRightIcon className="h-3.5 w-3.5 shrink-0 text-text-muted" />}
    </>
  );
  const rowClass =
    "flex w-full items-center gap-3 border-b border-border-hairline px-3 py-2.5 last:border-b-0";

  if (!onClick) {
    return <div className={rowClass}>{content}</div>;
  }
  return (
    <button
      type="button"
      aria-expanded={expanded}
      onClick={onClick}
      className={`${rowClass} hover:bg-surface-subtle`}
    >
      {content}
    </button>
  );
}

function summarizeWeek(days: DayPlanItem[]) {
  const trainingDays = days.filter((day) => day.sessionType !== "rest");
  return {
    completed: trainingDays.filter((day) => day.status === "completed").length,
    planned: trainingDays.length,
    minutes: trainingDays.reduce((total, day) => total + day.durationMin, 0),
    restDays: days.length - trainingDays.length,
  };
}

function WeeklySummaryDetail({ days }: { days: DayPlanItem[] }) {
  const summary = summarizeWeek(days);
  return (
    <div className="mx-3 mb-3 space-y-2 rounded-[14px] bg-surface-subtle p-3">
      <p className="text-[12.5px] font-bold text-text-primary">Semana del 30 nov al 6 dic</p>
      <dl className="grid grid-cols-3 gap-2 text-[11px]">
        <div>
          <dt className="text-text-muted">Sesiones</dt>
          <dd className="font-semibold text-text-primary tabular-nums">
            {summary.completed} de {summary.planned}
          </dd>
        </div>
        <div>
          <dt className="text-text-muted">Tiempo</dt>
          <dd className="font-semibold text-text-primary tabular-nums">
            {formatNumberEs(summary.minutes)} min
          </dd>
        </div>
        <div>
          <dt className="text-text-muted">Descanso</dt>
          <dd className="font-semibold text-text-primary tabular-nums">
            {summary.restDays} {summary.restDays === 1 ? "día" : "días"}
          </dd>
        </div>
      </dl>
      <p className="text-[10.5px] text-text-muted">{MOBILE_AI_NOTICE}</p>
    </div>
  );
}

export function ProfileHubOverlay() {
  const { state, setOverlay, setActiveTab } = useMockStore();
  const { profile, activeScenarioId } = state;
  const [openDetail, setOpenDetail] = useState<DetailId | null>(null);

  const toggleDetail = (detail: DetailId) => {
    setOpenDetail((current) => (current === detail ? null : detail));
  };

  return (
    <div className="space-y-4" data-testid="profile-hub">
      <OverlayTopBar backLabel="Resumen" title="Perfil y ajustes" onBack={() => setOverlay(null)} />

      <section
        aria-label="Atleta"
        className="flex items-center gap-3 rounded-[22px] border border-border-hairline bg-surface-card p-4"
      >
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-domain-running-ink text-[15px] font-bold text-white">
          {profile.initials}
        </div>
        <div className="min-w-0 space-y-1">
          <p className="text-[16px] font-bold text-text-primary">{profile.shortName}</p>
          <p className="truncate text-[12px] text-text-secondary">
            {SCENARIO_EMAILS[activeScenarioId]}
          </p>
          <span className="inline-block rounded-full bg-[#EAF3FF] px-2.5 py-0.5 text-[11px] font-semibold text-domain-running-ink">
            {FOCUS_PILL_LABELS[profile.focus]}
          </span>
        </div>
      </section>

      <SettingsGroup title="Salud y conexiones">
        <SettingsRow
          icon={<HeartIcon />}
          tone={TONES.hr}
          label="Apple Salud / Dispositivos"
          trailing="Conectado"
        />
        <SettingsRow
          icon={<CalendarIcon />}
          tone={TONES.blue}
          label="Google Calendar"
          trailing="Activo · 2 eventos hoy"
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
          trailing={`Definición · ${formatNumberEs(profile.nutrition.kcalTarget)} kcal`}
          onClick={() => setActiveTab("nutricion")}
        />
        <SettingsRow
          icon={<BarChartIcon />}
          tone={TONES.sleep}
          label="Resumen semanal"
          trailing="Ver semana"
          expanded={openDetail === "weekly"}
          onClick={() => toggleDetail("weekly")}
        />
        {openDetail === "weekly" && <WeeklySummaryDetail days={profile.week1Days} />}
      </SettingsGroup>

      <SettingsGroup title="Preferencias">
        <SettingsRow
          icon={<RulerIcon />}
          tone={TONES.neutral}
          label="Unidades"
          trailing="Métrico · km, kg, kcal"
        />
        <SettingsRow
          icon={<BellIcon />}
          tone={TONES.sleep}
          label="Notificaciones"
          trailing="07:30 Briefing"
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
          expanded={openDetail === "export"}
          onClick={() => toggleDetail("export")}
        />
        {openDetail === "export" && (
          <InlineNotice>
            En esta demo no se genera ningún archivo. {SESSION_ONLY_NOTICE}
          </InlineNotice>
        )}
        <SettingsRow
          icon={<ShieldCheckIcon />}
          tone={TONES.neutral}
          label="Política de privacidad y términos"
          expanded={openDetail === "privacy"}
          onClick={() => toggleDetail("privacy")}
        />
        {openDetail === "privacy" && (
          <InlineNotice>
            Interactúas con un sistema de IA (art. 50 del Reglamento europeo de IA). DailyFitness
            ofrece orientación deportiva, no es un producto sanitario ni sustituye el consejo
            médico. Tus datos se tratan conforme al RGPD y no se envía ningún identificador personal
            al modelo de IA.
          </InlineNotice>
        )}
        <SettingsRow
          icon={<TrashIcon />}
          tone={TONES.destructive}
          label="Eliminar cuenta"
          destructive
          expanded={openDetail === "delete"}
          onClick={() => toggleDetail("delete")}
        />
        {openDetail === "delete" && (
          <InlineNotice>
            Los perfiles de demostración están protegidos y no se pueden eliminar. No se ha borrado
            ningún dato.
          </InlineNotice>
        )}
      </SettingsGroup>

      <div className="space-y-2 pb-2 text-center">
        <button
          type="button"
          aria-expanded={openDetail === "logout"}
          onClick={() => toggleDetail("logout")}
          className="w-full rounded-[22px] border border-border-hairline bg-surface-card py-3 text-[13px] font-semibold text-[#D7261E] hover:bg-surface-subtle"
        >
          Cerrar sesión
        </button>
        {openDetail === "logout" && (
          <p className="text-[11.5px] text-text-secondary">
            En la demo la sesión no se cierra. Usa «Reiniciar sesión» para volver al estado inicial.
          </p>
        )}
        <p className="text-[11px] text-text-muted">DailyFitness v1.0</p>
      </div>
    </div>
  );
}
