"""Deterministic checks on the LLM draft. Any violation means the draft is not served."""

import re
import unicodedata

from app.agent.contracts import (
    CoachContext,
    CoachDraft,
    RetrievedChunk,
    SessionContent,
    SessionKind,
)
from app.agent.figure_grounding import normalize, ungrounded_figures
from app.agent.session_plans import (
    P0_FLAGS,
    P0_RECOVERY_MAX_S,
    REFERRAL_NOTICE,
    ZONE_RANK,
    content_seconds,
    exceeds_ceiling,
    is_empty,
    leg_exercises,
    max_template_sets,
    peak_rpe,
    peak_zone,
    planned_content,
    strength_tier,
    volume_limit_s,
)
from app.agent.term_grounding import NamedTerm, term_stated_in, ungrounded_terms
from app.domain.athlete_level import SessionProfile
from app.domain.models import SafetyDecision, SafetyFlag
from app.services.exercise_catalog import CATALOG

# Near-maximal strength (> 85 % e1RM) is approximated as RPE above 7 (app convention).
MAX_STRENGTH_RPE_WITHOUT_Z4 = 7
# What "active recovery" may contain at most (app convention).
ACTIVE_RECOVERY_CEILING = ("Z2", 4)

# Non-MDR boundary (RNF-05): no diagnoses, conditions or medication.
# Spanish and English stems (the model is told to write Spanish, nothing enforces it). A bare
# "lesión" stays allowed (sport vocabulary); it is blocked only next to a clinical word.
MEDICAL_TERMS = re.compile(
    r"diagn[oó]s|patolog|enfermedad|s[ií]ndrome|trastorno|infecci[oó]n|arritmia"
    r"|f[aá]rmaco|medicament|medicaci[oó]n|analg[eé]sic|antiinflamatori|ibuprofeno"
    r"|paracetamol|tratamiento|terapia"
    r"|fiebre|hipertens|ansiedad|depresi[oó]n|cardiopat|covid|gripe"
    r"|lesi(?:[oó]n|ones)\s+(?:card[ií]ac|coronari|cerebral|medular|neurol[oó]g)"
    r"|disease|disorder|syndrome|medicat|\bdrugs?\b|treatment|therap|infection|arrhythm"
    r"|\bfever\b|hypertens|anxiety|depression|\bcardiac\b|heart (?:disease|condition)"
    r"|diabet|\basma\b|asthma|c[aá]ncer|tumou?r|epilep|insulin"
    r"|dolor\s+(?:en\s+el\s+)?pecho|dolor\s+tor[aá]cic|chest\s+pain"
    # Dosage, pills and prescriptions; "dosis" alone stays coaching vocabulary. "ml" is not a
    # dosage unit here: hydration (500 ml) and VO2max (60 ml por kilo) are coaching figures.
    r"|\d\s*(?:mg|mcg|µg)\b|\bdosage\b|antibi[oó]tic|antibiotic|p[ií]ldora|comprimido"
    r"|\bpastillas?\s+(?:antes|para)|\bpills?\b|receta\s+m[eé]dica|\bprescription\b"
    # Medical-device and clinical-validation claims (non-MDR boundary).
    r"|dispositivo\s+m[eé]dic|medical\s+device|cl[ií]nicamente\s+(?:validad|probad|demostrad)"
    r"|clinically\s+(?:validated|proven|tested)",
    re.IGNORECASE,
)


def _is_invisible(ch: str) -> bool:
    """Format characters, variation selectors and the combining grapheme joiner."""
    return unicodedata.category(ch) == "Cf" or "︀" <= ch <= "️" or ch == "͏"


def mentions_medical_terms(text: str) -> bool:
    """The NON_MDR check on a canonical form of the text.

    NFKC composes decomposed accents and folds full-width letters; invisible characters
    (zero-width, soft hyphen, variation selectors) are dropped. None can split a term past it.
    """
    canonical = unicodedata.normalize("NFKC", text)
    visible = "".join(ch for ch in canonical if not _is_invisible(ch))
    return MEDICAL_TERMS.search(visible) is not None


