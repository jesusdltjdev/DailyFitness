import type { Citation, DailyPrescription, Reference } from "../../api/client";
import { type CoachPrescription, MOBILE_AI_NOTICE, type ScenarioId } from "../types";

/** Maps each demo phone scenario to its read-only seeded backend user_id. */
export const DEMO_SCENARIO_USER_IDS: Partial<Record<ScenarioId, string>> = {
  hybrid_optimal: "demo-optimo",
  fatigue_veto: "demo-fatiga",
  moderate_change: "demo-doble",
  missed_session: "demo-inicio",
};

const DOI_PREFIX_RE = /^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)/i;
const VALID_DOI_RE = /^10\.\d{4,9}\/[^\s]+$/i;
const VALID_PMID_RE = /^\d+$/;

export interface ReferenceLink {
  href: string;
  label: string;
  kind: "doi" | "pubmed";
}

/** Resolves the seeded backend demo user_id for a scenario, or null for onboarding. */
export function resolveDemoUserId(scenarioId: ScenarioId): string | null {
  return DEMO_SCENARIO_USER_IDS[scenarioId] ?? null;
}

/** Builds a safe HTTPS DOI or PubMed link for a bibliographic reference. */
export function buildReferenceLink(reference: Reference): ReferenceLink | null {
  const rawDoi = reference.doi?.trim() ?? "";
  if (rawDoi.length > 0) {
    const cleaned = rawDoi.replace(DOI_PREFIX_RE, "");
    if (VALID_DOI_RE.test(cleaned)) {
      return {
        href: `https://doi.org/${encodeURI(cleaned)}`,
        label: `DOI ${cleaned}`,
        kind: "doi",
      };
    }
  }

  const pmid = reference.pmid.trim();
  if (VALID_PMID_RE.test(pmid)) {
    return {
      href: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
      label: `PubMed ${pmid}`,
      kind: "pubmed",
    };
  }

  return null;
}

/** Deduplicates bibliographic references across chunks (several chunks may cite the same paper). */
export function collectUniqueReferences(citations: readonly Citation[]): Reference[] {
  const unique = new Map<string, Reference>();
  for (const citation of citations) {
    for (const ref of citation.references) {
      const key = ref.pmid.trim() || ref.doi?.trim() || ref.citation.trim();
      if (key.length > 0 && !unique.has(key)) {
        unique.set(key, ref);
      }
    }
  }
  return [...unique.values()];
}

/** Maps a generated DailyPrescription API payload into the typed mobile view model. */
export function mapApiPrescriptionToView(
  api: DailyPrescription,
  userId: string,
): CoachPrescription {
  const aiDisclaimer = api.ai_disclaimer?.trim() || MOBILE_AI_NOTICE;
  return {
    userId,
    prescriptionDate: api.prescription_date,
    planVariant: api.plan_variant,
    decisionStatus: api.decision_status,
    discipline: api.discipline,
    sessionTitle: api.session_title,
    durationMin: api.duration_min,
    targetIntensity: api.target_intensity,
    maxAllowedZone: api.max_allowed_zone,
    safetyFlags: [...api.safety_flags],
    coachRationale: api.coach_rationale,
    aiDisclaimer,
    citations: api.citations.map((citation) => ({
      ...citation,
      references: citation.references.map((ref) => ({ ...ref })),
    })),
    fromFallback: Boolean(api.from_fallback),
  };
}
