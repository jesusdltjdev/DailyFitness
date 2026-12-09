import {
  type DailyBriefingState,
  type DayPlanItem,
  GOAL_LABELS,
  type OnboardingPayload,
  type SessionType,
  WEEKDAY_NAMES,
  WEEKLY_VOLUME_LABELS,
  type WeekdayKey,
  type WeekOutline,
} from "../types";

export const CANONICAL_MOCK_DATE_ISO = "2026-12-04";

export const SPANISH_MONTH_NAMES: readonly string[] = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

export const SPANISH_SHORT_MONTHS: readonly string[] = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
];

const SPANISH_UTC_WEEKDAYS: readonly string[] = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];

const WEEK1_CALENDAR: ReadonlyArray<{
  dayKey: WeekdayKey;
  dayNumber: number;
  dateLabel: string;
}> = [
  { dayKey: "L", dayNumber: 30, dateLabel: "Lun 30 nov" },
  { dayKey: "M", dayNumber: 1, dateLabel: "Mar 1 dic" },
  { dayKey: "X", dayNumber: 2, dateLabel: "Mié 2 dic" },
  { dayKey: "J", dayNumber: 3, dateLabel: "Jue 3 dic" },
  { dayKey: "V", dayNumber: 4, dateLabel: "Vie 4 dic" },
  { dayKey: "S", dayNumber: 5, dateLabel: "Sáb 5 dic" },
  { dayKey: "D", dayNumber: 6, dateLabel: "Dom 6 dic" },
];

export function parseIsoDateParts(
  isoDate: string,
): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