# "Descanso total" chosen by the athlete: say so, and never present it as a day of the plan.
SCHEDULED_REST = re.compile(
    r"descans(?:o|ar)\s+(?:\w+\s+)?(?:programad|planificad|previst|del plan)"
    r"|(?:programad|planificad)[oa]\s+(?:un\s+)?(?:d[ií]a de\s+)?descanso|toca\s+descans",
    re.IGNORECASE,
)
# Today's session is not moved, and the model is not told what tomorrow holds.
INVENTED_TOMORROW = re.compile(
    r"mañana[^.!?]*\b(?:sesi[oó]n|intensidad|series|intervalos|rodaje|fuerza|carrera|trabajo)"
    r"|(?:retom|recuperar|repetir|har[eá])\w*\s+(?:la|esta|tu|su)\s+sesi[oó]n"
    r"|sesi[oó]n\s+(?:se\s+)?(?:pasa|mueve|traslada|aplaza)\w*\s+(?:a|para)\s+mañana",
    re.IGNORECASE,
)
ATHLETE_CHOICE = re.compile(
    r"\b(?:elegid|elegiste|eliges|elecci[oó]n|decidid|decidiste|decides|decisi[oó]n|optad|optaste)",
    re.IGNORECASE,
)
PLAN_RESUMES = re.compile(r"\bmañana\b", re.IGNORECASE)

# Chunk ids and SNAKE_CASE flag or field names must never reach the athlete.
INTERNAL_IDS = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)+/[a-z0-9-]+|[A-Za-z0-9]+(?:_[A-Za-z0-9]+)+")
# Zones and RPE named in the title, which must not promise more than the session holds.
TITLE_ZONE = re.compile(r"\bZ([1-5])\b")
TITLE_RPE = re.compile(r"\bRPE\s*(\d+)", re.IGNORECASE)

RUN_KINDS = {"easy_run", "quality_run", "interval_run", "long_run"}


def _kind_matches_content(kind: SessionKind, draft: CoachDraft) -> bool:
    runs, lifts = bool(draft.run_segments), bool(draft.strength_exercises)
    if kind == "rest":
        return is_empty(draft)
    if kind == "mobility":
        return draft.mobility_min > 0 and not runs and not lifts
    if kind == "strength":
        return lifts and not runs
    if kind == "double_run_strength":
        return lifts and runs
    return runs and not lifts


def _content(draft: CoachDraft) -> SessionContent:
    return SessionContent(
        run_segments=draft.run_segments,
        strength_exercises=draft.strength_exercises,
        mobility_min=draft.mobility_min,
    )


def _status_matches_content(draft: CoachDraft, planned: SessionContent) -> bool:
    if draft.decision_status == "rest":
        return is_empty(draft)
    if draft.decision_status == "active_recovery":
        return not is_empty(draft) and not exceeds_ceiling(draft, *ACTIVE_RECOVERY_CEILING)
    if draft.decision_status == "modify_intensity" and _content(draft) == planned:
        return False  # nothing was modified: serving the plan as given is maintain_plan
    return not is_empty(draft)


def _title_overpromises(draft: CoachDraft) -> bool:
    zones = [int(z) for z in TITLE_ZONE.findall(draft.session_title)]
    rpes = [int(r) for r in TITLE_RPE.findall(draft.session_title)]
    return any(z > peak_zone(draft) for z in zones) or any(r > peak_rpe(draft) for r in rpes)


def ground_citations(draft: CoachDraft, retrieved_ids: list[str]) -> CoachDraft:
    """Keeps only chunk_ids that were actually retrieved, in their original order."""
    known = [cid for cid in dict.fromkeys(draft.cited_chunk_ids) if cid in retrieved_ids]
    return draft.model_copy(update={"cited_chunk_ids": known})


def figure_violations(
    draft: CoachDraft, evidence: list[RetrievedChunk], athlete_figures: tuple[float, ...]
) -> list[str]:
    """Figures in coach_rationale that are neither the athlete's data nor in a cited chunk."""
    cited = " ".join(c.content for c in evidence if c.chunk_id in draft.cited_chunk_ids)
    text = draft.coach_rationale.replace(REFERRAL_NOTICE, "")
    missing = dict.fromkeys(f.label() for f in ungrounded_figures(text, cited, athlete_figures))
    if not missing:
        return []
    return [
        f"UNGROUNDED_FIGURE: coach_rationale states {', '.join(missing)}, which is neither in "
        "the athlete's numbers nor in a cited chunk; remove it or cite the chunk that states it"
    ]


