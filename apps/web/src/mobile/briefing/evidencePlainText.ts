import type { Citation } from "../../api/client";

export interface GlossaryEntry {
  key: string;
  label: string;
  explanation: string;
}

interface TermRule {
  key: string;
  /** Matches the term anywhere in titles or excerpts to populate the glossary. */
  detect: RegExp;
  /** Matches a standalone mention in body text (skipped when already parenthesized). */
  inline?: RegExp;
  inlineReplacement?: (match: string) => string;
  label: string;
  explanation: string;
}

const TERM_RULES: readonly TermRule[] = [
  {
    key: "acwr",
    detect: /\bACWR\b/,
    inline: /\bACWR\b/,
    inlineReplacement: () => "índice de carga reciente frente a la habitual (ACWR)",
    label: "Carga reciente frente a la habitual (ACWR)",
    explanation:
      "Compara el esfuerzo de los últimos días con tu volumen habitual de las últimas semanas para evitar subidas bruscas.",
  },
  {
    key: "pahr",
    detect: /\bPa:Hr\b/i,
    inline: /\bPa:Hr\b/i,
    inlineReplacement: () => "desacoplamiento entre ritmo y pulso (Pa:Hr)",
    label: "Desacoplamiento entre ritmo y pulso (Pa:Hr)",
    explanation:
      "Mide cuánto sube tu frecuencia cardíaca durante una carrera larga aunque mantengas el mismo ritmo.",
  },
  {
    key: "hrv",
    detect: /\b(?:VHR|VFC|HRV)\b/,
    inline: /\b(VHR|VFC|HRV)\b/,
    inlineReplacement: (match) => `variabilidad cardíaca (${match})`,
    label: "Variabilidad cardíaca (VHR / VFC)",
    explanation:
      "Pequeñas variaciones del tiempo entre latidos mientras duermes; suele bajar cuando acumulas fatiga o te falta descanso.",
  },
  {
    key: "srpe",
    detect: /\bsRPE\b/,
    inline: /\bsRPE\b/,
    inlineReplacement: () => "esfuerzo percibido de la sesión (sRPE)",
    label: "Esfuerzo percibido de la sesión (sRPE)",
    explanation: "Combina lo duro que te resultó entrenar con la duración total de la sesión.",
  },
  {
    key: "swc",
    detect: /\bSWC\b/,
    inline: /\bSWC\b/,
    inlineReplacement: () => "margen habitual de variación personal (SWC)",
    label: "Margen habitual de variación (SWC)",
    explanation: "Rango normal en el que oscila tu recuperación de un día a otro.",
  },
  {
    key: "reds",
    detect: /\bRED-?S\b/i,
    inline: /\bRED-?S\b/i,
    inlineReplacement: () => "déficit energético relativo (RED-S)",
    label: "Baja disponibilidad energética (RED-S)",
    explanation:
      "Situación en la que la energía que comes no cubre lo que gasta tu cuerpo al entrenar y recuperarse.",
  },
  {
    key: "trimp",
    detect: /\bTRIMP\b/,
    inline: /\bTRIMP\b/,
    inlineReplacement: () => "esfuerzo cardiovascular de la sesión (TRIMP)",
    label: "Carga cardiovascular (TRIMP)",
    explanation: "Resume cuánto tiempo y a qué intensidad trabajó tu corazón en una sesión.",
  },
  {
    key: "ewma",
    detect: /\bEWMA\b/,
    inline: /\bEWMA\b/,
    inlineReplacement: () => "media móvil ponderada de carga (EWMA)",
    label: "Media móvil ponderada (EWMA)",
    explanation:
      "Promedio de entrenamiento que da más peso a los días recientes que a los más antiguos.",
  },
  {
    key: "e1rm",
    detect: /\be1RM\b/i,
    inline: /\be1RM\b/i,
    inlineReplacement: () => "peso máximo estimado (e1RM)",
    label: "Fuerza máxima estimada (e1RM)",
    explanation:
      "Cálculo del peso máximo que podrías levantar una sola vez a partir de tus series habituales.",
  },
  {
    key: "zones",
    detect: /\bZ[1-5]\b/,
    label: "Zonas de frecuencia cardíaca (Z1–Z5)",
    explanation:
      "Niveles de intensidad según tu pulso: Z1 y Z2 son ritmos suaves y cómodos; Z4 y Z5 son esfuerzos muy exigentes.",
  },
];

function capitalizeFirst(value: string): string {
  return value.length > 0 ? value.charAt(0).toUpperCase() + value.slice(1) : value;
}

/**
 * Replaces the first unexplained mention of technical acronyms in an excerpt
 * with plain es-ES wording (keeping the abbreviation in brackets).
 * Skips occurrences already enclosed in parentheses so existing explanations
 * like "(VFC)" or "(SWC)" are never duplicated.
 */
export function formatEvidenceExcerpt(excerpt: string): string {
  let result = excerpt;
  for (const rule of TERM_RULES) {
    if (!rule.inline || !rule.inlineReplacement) continue;
    const matcher = new RegExp(rule.inline.source, `${rule.inline.flags.replace("g", "")}g`);
    let match: RegExpExecArray | null = matcher.exec(result);
    while (match !== null) {
      const start = match.index;
      const before = start > 0 ? result[start - 1] : "";
      // Already explained inline, e.g. "variabilidad cardíaca (VFC)".
      if (before === "(") {
        match = matcher.exec(result);
        continue;
      }
      const phrase = rule.inlineReplacement(match[0]);
      const atSentenceStart = start === 0 || /[.!?]\s+$/.test(result.slice(0, start));
      const replacement = atSentenceStart ? capitalizeFirst(phrase) : phrase;
      result = result.slice(0, start) + replacement + result.slice(start + match[0].length);
      break;
    }
  }
  return result;
}

/**
 * Returns plain-language definitions only for the technical terms that actually
 * appear in the displayed citations (titles, sections, or excerpts).
 */
export function collectEvidenceGlossary(citations: readonly Citation[]): GlossaryEntry[] {
  if (citations.length === 0) return [];
  const combined = citations
    .map((c) => `${c.source_title} ${c.section_title} ${c.excerpt}`)
    .join("\n");
  return TERM_RULES.filter((rule) => rule.detect.test(combined)).map(
    ({ key, label, explanation }) => ({ key, label, explanation }),
  );
}