export function toIsoDate(year: number, monthIndex: number, day: number): string {
  const mm = String(monthIndex + 1).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${year}-${mm}-${dd}`;
}

export function formatShortRaceDate(isoDate: string | null): string | null {
  if (!isoDate) return null;
  const parts = parseIsoDateParts(isoDate);
  if (!parts) return isoDate;
  const shortMonth = SPANISH_SHORT_MONTHS[parts.month - 1];
  return `${parts.day} ${shortMonth} ${parts.year}`;
}

export function formatFullRaceDate(isoDate: string): string {
  const parts = parseIsoDateParts(isoDate);
  if (!parts) return isoDate;
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day, 12, 0, 0));
  const weekday = SPANISH_UTC_WEEKDAYS[date.getUTCDay()];
  const shortMonth = SPANISH_SHORT_MONTHS[parts.month - 1];
  return `${weekday}, ${parts.day} ${shortMonth} ${parts.year}`;
}

export function calculateWeeksUntilRace(
  raceDateIso: string,
  referenceIso: string = CANONICAL_MOCK_DATE_ISO,
): number {
  const targetParts = parseIsoDateParts(raceDateIso);
  const refParts = parseIsoDateParts(referenceIso);
  if (!targetParts || !refParts) return 1;

  const targetMs = Date.UTC(targetParts.year, targetParts.month - 1, targetParts.day, 12, 0, 0);
  const refMs = Date.UTC(refParts.year, refParts.month - 1, refParts.day, 12, 0, 0);
  const diffDays = Math.round((targetMs - refMs) / 86_400_000);
  return Math.max(1, Math.round(diffDays / 7));
}

export function getDayOneSessionSummary(payload: OnboardingPayload): {
  title: string;
  subtitle: string;
  sessionType: SessionType;
  durationMin: number;
} {
  if (payload.focus === "muscle") {
    return payload.hasGymAccess
      ? {
          title: "Fuerza base tren superior · 40 min",
          subtitle: "Hecho con tus respuestas · Calibración inicial con gimnasio",
          sessionType: "strength",
          durationMin: 40,
        }
      : {
          title: "Fuerza corporal y movilidad · 35 min",
          subtitle: "Hecho con tus respuestas · Calibración inicial sin material",
          sessionType: "strength",
          durationMin: 35,
        };
  }

  if (payload.focus === "health") {
    return payload.hasGymAccess
      ? {
          title: "Rodaje suave Z2 · 30 min",
          subtitle: "Hecho con tus respuestas · Base aeróbica con gimnasio en semana 1",
          sessionType: "hybrid",
          durationMin: 30,
        }
      : {
          title: "Rodaje suave Z2 · 30 min",
          subtitle: "Hecho con tus respuestas · Calibración aeróbica inicial",
          sessionType: "run",
          durationMin: 30,
        };
  }

  const gymNote = payload.hasGymAccess
    ? "Hecho con tus respuestas · Gimnasio integrado en tu semana"
    : "Hecho con tus respuestas · Se ajustará con tus datos.";

  return {
    title: "Rodaje suave Z2 · 30 min",
    subtitle: gymNote,
    sessionType: payload.focus === "hybrid" && payload.hasGymAccess ? "hybrid" : "run",
    durationMin: 30,
  };
}

export function buildColdStartPlan(payload: OnboardingPayload): {
  week1Days: DayPlanItem[];
  fourWeekOutline: WeekOutline[];
  briefing: DailyBriefingState;
} {
  const goalLabel = GOAL_LABELS[payload.goal];
  const raceDateLabel = formatShortRaceDate(payload.raceDate);
  const dayOne = getDayOneSessionSummary(payload);
  const availableSet = new Set<WeekdayKey>(payload.availableDays);
  const includesStrength =
    payload.hasGymAccess &&
    (payload.focus === "hybrid" || payload.focus === "muscle" || payload.focus === "health");

  const nonLongRunDays = payload.availableDays.filter(
    (day) => day !== payload.longRunDay && day !== "V",
  );
  const strengthDays = new Set<WeekdayKey>(
    includesStrength
      ? payload.focus === "muscle"
        ? nonLongRunDays
        : nonLongRunDays.filter((_, index) => index % 2 === 0)
      : [],
  );

  const week1Days: DayPlanItem[] = WEEK1_CALENDAR.map((entry) => {
    const { dayKey, dayNumber, dateLabel } = entry;

    // Canonical Day 1: Friday, 4 Dec 2026
    if (dayKey === "V") {
      return {
        dayKey,
        dayNumber,
        dateLabel,
        status: "today",
        sessionType: dayOne.sessionType,
        title: dayOne.title,
        subtitle: `Día 1 · ${dayOne.subtitle}`,
        durationMin: dayOne.durationMin,
      };
    }

    const isAvailable = availableSet.has(dayKey);
    const isLongRunDay = dayKey === payload.longRunDay;
    const isStrengthSlot = strengthDays.has(dayKey);
    const isBeforeStart = dayKey === "L" || dayKey === "M" || dayKey === "X" || dayKey === "J";

    if (!isAvailable) {
      return {
        dayKey,
        dayNumber,
        dateLabel,
        status: "rest",
        sessionType: "rest",
        title: "Descanso programado",
        subtitle: "Día no entrenable según tu disponibilidad",
        durationMin: 0,
      };
    }

    if (isBeforeStart) {
      if (isLongRunDay) {
        return {
          dayKey,
          dayNumber,
          dateLabel,
          status: "rest",
          sessionType: payload.focus === "muscle" ? "strength" : "run",
          title:
            payload.focus === "muscle"
              ? "Sesión larga de fuerza (desde sem. 2)"
              : "Tirada larga Z2 (desde sem. 2)",
          subtitle: `Día reservado de tirada larga · Alta iniciada el 4 dic`,
          durationMin: 0,
        };
      }

      return {
        dayKey,
        dayNumber,
        dateLabel,
        status: "rest",
        sessionType: isStrengthSlot ? "strength" : "run",
        title: isStrengthSlot
          ? "Fuerza en gimnasio (desde sem. 2)"
          : "Rodaje base Z2 (desde sem. 2)",
        subtitle: "Día disponible · Alta iniciada el 4 dic",
        durationMin: 0,
      };
    }

    // Saturday 5 Dec & Sunday 6 Dec (active planned days right after Day 1)
    if (isLongRunDay) {
      const longTitle =
        payload.focus === "muscle"
          ? payload.hasGymAccess
            ? "Fuerza completa base · 45 min"
            : "Circuito de fuerza corporal · 40 min"
          : payload.weeklyVolume === "0_10"
            ? "Tirada larga suave Z2 · 40 min"
            : "Tirada larga aeróbica Z2 · 50 min";

      return {
        dayKey,
        dayNumber,
        dateLabel,
        status: "planned",
        sessionType: payload.focus === "muscle" ? "strength" : "run",
        title: longTitle,
        subtitle: `Día de tirada larga (${WEEKDAY_NAMES[payload.longRunDay]}) · Calibración inicial`,
        durationMin: payload.weeklyVolume === "0_10" ? 40 : 50,
      };
    }

    if (isStrengthSlot) {
      return {
        dayKey,
        dayNumber,
        dateLabel,
        status: "planned",
        sessionType: "strength",
        title: "Tren Superior A · 45 min",
        subtitle: "Gimnasio inicial · Carga conservadora de adaptación",
        durationMin: 45,
      };
    }

    return {
      dayKey,
      dayNumber,
      dateLabel,
      status: "planned",
      sessionType: "run",
      title: "Rodaje aeróbico Z2 · 35 min",
      subtitle: `Base inicial para ${goalLabel}`,
      durationMin: 35,
    };
  });

  const gymTag = payload.hasGymAccess ? "Con gimnasio" : "Sin gimnasio";
  const raceSuffix = raceDateLabel ? ` · Meta ${raceDateLabel}` : "";
  const week2Focus =
    payload.focus === "muscle"
      ? `Fuerza progresiva · ${goalLabel}`
      : payload.focus === "hybrid"
        ? `Base aeróbica ${goalLabel} + fuerza`
        : `Constancia aeróbica · ${goalLabel}`;

  const fourWeekOutline: WeekOutline[] = [
    {
      weekNumber: 1,
      dateRange: "30 nov – 6 dic",
      focusLabel: `Calibración Día 1 · ${goalLabel}`,
      summary: `${payload.availableDays.length} días/sem · Tirada larga ${WEEKDAY_NAMES[payload.longRunDay]} · ${gymTag}`,
      isDetailed: true,
    },
    {
      weekNumber: 2,
      dateRange: "7 – 13 dic",
      focusLabel: week2Focus,
      summary: `Solo esquema general · Partida ${WEEKLY_VOLUME_LABELS[payload.weeklyVolume]}`,
      isDetailed: false,
    },
    {
      weekNumber: 3,
      dateRange: "14 – 20 dic",
      focusLabel: `Progresión controlada · ${goalLabel}${raceSuffix}`,
      summary: "Solo esquema general · Se detallará al cerrar semana 2",
      isDetailed: false,
    },
    {
      weekNumber: 4,
      dateRange: "21 – 27 dic",
      focusLabel: "Revisión del bloque y descarga",
      summary: "Solo esquema general · Ajuste automático con tus primeros datos",
      isDetailed: false,
    },
  ];

  const briefing: DailyBriefingState = {
    kind: "cold_start",
    badgeLabel: "Plan inicial",
    headline: `Plan inicial creado para ${goalLabel}`,
    proposedTitle: dayOne.title,
    storedPlanTitle: dayOne.title,
    rationale: `Arranque en frío seguro basado en tus respuestas (${payload.availableDays.length} días/sem, tirada larga ${WEEKDAY_NAMES[payload.longRunDay].toLowerCase()}, ${gymTag.toLowerCase()}). Se ajustará automáticamente cuando lleguen tus primeras noches de sueño y VHR.`,
    hasSafetyVeto: false,
    decision: "pending",
    canKeepPlan: true,
    affectedDetail: raceDateLabel
      ? `Fecha objetivo: ${raceDateLabel} (${calculateWeeksUntilRace(payload.raceDate ?? CANONICAL_MOCK_DATE_ISO)} semanas)`
      : "Plan continuo en bloques de 4 semanas sin fecha fija",
  };

  return {
    week1Days,
    fourWeekOutline,
    briefing,
  };
}