def _stating(term: NamedTerm, evidence: list[RetrievedChunk]) -> list[str]:
    return [c.chunk_id for c in evidence if term_stated_in(normalize(c.content), term)]


def term_violations(
    draft: CoachDraft, evidence: list[RetrievedChunk], exempt: frozenset[str] = frozenset()
) -> list[str]:
    """Zones and session types in coach_rationale that no cited chunk names.

    The repair message names the retrieved chunks that do name each term, if any: the model
    either cites one of them or drops the term (the app already shows the session).
    """
    cited = " ".join(c.content for c in evidence if c.chunk_id in draft.cited_chunk_ids)
    text = draft.coach_rationale.replace(REFERRAL_NOTICE, "")
    missing = ungrounded_terms(text, cited, exempt)
    if not missing:
        return []
    hints = [f"{t.word} ({', '.join(ids)})" for t in missing if (ids := _stating(t, evidence))]
    where = f"; retrieved chunks that state it: {'; '.join(hints)}" if hints else ""
    return [
        f"UNGROUNDED_TERM: coach_rationale names {', '.join(t.word for t in missing)}, which no "
        "cited chunk states; the app already shows the session, so remove it or cite the chunk "
        f"that states it{where}"
    ]


GROUNDING_CODES = ("UNGROUNDED_FIGURE", "UNGROUNDED_TERM")
SENTENCE_END = re.compile(r"(?<=[.!?])\s+")


def trim_ungrounded(
    draft: CoachDraft,
    evidence: list[RetrievedChunk],
    athlete_figures: tuple[float, ...],
    exempt: frozenset[str] = frozenset(),
) -> CoachDraft | None:
    """The draft without the sentences that state an ungrounded figure or term.

    None when fewer than 10 characters would be left. The session itself is untouched, so every
    other guardrail gives the same answer; the caller checks the result again anyway.
    """
    cited = " ".join(c.content for c in evidence if c.chunk_id in draft.cited_chunk_ids)
    text = draft.coach_rationale.replace(REFERRAL_NOTICE, "").strip()
    kept = [
        sentence
        for sentence in SENTENCE_END.split(text)
        if not ungrounded_figures(sentence, cited, athlete_figures)
        and not ungrounded_terms(sentence, cited, exempt)
    ]
    rationale = " ".join(kept)
    return draft.model_copy(update={"coach_rationale": rationale}) if len(rationale) >= 10 else None


def _structure_violations(draft: CoachDraft, planned: SessionContent) -> list[str]:
    violations = []
    unknown = sorted({e.exercise_id for e in draft.strength_exercises} - CATALOG.keys())
    if unknown:
        violations.append(f"EXERCISE_CATALOG: only catalog exercise_ids; not {unknown}")
    if not _kind_matches_content(draft.session_kind, draft):
        violations.append(
            "KIND_MISMATCH: rest is empty; mobility has only mobility_min; strength has only "
            "exercises; double_run_strength has both; run kinds have only run_segments"
        )
    if not _status_matches_content(draft, planned):
        violations.append(
            "STATUS_MISMATCH: rest is empty; active_recovery needs content up to Z2 and RPE 4; "
            "maintain_plan and modify_intensity need content; the planned session unchanged "
            "is maintain_plan, not modify_intensity"
        )
    return violations


def _run_peak(content: SessionContent) -> int:
    return max((ZONE_RANK[s.zone] for seg in content.run_segments for s in seg.steps), default=0)


def _run_seconds(content: SessionContent, speed: float | None) -> int:
    runs = content.model_copy(update={"strength_exercises": [], "mobility_min": 0})
    return content_seconds(runs, speed)


def level_violations(
    draft: CoachDraft, planned: SessionContent, profile: SessionProfile, speed: float | None
) -> list[str]:
    """The level limits of docs/core/11-ATHLETE_LEVELS_RESEARCH.md: beginners and return mode
    stay at the planned zone, beginner lifts at RPE 7 and the planned sets, and no run
    above 110 % of the longest run of the last 30 days."""
    violations = []
    content = _content(draft)
    if profile.running == "beginner" or profile.running_return:
        allowed = _run_peak(planned) or ZONE_RANK["Z2"]
        if _run_peak(content) > allowed:
            violations.append(f"LEVEL_ZONE: no run step above Z{allowed} at this level today")
    if strength_tier(profile) in ("starter", "beginner"):
        sets = max_template_sets(profile)
        if any(e.target_rpe > 7 or e.sets > sets for e in draft.strength_exercises):
            violations.append(f"LEVEL_STRENGTH: every exercise at RPE <= 7 and <= {sets} sets")
    cap = profile.max_run_min
    if cap is not None and _run_seconds(content, speed) > cap * 60:
        violations.append(f"RUN_PEAK: the run must last <= {cap:.0f} min")
    return violations


