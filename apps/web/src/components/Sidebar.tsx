import { useState } from "react";
import type { ProfileSummary } from "../api/client";

export type NavView =
  | "resumen"
  | "briefing"
  | "coach"
  | "salud"
  | "entreno"
  | "calendario"
  | "carreras"
  | "gimnasio"
  | "nutricion"
  | "historial"
  | "perfil";
export type AppMode = "demo" | "live";

interface SidebarProps {
  activeView: NavView;
  onSelectView: (view: NavView) => void;
  profiles: ProfileSummary[];
  activeProfileId: string;
  onSelectProfile: (userId: string) => void;
  /** Only where live prescriptions are enabled (local). */
  live?: { mode: AppMode; onSelectMode: (mode: AppMode) => void; hasByokKey: boolean };
}

// Only screens that exist are listed; each new one joins its group.
const NAV_GROUPS: Array<{ title: string; items: Array<{ id: NavView; label: string }> }> = [
  {
    title: "Principal",
    items: [
      { id: "resumen", label: "Resumen" },
      { id: "salud", label: "Salud" },
      { id: "entreno", label: "Entreno" },
      { id: "calendario", label: "Calendario" },
      { id: "carreras", label: "Carreras" },
      { id: "nutricion", label: "Nutrición" },
    ],
  },
  {
    title: "Explorar",
    items: [
      { id: "briefing", label: "Daily Briefing" },
      { id: "historial", label: "Historial" },
      { id: "gimnasio", label: "Gimnasio en vivo" },
      { id: "coach", label: "Coach IA" },
    ],
  },
  { title: "Ajustes", items: [{ id: "perfil", label: "Perfil y conexiones" }] },
];

export function Sidebar({
  activeView,
  onSelectView,
  profiles,
  activeProfileId,
  onSelectProfile,
  live,
}: SidebarProps) {
  // Below `lg` the menu is folded so the screen content comes first.
  const [isOpen, setIsOpen] = useState(false);

  return (
    <aside className="flex w-full shrink-0 flex-col border-b border-border-hairline bg-surface-card p-4 lg:sticky lg:top-0 lg:h-screen lg:w-60 lg:overflow-y-auto lg:border-r lg:border-b-0">
      <div className="flex items-center gap-2.5 px-2 lg:mb-6">
        <span
          aria-hidden="true"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-text-primary text-sm font-bold text-white"
        >
          DF
        </span>
        <p className="text-lg font-semibold tracking-tight text-text-primary">DailyFitness</p>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls="sidebar-menu"
          onClick={() => setIsOpen(!isOpen)}
          className="ml-auto rounded-xl bg-surface-subtle px-4 py-2 text-sm font-semibold lg:hidden"
        >
          Menú
        </button>
      </div>

      <div
        id="sidebar-menu"
        className={`${isOpen ? "flex" : "hidden"} mt-5 flex-1 flex-col lg:mt-0 lg:flex`}
      >
        <nav aria-label="Navegación principal" className="mb-6 space-y-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wide text-text-muted">
                {group.title}
              </p>
              {group.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-current={activeView === item.id ? "page" : undefined}
                  onClick={() => {
                    setIsOpen(false);
                    onSelectView(item.id);
                  }}
                  className={`mb-1 block w-full rounded-xl px-3 py-2.5 text-left text-sm transition-colors ${
                    activeView === item.id
                      ? "bg-domain-running/10 font-semibold text-domain-running-ink"
                      : "text-text-primary hover:bg-surface-subtle"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="mt-auto mb-5 border-t border-border-hairline pt-5">
          <label
            htmlFor="profile-selector"
            className="mb-2 block text-xs font-semibold uppercase tracking-wide text-text-muted"
          >
            Perfil fisiológico
          </label>
          <select
            id="profile-selector"
            value={activeProfileId}
            onChange={(e) => onSelectProfile(e.target.value)}
            className="w-full rounded-xl border border-border-hairline bg-surface-subtle px-3 py-2 text-sm font-medium text-text-primary focus:border-domain-running-ink focus:outline-none"
          >
            {profiles.map((profile) => (
              <option key={profile.user_id} value={profile.user_id}>
                {profile.display_label} ({profile.user_id})
              </option>
            ))}
          </select>
        </div>

        {live && <LiveModeSwitch {...live} />}
      </div>
    </aside>
  );
}

function LiveModeSwitch({ mode, onSelectMode, hasByokKey }: NonNullable<SidebarProps["live"]>) {
  return (
    <div className="border-t border-border-hairline pt-5">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-muted">
        Motor Coach IA
      </p>
      <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-surface-subtle p-1">
        <button
          type="button"
          onClick={() => onSelectMode("demo")}
          className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
            mode === "demo"
              ? "bg-surface-card text-text-primary shadow-xs"
              : "text-text-secondary hover:text-text-primary"
          }`}
        >
          Demo
        </button>
        <button
          type="button"
          onClick={() => onSelectMode("live")}
          className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
            mode === "live"
              ? "bg-domain-running-ink text-white shadow-xs"
              : "text-text-secondary hover:text-text-primary"
          }`}
        >
          Live
        </button>
      </div>
      <p className="mt-2 text-xs text-text-muted">
        {mode === "demo"
          ? "Snapshot precalculado (< 200 ms)."
          : hasByokKey
            ? "Clave activa solo en RAM."
            : "Modelo local o API key efímera en RAM."}
      </p>
    </div>
  );
}
