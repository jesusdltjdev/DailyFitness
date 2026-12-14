import { REACTIVE_REST_TITLE } from "../data";
import type { ScenarioProfile } from "../types";
import { LeafIcon, RunIcon } from "./briefingIcons";
import { formatKcal } from "./briefingModel";

const CARD =
  "rounded-[22px] border border-border-hairline bg-surface-card p-3 shadow-[0_2px_10px_rgba(28,28,30,0.045),0_1px_2px_rgba(28,28,30,0.03)]";

export function ReactiveRestSlide({ profile }: { profile: ScenarioProfile }) {
  const { nutrition, briefing } = profile;
  const nextSession = profile.week1Days.find((day) => day.status === "planned");

  return (
    <div className="space-y-2.5" data-testid="reactive-rest-slide">
      <div>
        <span className="inline-block rounded-full bg-domain-nutrition/12 px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.03em] text-domain-nutrition-ink">
          RECUPERACIÓN · DESCANSO
        </span>
        <h2
          data-testid="reactive-rest-title"
          className="mt-1 text-[24px] font-bold leading-[1.15] tracking-[-0.02em] text-text-primary"
        >
          {REACTIVE_REST_TITLE}
        </h2>
        <p className="mt-0.5 text-[12.5px] font-medium leading-snug text-text-secondary">
          Hoy pasas a descanso total: las calorías y los carbohidratos se han recalculado sin
          entrenamiento. El cambio no se guarda y puedes deshacerlo.
        </p>
      </div>

      <section className={`${CARD} space-y-2`} data-testid="reactive-rest-nutrition">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <LeafIcon color="#24A148" />
            <h3 className="text-[14px] font-semibold text-domain-nutrition-ink">
              Presupuesto recalculado
            </h3>
          </div>
          <span className="rounded-full bg-domain-nutrition/12 px-2.5 py-0.5 text-[10.5px] font-semibold text-domain-nutrition-ink">
            Base de descanso
          </span>
        </div>

        <div className="space-y-1">
          <p className="text-[11.5px] font-medium text-text-secondary">
            Nutrición base (sin extra de entreno)
          </p>
          <p className="text-[22px] font-bold tabular-nums text-text-primary">
            {formatKcal(nutrition.kcalTarget)} kcal
          </p>
          <p className="text-[12px] font-semibold tabular-nums">
            <span className="text-macro-protein">{nutrition.proteinG} g P</span>
            <span className="mx-1.5 text-text-muted">·</span>
            <span className="text-macro-carbs">{nutrition.carbsG} g CH</span>
            <span className="mx-1.5 text-text-muted">·</span>
            <span className="text-macro-fat-ink">{nutrition.fatG} g G</span>
          </p>
          {nutrition.redsFloorTriggered && (
            <p className="text-[11px] font-medium text-text-secondary">
              Meta elevada al mínimo de energía disponible.
            </p>
          )}
        </div>

        <div className="h-px bg-border-hairline" />

        <p className="text-[11.5px] font-medium text-text-secondary">
          Día de descanso: sin combustible de entreno.
        </p>
      </section>

      <section className={`${CARD} space-y-2`}>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[14px] font-semibold text-text-primary">Sesión pospuesta</h3>
          <span className="text-[11.5px] font-medium text-text-secondary">Reversible</span>
        </div>
        <p className="text-[12.5px] font-medium text-text-secondary line-through">
          {briefing.proposedTitle}
        </p>
        {nextSession && (
          <div className="flex items-center gap-2.5 border-t border-border-hairline pt-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[12px] bg-domain-running/10">
              <RunIcon color="#007AFF" size={17} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-bold text-text-primary">
                {nextSession.title}
              </p>
              <p className="truncate text-[11px] font-medium text-text-secondary">
                Próxima · {nextSession.dateLabel}
              </p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
