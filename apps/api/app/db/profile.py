"""Writes to the profile and its weight log.

RLS lets the runtime role change only the local personal profile.
"""

from dataclasses import dataclass
from datetime import date

from psycopg import Connection
from psycopg.rows import class_row

from app.schemas.profile import ProfileUpdate, WeightEntryRequest

UPDATE_PROFILE = """
UPDATE users SET
    age_years = %(age_years)s, sex = %(sex)s, height_cm = %(height_cm)s,
    hr_max = %(hr_max)s::smallint, hr_rest = %(hr_rest)s::smallint,
    -- Right-hand sides read the old row: only a changed value counts as typed by hand.
    hr_max_manual = CASE
        WHEN hr_max IS DISTINCT FROM %(hr_max)s::smallint THEN %(hr_max)s::smallint IS NOT NULL
        ELSE hr_max_manual
    END,
    target_sleep_hours = %(target_sleep_hours)s, protein_g_per_kg = %(protein_g_per_kg)s,
    neat_factor = %(neat_factor)s, preferred_hrv_metric = %(preferred_hrv_metric)s,
    profile_edited_at = now(), updated_at = now()
WHERE user_id = %(user_id)s
"""

UPSERT_WEIGHT = """
INSERT INTO weight_logs (user_id, measured_on, weight_kg, body_fat_pct)
VALUES (%(user_id)s, %(measured_on)s, %(weight_kg)s, %(body_fat_pct)s)
ON CONFLICT (user_id, measured_on) DO UPDATE SET
    weight_kg = EXCLUDED.weight_kg, body_fat_pct = EXCLUDED.body_fat_pct
"""


def save_profile(conn: Connection, user_id: str, update: ProfileUpdate) -> None:
    """Everything but the weight, which goes through the log."""
    values = update.model_dump(exclude={"weight_kg", "measured_on"})
    conn.execute(UPDATE_PROFILE, {**values, "user_id": user_id})


def save_goal(conn: Connection, user_id: str, goal_delta_kcal: int) -> None:
    conn.execute(
        "UPDATE users SET goal_delta_kcal = %s, profile_edited_at = now(), updated_at = now() "
        "WHERE user_id = %s",
        (goal_delta_kcal, user_id),
    )


def upsert_weight(conn: Connection, user_id: str, entry: WeightEntryRequest) -> None:
    """One entry per date: a second one replaces the first."""
    conn.execute(UPSERT_WEIGHT, {**entry.model_dump(), "user_id": user_id})


def save_current_body(
    conn: Connection, user_id: str, *, weight_kg: float, ffm_kg: float | None
) -> None:
    conn.execute(
        "UPDATE users SET weight_kg = %s, ffm_kg = %s, profile_edited_at = now(), "
        "updated_at = now() WHERE user_id = %s",
        (weight_kg, ffm_kg, user_id),
    )


@dataclass(frozen=True, slots=True)
class WeightRow:
    measured_on: date
    weight_kg: float
    body_fat_pct: float | None


def fetch_weight_log(conn: Connection, user_id: str) -> list[WeightRow]:
    """Chronological. RLS decides what is visible."""
    with conn.cursor(row_factory=class_row(WeightRow)) as cursor:
        return cursor.execute(
            "SELECT measured_on, weight_kg::float8, body_fat_pct::float8 FROM weight_logs "
            "WHERE user_id = %s ORDER BY measured_on",
            (user_id,),
        ).fetchall()


def has_hrv_readings(conn: Connection, user_id: str) -> bool:
    row = conn.execute(
        "SELECT EXISTS (SELECT 1 FROM daily_biometrics WHERE user_id = %s AND hrv_ms IS NOT NULL)",
        (user_id,),
    ).fetchone()
    return bool(row and row[0])
