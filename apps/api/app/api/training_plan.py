"""The 4-week training plan (RF-14): read for every profile, generated only for personal-garmin."""

from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException

from app.agent.contracts import LLMProviderName, TrainingPlan
from app.agent.graph import NoEvidenceError
from app.agent.llm import LLMError, ProviderNotAllowedError, build_llm_client
from app.agent.training_plan import generate_training_plan
from app.api.coach import PrescribeRequest, pooled_retriever, require_live_coach
from app.api.users import AppSettings, Pool, UserId
from app.db.history import fetch_history
from app.db.session import rls_transaction
from app.db.training_goal import fetch_training_goal
from app.db.training_plans import fetch_latest_training_plan, upsert_training_plan
from app.services.athlete_levels import refresh_levels
from app.services.training_plan import build_plan_inputs

router = APIRouter(tags=["training-plan"])


@router.get(
    "/api/v1/users/{user_id}/training-plan",
    operation_id="getTrainingPlan",
    responses={404: {"description": "No stored plan for this profile"}},
)
def get_training_plan(user_id: UserId, pool: Pool, settings: AppSettings) -> TrainingPlan:
    """Return the stored training plan for the athlete."""
    with rls_transaction(
        pool, user_id=user_id, enable_personal_profile=settings.personal_profile_enabled
    ) as conn:
        plan = fetch_latest_training_plan(conn, user_id)
    if plan is None:
        raise HTTPException(404, "TRAINING_PLAN_NOT_FOUND")
    return plan


@router.post(
    "/api/v1/training-plan/generate",
    operation_id="generateTrainingPlan",
    dependencies=[Depends(require_live_coach)],
    responses={
        400: {"description": "Provider not allowed in this environment"},
        403: {"description": "Demo plans are precalculated and read-only, or live is off"},
        404: {"description": "Unknown or hidden profile, or no data yet"},
        502: {"description": "The LLM provider rejected or failed the request"},
        503: {"description": "Database or knowledge base unavailable"},
    },
)
def generate_plan(
    body: PrescribeRequest,
    pool: Pool,
    settings: AppSettings,
    x_llm_provider: Annotated[LLMProviderName, Header()],
    # Never validated beyond presence, so a 422 can never echo it back.
    x_llm_api_key: Annotated[str, Header()] = "",
) -> TrainingPlan:
    """Generate and store a training plan for the athlete. Returns 502 if the provider fails."""
    try:
        llm = build_llm_client(x_llm_provider, x_llm_api_key, settings)
    except ProviderNotAllowedError:
        raise HTTPException(400, "LLM_PROVIDER_NOT_ALLOWED") from None
    if not x_llm_api_key and x_llm_provider != "local_openai_compatible":
        raise HTTPException(400, "LLM_API_KEY_REQUIRED")

    personal = settings.personal_profile_enabled
    with rls_transaction(pool, user_id=body.user_id, enable_personal_profile=personal) as conn:
        # The plan uses the levels as of the latest data (demo levels stay fixed).
        refresh_levels(conn, body.user_id)
        history = fetch_history(conn, body.user_id)
        goal = fetch_training_goal(conn, body.user_id)
    if history is None or not history.biometrics:
        raise HTTPException(404, "PROFILE_NOT_FOUND")
    if history.user.is_demo:
        raise HTTPException(403, "DEMO_PLAN_READ_ONLY")

    try:
        run = generate_training_plan(
            build_plan_inputs(history, goal),
            retrieve=pooled_retriever(pool),
            llm=llm,
            source_mode="live_byok",
        )
    except LLMError as error:
        raise HTTPException(502, str(error)) from None
    except NoEvidenceError:
        raise HTTPException(503, "KNOWLEDGE_BASE_EMPTY") from None

    with rls_transaction(pool, user_id=body.user_id, enable_personal_profile=personal) as conn:
        upsert_training_plan(conn, body.user_id, run.plan)
    return run.plan
