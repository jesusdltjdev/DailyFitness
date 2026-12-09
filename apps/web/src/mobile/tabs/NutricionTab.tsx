import { useMockStore } from "../MockStoreContext";
import { MOBILE_AI_NOTICE } from "../types";
import { formatNumberEs, ProfileAvatarButton } from "./tabShared";

function MacroProgressRow({
  label,
  grams,
  percent,
  color,
  textColor,
}: {
  label: string;
  grams: number;
  percent: number;
  color: string;
  textColor: string;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[12px]">
        <span className="font-semibold" style={{ color: textColor }}>
          {label}
        </span>
        <span className="tabular-nums font-bold text-text-primary">
          {grams} g <span className="font-medium text-text-muted">({Math.round(percent)} %)</span>
        </span>
      </div>
      <div className="h-[7px] w-full overflow-hidden rounded-full bg-surface-subtle">
        <div
          className="h-full rounded-full"
          style={{ width: `${Math.min(100, Math.max(8, percent))}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

export function NutricionTab() {
  const { state, setOverlay } = useMockStore();
  const { profile } = state;
  const { nutrition } = profile;

  const proteinKcal = nutrition.proteinG * 4;
  const carbsKcal = nutrition.carbsG * 4;
  const fatKcal = nutrition.fatG * 9;
  const totalMacroKcal = Math.max(1, proteinKcal + carbsKcal + fatKcal);

  const proteinPct = (proteinKcal / totalMacroKcal) * 100;
  const carbsPct = (carbsKcal / totalMacroKcal) * 100;
  const fatPct = (fatKcal / totalMacroKcal) * 100;
  const extraTrainingKcal = Math.max(0, nutrition.kcalTarget - nutrition.kcalRest);

  return (
    <div className="space-y-3">
      {/* Header */}
      <header className="flex items-start justify-between gap-2 pt-1">
        <div>
          <h1 className="text-[26px] font-bold leading-tight tracking-tight text-text-primary">
            Nutrición
          </h1>
          <p className="text-[11.5px] font-medium text-text-muted">Viernes, 4 dic</p>
        </div>
        <ProfileAvatarButton initials={profile.initials} onClick={() => setOverlay("perfil")} />
      </header>

      {/* Calorie budget & macros card */}
      <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12.5px] font-bold text-domain-nutrition-ink">
            Objetivo energético hoy
          </span>
          <span className="tabular-nums rounded-full bg-[#EAF3FF] px-2.5 py-0.5 text-[11px] font-semibold text-domain-running-ink">
            Hidratación {nutrition.hydrationL}
          </span>
        </div>

        <div className="mt-2 flex items-baseline gap-2">
          <p className="tabular-nums text-[28px] font-bold leading-none tracking-tight text-text-primary">
            {formatNumberEs(nutrition.kcalTarget)} kcal
          </p>
          {extraTrainingKcal > 0 && (
            <span className="tabular-nums rounded-full bg-[#E9F8EE] px-2 py-0.5 text-[10.5px] font-semibold text-domain-nutrition-ink">
              +{formatNumberEs(extraTrainingKcal)} kcal entreno
            </span>
          )}
        </div>

        <p className="tabular-nums mt-1.5 text-[11.5px] text-text-secondary">
          Referencia día de descanso: {formatNumberEs(nutrition.kcalRest)} kcal
        </p>

        {/* Combined macro bar */}
        <div
          className="mt-3 flex h-2.5 w-full gap-1 overflow-hidden rounded-full bg-surface-subtle"
          role="img"
          aria-label="Distribución diaria de macronutrientes"
        >
          <div className="h-full rounded-full bg-[#C41E16]" style={{ width: `${proteinPct}%` }} />
          <div className="h-full rounded-full bg-[#157A34]" style={{ width: `${carbsPct}%` }} />
          <div className="h-full rounded-full bg-[#9A6700]" style={{ width: `${fatPct}%` }} />
        </div>

        {/* Macro progress bars */}
        <div className="mt-3.5 space-y-2.5">
          <MacroProgressRow
            label="Proteína"
            grams={nutrition.proteinG}
            percent={proteinPct}
            color="#C41E16"
            textColor="#C41E16"
          />
          <MacroProgressRow
            label="Carbohidratos"
            grams={nutrition.carbsG}
            percent={carbsPct}
            color="#157A34"
            textColor="#157A34"
          />
          <MacroProgressRow
            label="Grasa"
            grams={nutrition.fatG}
            percent={fatPct}
            color="#9A6700"
            textColor="#9A6700"
          />
        </div>
      </section>

      {/* Training fueling cards */}
      <section className="rounded-[22px] border border-border-hairline bg-surface-card p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[14px] font-bold text-text-primary">Pauta en torno a la sesión</h2>
          <span className="text-[11px] font-medium text-text-muted">Plan {profile.goalLabel}</span>
        </div>

        <div className="rounded-[16px] border border-border-hairline bg-surface-subtle/70 p-3">
          <p className="text-[11.5px] font-bold text-domain-running-ink">Antes de entrenar</p>
          <p className="mt-1 text-[12px] leading-relaxed text-text-secondary">
            {nutrition.preWorkoutNote}
          </p>
        </div>

        <div className="rounded-[16px] border border-border-hairline bg-surface-subtle/70 p-3">
          <p className="text-[11.5px] font-bold text-domain-nutrition-ink">Después de entrenar</p>
          <p className="mt-1 text-[12px] leading-relaxed text-text-secondary">
            {nutrition.postWorkoutNote}
          </p>
        </div>

        <p className="border-t border-border-hairline pt-2 text-[10px] text-text-muted">
          {MOBILE_AI_NOTICE}
        </p>
      </section>
    </div>
  );
}
