"""DB-01..DB-08 from docs/backend/03-DATABASE_SCHEMA_RLS.md section 8.

Needs DATABASE_OWNER_URL pointing at a migrated, disposable database.
Every test runs inside a transaction that is rolled back.
"""

import os
from collections.abc import Iterator

import psycopg
import pytest
from psycopg import errors

from app.db.session import require_rls_role

OWNER_URL = os.environ.get("DATABASE_OWNER_URL")
if not OWNER_URL and os.environ.get("CI"):
    raise RuntimeError("DATABASE_OWNER_URL is required in CI")
pytestmark = pytest.mark.skipif(not OWNER_URL, reason="DATABASE_OWNER_URL not set")

DEMO = "demo-optimo"
PERSONAL = "personal-garmin"
CHILD_TABLES = (
    "daily_biometrics",
    "workouts",
    "strength_sets",
    "daily_nutrition_logs",
    "daily_prescriptions",
)

SEED_USERS = """
INSERT INTO users (user_id, display_label, is_demo, is_personal, age_years, sex, weight_kg,
                   height_cm)
VALUES ('demo-optimo', 'Optimo', true, false, 30, 'male', 72, 178),
       ('demo-fatiga', 'Fatiga', true, false, 30, 'male', 72, 178),
       ('demo-doble', 'Doble', true, false, 30, 'male', 72, 178),
       ('personal-garmin', 'Personal', false, true, 30, 'male', 72, 178)
ON CONFLICT (user_id) DO NOTHING
"""

INSERT_BIOMETRICS = """
INSERT INTO daily_biometrics (user_id, metric_date, hrv_ms, hrv_metric_type, source_device)
VALUES (%s, '2000-01-01', 60, %s, 'test-device')
ON CONFLICT (user_id, metric_date) DO UPDATE SET hrv_ms = EXCLUDED.hrv_ms
"""

INSERT_NUTRITION = """
INSERT INTO daily_nutrition_logs (user_id, log_date, intake_kcal, protein_g, carbs_g, fat_g,
                                  micronutrients)
VALUES (%s, '2000-01-01', 2000, 100, 200, 60, %s::jsonb)
"""


@pytest.fixture
def conn() -> Iterator[psycopg.Connection]:
    with psycopg.connect(OWNER_URL) as connection:
        connection.execute(SEED_USERS)
        yield connection
        connection.rollback()


def act_as_app(conn: psycopg.Connection, user_id: str, *, personal: bool = False) -> None:
    conn.execute("SET LOCAL ROLE dailyfitness_app")
    conn.execute(
        "SELECT set_config('app.current_user_id', %s, true), "
        "set_config('app.allow_personal_profile', %s, true)",
        (user_id, "true" if personal else "false"),
    )


def test_db01_demo_insert_is_rejected(conn: psycopg.Connection) -> None:
    act_as_app(conn, DEMO)

    with pytest.raises(errors.InsufficientPrivilege, match="DEMO_IMMUTABLE"):
        conn.execute(INSERT_BIOMETRICS, (DEMO, "rmssd"))


def test_db01_demo_rows_are_invisible_to_update_and_delete(conn: psycopg.Connection) -> None:
    # RLS USING clauses filter demo rows before the trigger runs: 0 rows, no error.
    conn.execute(INSERT_BIOMETRICS, (DEMO, "rmssd"))
    act_as_app(conn, DEMO)

    assert conn.execute("UPDATE users SET weight_kg = 80").rowcount == 0
    assert conn.execute("UPDATE daily_biometrics SET hrv_ms = 1").rowcount == 0
    assert conn.execute("DELETE FROM daily_biometrics").rowcount == 0


def test_db02_personal_profile_is_hidden(conn: psycopg.Connection) -> None:
    conn.execute(INSERT_BIOMETRICS, (PERSONAL, "rmssd"))
    act_as_app(conn, PERSONAL)

    visible = conn.execute("SELECT user_id FROM users ORDER BY user_id").fetchall()

    ids = [row[0] for row in visible]
    assert PERSONAL not in ids
    assert {"demo-doble", "demo-fatiga", "demo-optimo"} <= set(ids)
    assert all(user_id.startswith("demo-") for user_id in ids)
    assert conn.execute("SELECT * FROM daily_biometrics").fetchall() == []


