import { type ReactNode, useState } from "react";
import { useMockStore } from "../MockStoreContext";
import { ChevronRightIcon } from "../tabs/tabShared";
import {
  CheckGlyph,
  InlineNotice,
  SettingsCard,
  SettingsNavBar,
  TONES,
  ToggleSwitch,
} from "./profileShared";
import { CalendarIcon, HeartSolidIcon, InfoCircleIcon, TriangleSolidIcon } from "./settingsIcons";

const HEALTH_PERMISSIONS = [
  "Sueño y VHR",
  "Carreras y actividad",
  "Nutrición y macros",
  "Peso y composición",
] as const;

type ConnectionFeedback = "permissions" | "garmin" | "sync" | null;

const FEEDBACK_COPY: Record<Exclude<ConnectionFeedback, null>, string> = {
  permissions:
    "Las 4 categorías están activas. Los permisos se gestionan desde Apple Salud en el iPhone.",
  garmin: "Garmin Connect no se conecta en la demo local. Ningún dato sale de esta sesión.",
  sync: "Sincronización completa simulada: los datos de hoy ya estaban al día.",
};

function LargeTile({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] ${className}`}
    >
      {children}
    </span>
  );
}

export function HealthConnectionsDetail() {
  const { state, setOverlay, updateSettingsPrefs } = useMockStore();
  const { calendarSync } = state.settingsPrefs;
  const [feedback, setFeedback] = useState<ConnectionFeedback>(null);

  return (
    <div className="space-y-4 pb-2" data-testid="health-connections-detail">
      <SettingsNavBar
        backLabel="Ajustes"
        backAriaLabel="Volver a Perfil y ajustes"
        title="Conexiones"
        onBack={() => setOverlay("perfil")}
      />

      <SettingsCard label="Apple Salud" className="space-y-3">
        <div className="flex items-center gap-3">
          <LargeTile className="bg-[#FDEBF0] text-[#E0244D]">
            <HeartSolidIcon />
          </LargeTile>
          <div className="min-w-0 flex-1">
            <h2 className="text-[16px] font-bold text-text-primary">Apple Salud</h2>
            <p className="text-[12.5px] text-[#5A5A60]">Última lectura: hoy 07:14</p>
          </div>
          <span className="rounded-full bg-[#E9F8EE] px-3 py-1 text-[12px] font-semibold text-[#157A34]">
            Conectado
          </span>
        </div>
        <ul className="grid grid-cols-2 gap-x-3 gap-y-2.5 border-y border-[#E5E5EA] py-3">
          {HEALTH_PERMISSIONS.map((permission) => (
            <li
              key={permission}
              className="flex items-center gap-2 text-[13px] font-medium text-text-primary"
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E9F8EE] text-[#157A34]">
                <CheckGlyph className="h-3 w-3" />
              </span>
              {permission}
            </li>
          ))}
        </ul>
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => setFeedback("permissions")}
            className="flex w-full items-center justify-between text-left"
          >
            <span className="text-[15px] font-semibold text-[#0066DB]">Gestionar permisos</span>
            <span className="flex items-center gap-0.5 text-[13px] font-semibold text-[#157A34]">
              4 activas
              <ChevronRightIcon className="h-3 w-3" />
            </span>
          </button>
          <p className="text-[11.5px] text-[#6C6C72]">
            En Android: permite historial (&gt;30 días) en Health Connect
          </p>
        </div>
      </SettingsCard>

      <SettingsCard label="Garmin Connect" className="space-y-3">
        <div className="flex items-center gap-3">
          <LargeTile className="bg-[#EAF3FF] text-[#0066DB]">
            <TriangleSolidIcon />
          </LargeTile>
          <div className="min-w-0 flex-1">
            <h2 className="text-[16px] font-bold text-text-primary">Garmin Connect</h2>
            <p className="text-[12.5px] text-[#5A5A60]">Reloj y recuperación directa</p>
          </div>
          <span className="rounded-full bg-[#EFEFF4] px-3 py-1 text-[12px] font-semibold text-[#5A5A60]">
            Opcional
          </span>
        </div>
        <div className="space-y-1">
          <p className="text-[14px] leading-snug text-text-primary">
            Importa sueño, VHR y sesiones directamente desde tu cuenta Garmin.
          </p>
          <p className="text-[11.5px] leading-snug text-[#6C6C72]">
            Garmin no envía VHR ni recuperación a Apple Salud; conéctalo aquí si usas reloj Garmin.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setFeedback("garmin")}
          className="w-full rounded-[14px] bg-[#EAF3FF] py-3 text-[15px] font-semibold text-[#0066DB] hover:opacity-90"
        >
          Conectar Garmin
        </button>
      </SettingsCard>

      <SettingsCard label="Google Calendar" className="space-y-2.5">
        <div className="flex items-center gap-3">
          <LargeTile className={`${TONES.blue.bg} ${TONES.blue.fg}`}>
            <CalendarIcon />
          </LargeTile>
          <div className="min-w-0 flex-1">
            <h2 className="text-[16px] font-bold text-text-primary">Google Calendar</h2>
            <p
              className={`text-[12.5px] font-medium ${calendarSync ? "text-[#157A34]" : "text-[#6C6C72]"}`}
            >
              {calendarSync ? "Activo · 2 eventos hoy" : "Desactivado"}
            </p>
          </div>
          <ToggleSwitch
            label="Sincronizar Google Calendar"
            checked={calendarSync}
            onChange={(checked) => updateSettingsPrefs({ calendarSync: checked })}
          />
        </div>
        <p className="text-[13px] leading-snug text-[#5A5A60]">
          Muestra tus eventos del día en el resumen matutino y en Resumen.
        </p>
      </SettingsCard>

      <SettingsCard label="Sincronización" className="space-y-3">
        <h2 className="text-[16px] font-bold text-text-primary">Sincronización</h2>
        <dl className="divide-y divide-[#E5E5EA] text-[13.5px]">
          <div className="flex items-center justify-between pb-2.5">
            <dt className="text-[#5A5A60]">Sincronización en segundo plano</dt>
            <dd className="flex items-center gap-1.5 font-semibold text-[#157A34]">
              <span className="h-2 w-2 rounded-full bg-[#24A148]" />
              Activa
            </dd>
          </div>
          <div className="flex items-center justify-between pt-2.5">
            <dt className="text-[#5A5A60]">Última carga completa</dt>
            <dd className="font-semibold text-text-primary">Hoy, 07:14</dd>
          </div>
        </dl>
        <button
          type="button"
          onClick={() => setFeedback("sync")}
          className="w-full rounded-[14px] bg-[#F5F5F9] py-3 text-[15px] font-semibold text-[#0066DB] hover:opacity-90"
        >
          Forzar sincronización completa
        </button>
      </SettingsCard>

      {feedback && <InlineNotice>{FEEDBACK_COPY[feedback]}</InlineNotice>}

      <aside
        aria-label="Ayuda con datos de salud"
        className="space-y-1.5 rounded-[22px] border border-[#CFE2FB] bg-[#EEF5FE] px-4 py-3.5"
      >
        <p className="flex items-center gap-2 text-[14.5px] font-semibold text-[#0066DB]">
          <InfoCircleIcon />
          ¿No aparecen tus datos de salud?
        </p>
        <p className="text-[13px] leading-snug text-text-primary">
          Abre Ajustes del iPhone › Privacidad y seguridad › Salud › DailyFitness y activa todas las
          categorías. En Android: Health Connect › Permisos de apps › DailyFitness.
        </p>
      </aside>
    </div>
  );
}
