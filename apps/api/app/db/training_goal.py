"""Reads and writes the training goal columns of `users`.

RLS lets the runtime role change only the local personal profile.
"""

from psycopg import Connection

from app.schemas.training_goal import TrainingGoal

SELECT_GOAL = """
SELECT training_goal, race_date, training_weekdays, long_run_day, gym_enabled
FROM users WHERE user_id = %s
"""

UPDATE_GOAL = """
UPDATE users SET
    training_goal = %(goal)s, race_date = %(race_date)s, training_weekdays = %(weekdays)s,
    long_run_day = %(long_run_day)s, gym_enabled = %(gym)s,
    profile_edited_at = now(), updated_at = now()
WHERE user_id = %(user_id)s
"""


def fetch_training_goal(conn: Connection, user_id: str) -> TrainingGoal | None:
    """None when the profile has no goal yet. RLS decides what is visible."""
    row = conn.execute(SELECT_GOAL, (user_id,)).fetchone()
    if row is None or row[0] is None:
        return None
    goal, race_date, weekdays, long_run_day, gym = row
    return TrainingGoal(
        goal=goal, race_date=race_date, weekdays=weekdays, long_run_day=long_run_day, gym=gym
    )


def save_training_goal(conn: Connection, user_id: str, goal: TrainingGoal) -> None:
    conn.execute(UPDATE_GOAL, {**goal.model_dump(), "user_id": user_id})
