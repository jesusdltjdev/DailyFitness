"""Weight log, energy goal and profile editing. Writes reach the local personal profile only."""

from collections.abc import Iterator
from contextlib import contextmanager

from fastapi import APIRouter, HTTPException
from psycopg import Connection
from psycopg_pool import ConnectionPool

from app.api.users import AppSettings, Pool, UserId
from app.config import Settings
from app.db.history import AthleteHistory, fetch_history
from app.db.profile import (
    fetch_weight_log,
    has_hrv_readings,
    save_current_body,
    save_goal,
    save_profile,
    upsert_weight,
)
from app.db.session import rls_transaction
from app.db.training_goal import fetch_training_goal, save_training_goal
from app.schemas.profile import (
    GoalRequest,
    ProfileDetail,
    ProfileUpdate,
    WeightEntryRequest,
    WeightHistory,
)
from app.schemas.training_goal import TrainingGoal, TrainingGoalRequest, TrainingGoalSettings
from app.services.profile import (
    ProfileRuleError,
    build_profile,
    build_weight_history,
    check_goal,
    check_profile_update,
    check_weight,
    current_body,
    weight_entry_for,
)

router = APIRouter(prefix="/api/v1/users", tags=["users"])

NOT_FOUND = {404: {"description": "Unknown or hidden profile"}}
WRITE_ERRORS = {403: {"description": "Demo profiles are read-only"}, **NOT_FOUND}


@contextmanager
def _athlete(
    pool: ConnectionPool, settings: Settings, user_id: str
) -> Iterator[tuple[Connection, AthleteHistory]]:
    """One transaction: leaving it with an error stores nothing."""
    with rls_transaction(
        pool, user_id=user_id, enable_personal_profile=settings.personal_profile_enabled
    ) as conn:
        history = fetch_history(conn, user_id)
        if history is None:
            raise HTTPException(404, "PROFILE_NOT_FOUND")
        yield conn, history


@contextmanager
def _writable_athlete(
    pool: ConnectionPool, settings: Settings, user_id: str
) -> Iterator[tuple[Connection, AthleteHistory]]:
    with _athlete(pool, settings, user_id) as (conn, history):
        if history.user.is_demo:
            raise HTTPException(403, "DEMO_READ_ONLY")
        try:
            yield conn, history
        except ProfileRuleError as error:
            raise HTTPException(422, str(error)) from error


def _log_weight(conn: Connection, history: AthleteHistory, entry: WeightEntryRequest) -> None:
    """Stores the entry and moves the profile to the latest one."""
    user = history.user
    before = fetch_weight_log(conn, user.user_id)
    upsert_weight(conn, user.user_id, entry)
    weight, ffm = current_body(before, fetch_weight_log(conn, user.user_id), user.ffm_kg)
    check_weight(history, weight_kg=weight, ffm_kg=ffm)
    save_current_body(conn, user.user_id, weight_kg=weight, ffm_kg=ffm)


@router.get("/{user_id}/profile", operation_id="getProfile", responses=NOT_FOUND)
def get_profile(user_id: UserId, pool: Pool, settings: AppSettings) -> ProfileDetail:
    """Return the stored athlete profile."""
    with _athlete(pool, settings, user_id) as (conn, history):
        return build_profile(history, hrv_metric_locked=has_hrv_readings(conn, user_id))


@router.put("/{user_id}/profile", operation_id="updateProfile", responses=WRITE_ERRORS)
def update_profile(
    user_id: UserId, body: ProfileUpdate, pool: Pool, settings: AppSettings
) -> ProfileDetail:
    """Replace the athlete profile with the submitted closed-choice values."""
    with _writable_athlete(pool, settings, user_id) as (conn, history):
        locked = has_hrv_readings(conn, user_id)
        check_profile_update(history, body, hrv_metric_locked=locked)
        # The weight first: its entry also settles the fat-free mass under the new weight.
        if body.weight_kg != history.user.weight_kg:
            _log_weight(conn, history, weight_entry_for(body, fetch_weight_log(conn, user_id)))
        save_profile(conn, user_id, body)
        return build_profile(fetch_history(conn, user_id), hrv_metric_locked=locked)


@router.put("/{user_id}/goal", operation_id="setGoal", status_code=204, responses=WRITE_ERRORS)
def set_goal(user_id: UserId, body: GoalRequest, pool: Pool, settings: AppSettings) -> None:
    """Set the athlete's primary goal. Returns no content on success."""
    with _writable_athlete(pool, settings, user_id) as (conn, history):
        check_goal(history, body.goal_delta_kcal)
        save_goal(conn, user_id, body.goal_delta_kcal)


@router.get("/{user_id}/weight-log", operation_id="getWeightLog", responses=NOT_FOUND)
def get_weight_log(user_id: UserId, pool: Pool, settings: AppSettings) -> WeightHistory:
    """Return the athlete's logged body-weight entries, newest first."""
    with _athlete(pool, settings, user_id) as (conn, history):
        return build_weight_history(history.user, fetch_weight_log(conn, user_id))


@router.put("/{user_id}/weight-log", operation_id="logWeight", responses=WRITE_ERRORS)
def log_weight(
    user_id: UserId, body: WeightEntryRequest, pool: Pool, settings: AppSettings
) -> WeightHistory:
    """Log a body-weight entry for the athlete."""
    with _writable_athlete(pool, settings, user_id) as (conn, history):
        _log_weight(conn, history, body)
        return build_weight_history(history.user, fetch_weight_log(conn, user_id))


def _goal_settings(history: AthleteHistory, goal: TrainingGoal | None) -> TrainingGoalSettings:
    user = history.user
    return TrainingGoalSettings(user_id=user.user_id, is_demo=user.is_demo, training_goal=goal)


@router.get("/{user_id}/training-goal", operation_id="getTrainingGoal", responses=NOT_FOUND)
def get_training_goal(user_id: UserId, pool: Pool, settings: AppSettings) -> TrainingGoalSettings:
    """Return the athlete's training goal (race distance, date and target)."""
    with _athlete(pool, settings, user_id) as (conn, history):
        return _goal_settings(history, fetch_training_goal(conn, user_id))


@router.put("/{user_id}/training-goal", operation_id="setTrainingGoal", responses=WRITE_ERRORS)
def set_training_goal(
    user_id: UserId, body: TrainingGoalRequest, pool: Pool, settings: AppSettings
) -> TrainingGoalSettings:
    """Set the athlete's training goal."""
    with _writable_athlete(pool, settings, user_id) as (conn, history):
        save_training_goal(conn, user_id, body)
        return _goal_settings(history, fetch_training_goal(conn, user_id))
