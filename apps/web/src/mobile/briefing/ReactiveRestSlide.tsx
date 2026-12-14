import { REACTIVE_REST_TITLE } from "../data";
import type { ScenarioProfile } from "../types";
import { LeafIcon, RunIcon } from "./briefingIcons";
import { formatKcal } from "./briefingModel";

const CARD =
  "rounded-[22px] border border-[#3C3C43]/[0.09] bg-white p-4 shadow-[0_2px_10px_rgba(28,28,30,0.045),0_1px_2px_rgba(28,28,30,0.03)]";

export function ReactiveRestSlide({ profile }: { profile: ScenarioProfile }) {
  const { nutrition, briefing } = profile;
  const nextSession = profile.week1Days.find((day) => day.status === "planned");

  return (
    <div className="space-y-3" data-testid="reactive-rest-slide">
      <div>
        <span className="inline-block rounded-full bg-[#E6F7EC] px-3 py-1 text-[10.5px] font-semibold uppercase tracking-[0.03em] text-[#157A34]">
          RECUPERACIÓN · DESCANSO
        </span>
        <h2
          data-testid="reactive-rest-title"
          className="mt-1.5 text-[28px] font-bold leading-[1.12] tracking-[-0.02em] text-[#1C1C1E]"
        >
          {REACTIVE_REST_TITLE}
        </h2>
        <p className="mt-1 text-[13.5px] font-medium leading-snug text-[#5A5A60]">
          Hoy pasas a descanso total: las calorías y los carbohidratos se han recalculado sin
          entrenamiento. El cambio no se guarda y puedes deshacerlo.
        </p>
      </div>

      <section className={`${CARD} space-y-3`} data-testid="reactive-rest-nutrition">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <LeafIcon color="#24A148" />
            <h3 className="text-[15px] font-semibold text-[#157A34]">Presupuesto recalculado</h3>
          </div>
          <span className="rounded-full bg-[#E6F7EC] px-2.5 py-0.5 text-[11px] font-semibold text-[#157A34]">
            Base de descanso
          </span>
        </div>

        <div className="space-y-1.5">
          <p className="text-[12px] font-medium text-[#5A5A60]">
            Nutrición base (sin extra de entreno)
          </p>
          <p className="text-[24px] font-bold tabular-nums text-[#1C1C1E]">
            {formatKcal(nutrition.kcalTarget)} kcal
          </p>
          <p className="text-[12.5px] font-semibold tabular-nums">
            <span className="text-[#C81E1E]">{nutrition.proteinG} g P</span>
            <span className="mx-1.5 text-[#8E8E93]">·</span>
            <span className="text-[#157A34]">{nutrition.carbsG} g CH</span>
            <span className="mx-1.5 text-[#8E8E93]">·</span>
            <span className="text-[#B45309]">{nutrition.fatG} g G</span>
          </p>
          {nutrition.redsFloorTriggered && (
            <p className="text-[11px] font-medium text-[#5A5A60]">
              Meta elevada al mínimo de energía disponible.
            </p>
          )}
        </div>

        <div className="h-px bg-[#E5E5EA]" />

        <p className="text-[12px] font-medium text-[#5A5A60]">
          Día de descanso: sin combustible de entreno.
        </p>
      </section>

      <section className={`${CARD} space-y-2.5`}>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[14.5px] font-semibold text-[#1C1C1E]">Sesión pospuesta</h3>
          <span className="text-[12px] font-medium text-[#5A5A60]">Reversible</span>
        </div>
        <p className="text-[13px] font-medium text-[#5A5A60] line-through">
          {briefing.proposedTitle}
        </p>
        {nextSession && (
          <div className="flex items-center gap-3 border-t border-[#E5E5EA] pt-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[#EAF3FF]">
              <RunIcon color="#007AFF" size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13.5px] font-bold text-[#1C1C1E]">{nextSession.title}</p>
              <p className="truncate text-[11.5px] font-medium text-[#5A5A60]">
                Próxima · {nextSession.dateLabel}
              </p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
