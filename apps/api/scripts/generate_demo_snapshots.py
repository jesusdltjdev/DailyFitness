"""Runs the real coach graph on D0 of each demo profile and writes the precalculated snapshots:
the 4-week plan (RF-14) first, then today's prescription for each variant.

The plan's structure (weeks, week kinds, every day's session kind and volume factor) comes from
the deterministic skeleton (`app/domain/plan_skeleton.py`, ADR-012); the model only names the
focus of the loading weeks and cites the evidence, and the spacing, level and safety rules
still run. The plan-quality metric (`app/domain/plan_quality.py`) is printed for every plan.

Needs the knowledge base ingested with real embeddings and an LLM. A hosted provider reads
its key from SNAPSHOT_LLM_API_KEY (never printed or written). The local model needs
LLM_LOCAL_BASE_URL and LLM_LOCAL_MODEL in the process environment.

Usage:
  uv run --env-file ../../.env python scripts/generate_demo_snapshots.py --provider gemini
  uv run python scripts/generate_demo_snapshots.py --provider local_openai_compatible
Then load the output as the owner role (schema doc section 7):
  psql "$DATABASE_OWNER_URL" -v ON_ERROR_STOP=1 -f db/seed_demo_prescriptions.sql
"""

import argparse
import os
import sys
from pathlib import Path

import psycopg
from psycopg import ClientCursor

API_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(API_ROOT))

from app.agent.contracts import DailyPrescription, PlanVariant  # noqa: E402
from app.agent.graph import prescribe  # noqa: E402
from app.agent.llm import build_llm_client  # noqa: E402
from app.agent.retriever import sql_retriever  # noqa: E402
from app.agent.skeleton_plan import (  # noqa: E402
    assess_training_plan,
    generate_skeleton_plan,
    recent_run_km_per_week,
    skeleton_answers,
)
from app.config import Settings  # noqa: E402
from app.db.history import fetch_history  # noqa: E402
from app.db.prescriptions import UPSERT, prescription_params  # noqa: E402
from app.db.session import bind_rls_context  # noqa: E402
from app.db.training_goal import fetch_training_goal  # noqa: E402
from app.db.training_plans import UPSERT as PLAN_UPSERT  # noqa: E402
from app.db.training_plans import plan_params  # noqa: E402
from app.domain.plan_quality import PlanQuality  # noqa: E402
from app.services.dashboard import build_coach_context  # noqa: E402
from app.services.training_plan import build_plan_inputs  # noqa: E402

OUTPUT = API_ROOT / "db" / "seed_demo_prescriptions.sql"
DEMOS = ("demo-optimo", "demo-fatiga", "demo-doble", "demo-inicio")
VARIANTS: tuple[PlanVariant, ...] = ("planned_workout", "total_rest")
SNAPSHOT_TABLES = ("training_plans", "daily_prescriptions")


def clear_demo_snapshots_sql() -> str:
    """Drops every stored plan and prescription of the demos, so applying the file
    leaves only its own rows. It runs in the same transaction as the inserts."""
    demos = ", ".join(f"'{user_id}'" for user_id in DEMOS)
    deletes = [f"DELETE FROM {table} WHERE user_id IN ({demos});" for table in SNAPSHOT_TABLES]
    return "\n".join(deletes) + "\n"


def generate(conn: psycopg.Connection, settings: Settings, provider: str, api_key: str) -> str:
    llm = build_llm_client(provider, api_key, settings)
    retrieve = sql_retriever(conn)
    # Also inside this rolled-back transaction: older snapshots must not feed the new ones.
    statements = [clear_demo_snapshots_sql()]
    conn.execute(statements[0])
    for user_id in DEMOS:
        bind_rls_context(conn, user_id=user_id, enable_personal_profile=False)
        history = fetch_history(conn, user_id)
        if history is None or not history.biometrics:
            sys.exit(f"{user_id} has no data: load db/seed_base.sql first.")
        goal = fetch_training_goal(conn, user_id)
        if goal is None:
            sys.exit(f"{user_id} has no training goal: load db/seed_base.sql first.")
        inputs = build_plan_inputs(history)
        answers = skeleton_answers(
            goal, inputs, recent_run_km_per_week(history.workouts, inputs.context.as_of)
        )
        result = generate_skeleton_plan(
            inputs, answers, retrieve=retrieve, llm=llm, source_mode="precalculated"
        )
        plan = result.run
        print(f"{user_id} plan: {plan.outcome} {'; '.join(plan.violations)}".rstrip())
        quality = assess_training_plan(plan.plan, result.skeleton, goal)
        print(f"{user_id} quality: {quality_line(quality)}")
        params = plan_params(user_id, plan.plan)
        statements.append(render_sql(conn, PLAN_UPSERT, params))
        # Stored inside this rolled-back transaction so today's context reads the plan.
        conn.execute(PLAN_UPSERT, params)
        history = fetch_history(conn, user_id)
        for variant in VARIANTS:
            run = prescribe(
                build_coach_context(history, variant),
                retrieve=retrieve,
                llm=llm,
                source_mode="precalculated",
            )
            print(f"{user_id} {variant}: {run.prescription.decision_status} ({run.result.outcome})")
            statements.append(render(conn, user_id, run.prescription))
    return (
        "-- GENERATED by scripts/generate_demo_snapshots.py. Do not edit by hand.\n"
        f"-- Provider: {llm.provider} · model: {llm.model}. Run as dailyfitness_owner.\n"
        "BEGIN;\n\n" + "\n".join(statements) + "\nCOMMIT;\n"
    )


def quality_line(quality: PlanQuality) -> str:
    minutes = "/".join(f"{m:g}" for m in quality.weekly_run_minutes)
    quality_days = "/".join(str(count) for count in quality.weekly_quality_days)
    gym_days = "/".join(str(count) for count in quality.weekly_gym_days)
    taper = ("yes" if quality.taper_present else "NO") if quality.taper_required else "n/a"
    return (
        f"weekly run min {minutes}; quality days {quality_days}; gym days {gym_days}; "
        f"max rise {quality.max_increase_pct:g} %; "
        f"deload {'yes' if quality.deload_present else 'NO'}; taper {taper}; "
        f"rules {quality.rules_passed}/{quality.rules_checked}"
        + (f" ({'; '.join(quality.failures)})" if quality.failures else "")
    )


def render(conn: psycopg.Connection, user_id: str, prescription: DailyPrescription) -> str:
    return render_sql(conn, UPSERT, prescription_params(user_id, prescription))


def render_sql(conn: psycopg.Connection, query: str, params: dict[str, object]) -> str:
    return ClientCursor(conn).mogrify(query, params).strip() + ";\n"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument(
        "--provider", required=True, choices=["gemini", "openai", "local_openai_compatible"]
    )
    parser.add_argument("--out", type=Path, default=OUTPUT)
    args = parser.parse_args()
    url = os.environ.get("DATABASE_OWNER_URL")
    api_key = os.environ.get("SNAPSHOT_LLM_API_KEY", "")
    if not url:
        sys.exit("DATABASE_OWNER_URL is required (owner role).")
    if not api_key and args.provider != "local_openai_compatible":
        sys.exit("SNAPSHOT_LLM_API_KEY is required for this provider.")
    settings = Settings(app_env="local")
    with psycopg.connect(url) as conn:
        sql = generate(conn, settings, args.provider, api_key)
        conn.rollback()
    args.out.write_text(sql, encoding="utf-8", newline="\n")
    print(f"Wrote {args.out}")


if __name__ == "__main__":
    main()