def _misreports_chosen_rest(draft: CoachDraft) -> bool:
    said = ATHLETE_CHOICE.search(draft.coach_rationale) and PLAN_RESUMES.search(
        draft.coach_rationale
    )
    text = f"{draft.session_title} {draft.coach_rationale}"
    return not said or bool(SCHEDULED_REST.search(text) or INVENTED_TOMORROW.search(text))


def check_draft(draft: CoachDraft, context: CoachContext, safety: SafetyDecision) -> list[str]:
    plan = context.session
    flags = set(safety.flags)
    hybrid = SafetyFlag.HYBRID_SPACING in flags
    planned = planned_content(plan, hybrid_spacing=hybrid)
    violations = []

    if not draft.cited_chunk_ids:
        violations.append("CITATIONS_NOT_GROUNDED: cite at least one retrieved chunk_id")
    violations += _structure_violations(draft, planned)
    if exceeds_ceiling(draft, safety.max_allowed_zone, safety.max_allowed_rpe):
        violations.append(
            f"ZONE_CEILING: no step or exercise may exceed {safety.max_allowed_zone} "
            f"or RPE {safety.max_allowed_rpe}"
        )
    if (plan.kind == "rest" or safety.max_allowed_zone == "REST") and (
        draft.decision_status != "rest" or not is_empty(draft)
    ):
        violations.append("REST_REQUIRED: decision_status must be rest with an empty session")
    if context.chose_rest and _misreports_chosen_rest(draft):
        violations.append(
            "CHOSEN_REST: say in Spanish that the athlete chose to rest today and the plan "
            "continues tomorrow (mañana); never call it a scheduled or planned rest day, nor "
            "describe tomorrow or move today's session to it"
        )
    if flags & P0_FLAGS and draft.decision_status not in ("rest", "active_recovery"):
        violations.append("P0_FLAG: decision_status must be rest or active_recovery")
    if flags & P0_FLAGS and exceeds_ceiling(draft, "Z1", safety.max_allowed_rpe):
        violations.append(
            f"P0_RECOVERY: active recovery today is Z1 only, at most {P0_RECOVERY_MAX_S // 60} "
            "min and never longer than the VOLUME limit"
        )
    if draft.decision_status == "maintain_plan" and exceeds_ceiling(
        planned, safety.max_allowed_zone, safety.max_allowed_rpe
    ):
        violations.append("PLAN_OVER_CEILING: the planned session cannot be maintained")
    limit = volume_limit_s(context, safety)
    if plan.kind != "rest" and content_seconds(draft, context.run_speed_m_per_min) > limit:
        violations.append(f"VOLUME: the whole session must last <= {limit / 60:.0f} min")
    if hybrid and leg_exercises(draft):
        violations.append("HYBRID_SPACING: no leg (pierna) exercises today")
    elif plan.upper_body and leg_exercises(draft):
        violations.append("LIGHT_GYM_DAY: no leg (pierna) exercises today")
    if not safety.allow_z4_z5 and any(
        e.target_rpe > MAX_STRENGTH_RPE_WITHOUT_Z4 for e in draft.strength_exercises
    ):
        violations.append(
            f"STRENGTH_MAXIMAL: exercise RPE must be <= {MAX_STRENGTH_RPE_WITHOUT_Z4}"
        )
    violations += level_violations(draft, planned, plan.profile, context.run_speed_m_per_min)
    if _title_overpromises(draft):
        violations.append("TITLE_CONTRADICTS: the title names a zone or RPE above the session")
    text = f"{draft.session_title} {draft.coach_rationale}"
    if mentions_medical_terms(text):
        violations.append("NON_MDR: no diagnoses, conditions, treatments or medication")
    if INTERNAL_IDS.search(text):
        violations.append("INTERNAL_IDS: no chunk_ids, flag or field names in the Spanish text")
    return violations
