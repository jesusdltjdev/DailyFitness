"""Stored prescriptions: precalculated demo snapshots and local live_byok runs."""

from psycopg import Connection
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

from app.agent.contracts import DailyPrescription, PlanVariant

JSON_COLUMNS = (
    "safety_flags",
    "workout_blocks",
    "training_session",
    "nutrition_snapshot",
    "physiology_snapshot",
    "citations",
)
SCALAR_COLUMNS = (
    "prescription_date",
    "plan_variant",
    "source_mode",
    "decision_status",
    "discipline",
    "session_title",
    "duration_min",
    "target_intensity",
    "max_allowed_zone",
    "coach_rationale",
    "ai_disclaimer",
    "llm_provider",
    "llm_model",
    "template_keys",
    "from_fallback",
)
COLUMNS = SCALAR_COLUMNS + JSON_COLUMNS
CASTS = {
    "plan_variant": "::prescription_variant",
    "source_mode": "::prescription_source_mode",
    "decision_status": "::decision_status_type",
    "discipline": "::prescription_discipline",
    "max_allowed_zone": "::allowed_zone_ceiling",
}

UPSERT = f"""
INSERT INTO daily_prescriptions (user_id, {", ".join(COLUMNS)})
VALUES (%(user_id)s, {", ".join(f"%({c})s{CASTS.get(c, '')}" for c in COLUMNS)})
ON CONFLICT (user_id, prescription_date, plan_variant, source_mode) DO UPDATE SET
{", ".join(f"{c} = EXCLUDED.{c}" for c in COLUMNS if c not in ("plan_variant", "source_mode"))}
"""

# The latest day first; on the same day a live run wins over the snapshot. Rows stored
# before RF-14 have no executable session and are never served.
LATEST = f"""
SELECT {", ".join(f"{c}::text" if c in CASTS else c for c in COLUMNS)}
FROM daily_prescriptions
WHERE user_id = %s AND plan_variant = %s::prescription_variant
  AND training_session IS NOT NULL
ORDER BY prescription_date DESC, daily_prescriptions.source_mode = 'live_byok' DESC
LIMIT 1
"""


def prescription_params(user_id: str, prescription: DailyPrescription) -> dict[str, object]:
    data = prescription.model_dump(mode="json")
    params: dict[str, object] = {"user_id": user_id}
    for column in COLUMNS:
        value = data[column]
        params[column] = Jsonb(value) if column in JSON_COLUMNS else value
    params["prescription_date"] = prescription.prescription_date
    return params


def upsert_prescription(conn: Connection, user_id: str, prescription: DailyPrescription) -> None:
    conn.execute(UPSERT, prescription_params(user_id, prescription))


def fetch_latest_prescription(
    conn: Connection, user_id: str, plan_variant: PlanVariant
) -> DailyPrescription | None:
    with conn.cursor(row_factory=dict_row) as cursor:
        row = cursor.execute(LATEST, (user_id, plan_variant)).fetchone()
    return None if row is None else DailyPrescription.model_validate(row)
