import type { ProfileSummary } from "../api/client";

export type NavView = "resumen" | "salud" | "entreno" | "gimnasio";
export type AppMode = "demo" | "live";

interface SidebarProps {
  activeView: NavView;
  onSelectView: (view: NavView) => void;
  profiles: ProfileSummary[];
  activeProfileId: string;
  onSelectProfile: (userId: string) => void;
  mode: AppMode;
  onSelectMode: (mode: AppMode) => void;
  hasByokKey: boolean;
}

const NAV_ITEMS: Array<{ id: NavView; label: string; subtitle: string }> = [
  { id: "resumen", label: "Resumen", subtitle: "Fitness Score y Coach" },
  { id: "salud", label: "Salud y Biometría", subtitle: "Sueño, VHR y FC" },
  { id: "entreno", label: "Entreno y Nutrición", subtitle: "Carga ACWR y Macros" },
  { id: "gimnasio", label: "Gimnasio en vivo", subtitle: "Series, peso y sRPE" },
];

export function Sidebar({
  activeView,
  onSelectView,
  profiles,
  activeProfileId,
  onSelectProfile,
  mode,
  onSelectMode,
  hasByokKey,
}: SidebarProps) {
  return (
    <aside className="w-full shrink-0 border-b border-border-hairline bg-surface-card p-5 lg:min-h-screen lg:w-64 lg:border-r lg:border-b-0">
      <div className="mb-6">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-domain-running-ink text-sm font-bold text-white"
          >
            DF
          </span>
          <div>
            <p className="text-base font-semibold tracking-tight text-text-primary">DailyFitness</p>
            <p className="text-xs text-text-muted">Web MVP · Light Mode</p>
          </div>
        </div>
      </div>

      <nav aria-label="Navegación principal" className="mb-6 space-y-1.5">
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              className={`w-full rounded-2xl px-3.5 py-2.5 text-left transition-colors ${
                isActive
                  ? "bg-surface-subtle text-domain-running-ink"
                  : "text-text-primary hover:bg-surface-subtle/60"
              }`}
            >
              <span className="block text-sm font-semibold">{item.label}</span>
              <span className="block text-xs text-text-secondary">{item.subtitle}</span>
            </button>
          );
        })}
      </nav>

      <div className="mb-6 border-t border-border-hairline pt-5">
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
            Live (BYOK)
          </button>
        </div>
        <p className="mt-2 text-xs text-text-muted">
          {mode === "demo"
            ? "Snapshot precalculado (< 200 ms)."
            : hasByokKey
              ? "Clave BYOK activa solo en RAM."
              : "Requiere API key efímera en RAM."}
        </p>
      </div>
    </aside>
  );
}
