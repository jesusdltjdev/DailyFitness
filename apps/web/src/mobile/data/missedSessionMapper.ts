import type {
  Weekday as ApiWeekday,
  DropReason,
  PlannedSessionKind,
  ReplaceMissed,
  ReplacementSession,
} from "../../api/client";
import {
  type DailyBriefingState,
  type DayPlanItem,
  type DiscardedMissedSessionDetail,
  type MissedSessionAdjustment,
  type ReallocatedMissedSessionDetail,
  type SessionType,
  WEEKDAY_NAMES,
  type WeekdayKey,
} from "../types";
import type { ReplaceMissedSessionInput } from "./PhoneDataSource";

const WEEKDAY_FROM_API: Record<ApiWeekday, WeekdayKey> = {
  monday: "L",
  tuesday: "M",
  wednesday: "X",
  thursday: "J",
  friday: "V",
  saturday: "S",
  sunday: "D",
};

export const DROP_REASON_COPY: Record<DropReason, string> = {
  volume_cap:
    "Límite de volumen semanal alcanzado; no se añade carga extra para evitar sobrecarga.",
  hard_spacing:
    "No hay hueco con suficiente separación entre sesiones exigentes; evitamos encadenar dos días duros.",
  safety_veto:
    "Los días disponibles restantes tienen veto de seguridad activo; se prioriza tu recuperación.",
  no_free_slot:
    "No queda ningún día libre en tu disponibilidad de esta semana sin doblar sesiones.",
};

export function mapDropReasonToSpanish(reason: DropReason | null): string {
  if (!reason) return DROP_REASON_COPY.no_free_slot;
  return DROP_REASON_COPY[reason];
}

function mapPlannedKindToSessionType(kind: PlannedSessionKind): SessionType {
  switch (kind) {
    case "rest":
      return "rest";
    case "strength":
      return "strength";
    case "double_run_strength":
      return "hybrid";
    case "easy_run":
    case "quality_run":
    case "interval_run":
    case "long_run":
      return "run";
  }
}

export function formatReplacementSessionTitle(session: ReplacementSession): string {
  const minutes = Math.round(session.minutes ?? 0);
  const durationSuffix = minutes > 0 ? ` · ${minutes} min` : "";

  switch (session.kind) {
    case "easy_run":
      return `Rodaje suave Z2${durationSuffix}`;
    case "quality_run":
      return `Sesión de calidad${durationSuffix}`;
    case "interval_run":
      return `Series de calidad${durationSuffix}`;
    case "long_run":
      return `Tirada larga Z2${durationSuffix}`;
    case "double_run_strength":
      return `Sesión doble · Running y fuerza${durationSuffix}`;
    case "strength":
      return `Fuerza en gimnasio${durationSuffix}`;
    case "rest":
      return "Descanso programado";
  }
}

export function mapApiReplaceMissedToAdjustment(
  response: ReplaceMissed,
  input: ReplaceMissedSessionInput,
): MissedSessionAdjustment {
  const missedDayKey = WEEKDAY_FROM_API[response.missed.weekday];
  const missedDayLabel = WEEKDAY_NAMES[missedDayKey];
  const missedDayLower = missedDayLabel.toLowerCase();
  const missedSessionTitle = formatReplacementSessionTitle(response.missed);

  if (response.action === "moved" && response.new_day !== null) {
    const targetDayKey = WEEKDAY_FROM_API[response.new_day];
    const targetDayLabel = WEEKDAY_NAMES[targetDayKey];
    const targetDayLower = targetDayLabel.toLowerCase();
    const isTargetToday = input.week1Days.some(
      (day) => day.dayKey === targetDayKey && day.status === "today",
    );
    const movedSession =
      response.sessions.find((session) => session.weekday === response.new_day) ?? response.missed;
    const movedTitle = formatReplacementSessionTitle(movedSession);
    const reallocatedSummary = isTargetToday
      ? `${movedTitle} pasa a hoy`
      : `${movedTitle} pasa al ${targetDayLower}`;

    const detail: ReallocatedMissedSessionDetail = {
      outcome: "reallocated",
      missedDayKey,
      missedDayLabel,
      missedSessionTitle,
      targetDayKey,
      targetDayLabel,
      reallocatedTitle: movedTitle,
      reallocatedSummary,
      gymUntouchedNote: "Tu rutina de gimnasio no cambia.",
      manualMoveLaterNote:
        "El reajuste ya está aplicado en tu semana. Más adelante podrás mover sesiones a mano en Plan sin avisos.",
    };

    const nextWeek1Days: DayPlanItem[] = input.week1Days.map((day) => {
      if (day.dayKey === missedDayKey) {
        return {
          ...day,
          status: "missed",
          sessionType: mapPlannedKindToSessionType(response.missed.kind),
          title: "Sesión no realizada",
          subtitle: `Reubicada al ${targetDayLower} sin acumular volumen`,
          durationMin: 0,
        };
      }
      if (day.dayKey === targetDayKey) {
        return {
          ...day,
          status: "reallocated",
          sessionType: mapPlannedKindToSessionType(movedSession.kind),
          title: movedTitle,
          subtitle: `Reubicada del ${missedDayLower} · Sin acumular volumen`,
          durationMin: Math.round(movedSession.minutes ?? 0),
          reallocatedFrom: missedDayKey,
        };
      }
      return { ...day };
    });

    const nextBriefing: DailyBriefingState = {
      ...structuredClone(input.briefing),
      badgeLabel: "Semana reajustada",
      headline: "Reubicamos tu sesión sin acumular carga",
      proposedTitle: movedTitle,
      affectedDetail: `Sesión perdida del ${missedDayLower} reubicada al ${targetDayLower} · Gimnasio sin cambios`,
      missedSessionAdjustment: detail,
    };

    return {
      week1Days: nextWeek1Days,
      briefing: nextBriefing,
      detail,
    };
  }

  const dropReason: DropReason = response.reason ?? "no_free_slot";
  const detail: DiscardedMissedSessionDetail = {
    outcome: "discarded",
    dropReason,
    missedDayKey,
    missedDayLabel,
    missedSessionTitle,
    noCompensationReason: mapDropReasonToSpanish(dropReason),
    gymUntouchedNote: "Tu rutina de gimnasio no cambia.",
    manualMoveLaterNote:
      "Tu semana sigue sin cambios en Plan. Más adelante podrás reorganizar sesiones a mano sin avisos.",
  };

  const nextWeek1Days: DayPlanItem[] = input.week1Days.map((day) => {
    if (day.dayKey === missedDayKey) {
      return {
        ...day,
        status: "missed",
        sessionType: mapPlannedKindToSessionType(response.missed.kind),
        title: "Sesión no realizada",
        subtitle: "Descartada sin acumular volumen",
        durationMin: 0,
      };
    }
    return { ...day };
  });

  const nextBriefing: DailyBriefingState = {
    ...structuredClone(input.briefing),
    badgeLabel: "Sesión descartada",
    headline: "Descartada, no se acumula",
    affectedDetail: `Sesión del ${missedDayLower} descartada sin compensar volumen`,
    missedSessionAdjustment: detail,
  };

  return {
    week1Days: nextWeek1Days,
    briefing: nextBriefing,
    detail,
  };
}
