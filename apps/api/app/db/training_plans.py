"""Stored 4-week plans (RF-14): precalculated demo plans and local personal ones."""

from psycopg import Connection
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

from app.agent.contracts import TrainingPlan

JSON_COLUMNS = ("weeks", "citations")
SCALAR_COLUMNS = (
    "start_date",
    "source_mode",
    "template_keys",
    "ai_disclaimer",
    "llm_provider",
    "llm_model",
    "from_fallback",
)
COLUMNS = SCALAR_COLUMNS + JSON_COLUMNS

UPSERT = f"""
INSERT INTO training_plans (user_id, {", ".join(COLUMNS)})
VALUES (%(user_id)s, {
    ", ".join(
        f"%({c})s::prescription_source_mode" if c == "source_mode" else f"%({c})s" for c in COLUMNS
    )
})
ON CONFLICT (user_id, start_date, source_mode) DO UPDATE SET
{", ".join(f"{c} = EXCLUDED.{c}" for c in COLUMNS if c not in ("start_date", "source_mode"))},
created_at = now()
"""

# The latest plan first; for the same Monday a local live plan wins over the snapshot.
LATEST = f"""
SELECT {", ".join("source_mode::text" if c == "source_mode" else c for c in COLUMNS)},
       start_date + 27 AS end_date
FROM training_plans
WHERE user_id = %s
ORDER BY start_date DESC, training_plans.source_mode = 'live_byok' DESC
LIMIT 1
"""


def plan_params(user_id: str, plan: TrainingPlan) -> dict[str, object]:
    data = plan.model_dump(mode="json")
    params: dict[str, object] = {"user_id": user_id}
    for column in COLUMNS:
        params[column] = Jsonb(data[column]) if column in JSON_COLUMNS else data[column]
    params["start_date"] = plan.start_date
    return params


def upsert_training_plan(conn: Connection, user_id: str, plan: TrainingPlan) -> None:
    conn.execute(UPSERT, plan_params(user_id, plan))


def fetch_latest_training_plan(conn: Connection, user_id: str) -> TrainingPlan | None:
    with conn.cursor(row_factory=dict_row) as cursor:
        row = cursor.execute(LATEST, (user_id,)).fetchone()
    return None if row is None else TrainingPlan.model_validate(row)