def test_db03_context_does_not_survive_the_transaction(conn: psycopg.Connection) -> None:
    conn.commit()
    act_as_app(conn, PERSONAL, personal=True)
    conn.commit()
    conn.execute("SET LOCAL ROLE dailyfitness_app")

    for table in CHILD_TABLES:
        assert conn.execute(f"SELECT * FROM {table}").fetchall() == []


def test_db04_hrv_metrics_cannot_be_mixed(conn: psycopg.Connection) -> None:
    with pytest.raises(errors.ForeignKeyViolation, match="fk_biometrics_homogeneous_hrv"):
        conn.execute(INSERT_BIOMETRICS, (PERSONAL, "sdnn"))


@pytest.mark.parametrize("payload", ['{"food_name": "avena"}', '{"iron_mg": "alto"}'])
def test_db05_free_text_micronutrients_are_rejected(conn: psycopg.Connection, payload: str) -> None:
    with pytest.raises(errors.CheckViolation):
        conn.execute(INSERT_NUTRITION, (PERSONAL, payload))


def test_db06_only_hnsw_vector_indexes_exist(conn: psycopg.Connection) -> None:
    rows = conn.execute(
        "SELECT tablename, indexdef FROM pg_indexes WHERE schemaname = 'public'"
    ).fetchall()

    assert any(table == "knowledge_chunks" and "USING hnsw" in ddl for table, ddl in rows)
    assert not any("ivfflat" in ddl.lower() for _, ddl in rows)


def test_db07_hybrid_search_is_deterministic(conn: psycopg.Connection) -> None:
    vector = "[" + ",".join(["1"] + ["0"] * 383) + "]"
    for suffix in ("b", "a"):
        conn.execute(
            "INSERT INTO knowledge_chunks (chunk_id, source_slug, source_title, domain, "
            "section_title, evidence_level, content, content_hash, embedding) "
            "VALUES (%s, 'test-source', 'Fuente', 'running', 'Seccion', 'guideline', "
            "'Contenido sintetico de prueba para recuperacion', %s, %s)",
            (f"test/{suffix}", suffix * 64, vector),
        )
    conn.execute(
        "INSERT INTO query_template_embeddings (template_key, target_domains, query_text, "
        "lexical_query, embedding) VALUES ('test_template', '{running}', "
        "'consulta sintetica', 'inexistente', %s)",
        (vector,),
    )
    act_as_app(conn, DEMO)
    query = "SELECT chunk_id FROM match_knowledge_chunks_by_template('test_template', 5)"

    first = conn.execute(query).fetchall()

    assert first == conn.execute(query).fetchall()
    assert [row[0] for row in first if row[0].startswith("test/")] == ["test/a", "test/b"]


def test_db08_personal_profile_can_persist_locally(conn: psycopg.Connection) -> None:
    act_as_app(conn, PERSONAL, personal=True)

    assert conn.execute(INSERT_BIOMETRICS, (PERSONAL, "rmssd")).rowcount == 1
    assert conn.execute(INSERT_BIOMETRICS, (PERSONAL, "rmssd")).rowcount == 1
    workout = conn.execute(
        "INSERT INTO workouts (user_id, workout_date, started_at, discipline, duration_min, "
        "srpe, source_device) VALUES (%s, '2000-01-01', now(), 'mobility', 20, 3, "
        "'test-device')",
        (PERSONAL,),
    )
    assert workout.rowcount == 1
    prescription = conn.execute(
        "INSERT INTO daily_prescriptions (user_id, prescription_date, source_mode, "
        "decision_status, discipline, session_title, duration_min, target_intensity, "
        "max_allowed_zone, nutrition_snapshot, physiology_snapshot, coach_rationale, "
        "llm_provider, llm_model) VALUES (%s, '2000-01-01', 'live_byok', 'rest', 'rest', "
        "'Descanso', 0, 'REST', 'REST', '{}', '{}', 'Descanso programado.', "
        "'local_openai_compatible', 'test-model')",
        (PERSONAL,),
    )
    assert prescription.rowcount == 1


def test_the_api_refuses_a_login_that_bypasses_rls() -> None:
    with psycopg.connect(OWNER_URL) as conn:
        with pytest.raises(errors.InsufficientPrivilege):
            require_rls_role(conn)
        conn.execute("SET ROLE dailyfitness_app")
        require_rls_role(conn)
