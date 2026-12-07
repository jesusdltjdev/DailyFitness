-- Generated verbatim from docs/backend/03-DATABASE_SCHEMA_RLS.md (sections 3-5).

BEGIN;

-- ============================================================================
-- DailyFitness Web MVP — Initial Schema (PostgreSQL 17 + pgvector 0.8.7)
-- Ejecutado por el rol propietario: dailyfitness_owner
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Rol de runtime con privilegios mínimos (sin bypass RLS)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dailyfitness_app') THEN
        CREATE ROLE dailyfitness_app
            NOLOGIN
            NOSUPERUSER
            NOCREATEDB
            NOCREATEROLE
            INHERIT
            NOBYPASSRLS;
    END IF;
END
$$;

-- Enums cerrados alineados 1:1 con apps/api/app/domain/models.py
CREATE TYPE sex_type AS ENUM ('male', 'female', 'unspecified');
CREATE TYPE hrv_metric_type AS ENUM ('rmssd', 'sdnn');
CREATE TYPE muscle_group_type AS ENUM ('pecho_hombro', 'espalda', 'pierna', 'brazos_core');
CREATE TYPE load_convention_type AS ENUM ('total_load', 'per_hand');
CREATE TYPE hr_zone_type AS ENUM ('Z1', 'Z2', 'Z3', 'Z4', 'Z5');
CREATE TYPE allowed_zone_ceiling AS ENUM ('REST', 'Z1', 'Z2', 'Z3', 'Z5');
CREATE TYPE workout_discipline AS ENUM ('running', 'strength', 'mobility', 'other_cardio');
CREATE TYPE fueling_profile_type AS ENUM (
    'rest',
    'strength_or_easy_run',
    'moderate_endurance',
    'high_intensity_or_double',
    'long_run_over_150m'
);
CREATE TYPE prescription_variant AS ENUM ('planned_workout', 'total_rest');
CREATE TYPE prescription_source_mode AS ENUM ('precalculated', 'live_byok');
CREATE TYPE decision_status_type AS ENUM (
    'maintain_plan',
    'modify_intensity',
    'active_recovery',
    'rest'
);
CREATE TYPE prescription_discipline AS ENUM ('running', 'strength', 'hybrid', 'rest');
CREATE TYPE knowledge_domain AS ENUM (
    'running',
    'strength',
    'hybrid',
    'recovery_nutrition'
);

-- Garantiza que un objeto JSONB (p. ej. micronutrients) contenga únicamente
-- claves slug estrictas y valores escalares numéricos >= 0 (RF-05: cero texto libre).
CREATE OR REPLACE FUNCTION is_numeric_jsonb_object(payload JSONB)
RETURNS BOOLEAN
LANGUAGE SQL
IMMUTABLE
STRICT
AS $$
    SELECT
        jsonb_typeof(payload) = 'object'
        AND NOT EXISTS (
            SELECT 1
            FROM jsonb_each(payload) AS kv(k, v)
            WHERE kv.k !~ '^[a-z0-9_]{2,48}$'
               OR jsonb_typeof(kv.v) <> 'number'
               OR (kv.v::text)::numeric < 0
        );
$$;

-- Valida zone_minutes para Edwards TRIMP: exactamente claves z1..z5 con números >= 0.
CREATE OR REPLACE FUNCTION is_valid_zone_minutes(payload JSONB)
RETURNS BOOLEAN
LANGUAGE SQL
IMMUTABLE
STRICT
AS $$
    SELECT
        jsonb_typeof(payload) = 'object'
        AND (SELECT count(*) FROM jsonb_object_keys(payload)) = 5
        AND payload ?& ARRAY['z1', 'z2', 'z3', 'z4', 'z5']
        AND NOT EXISTS (
            SELECT 1
            FROM jsonb_each(payload) AS kv(k, v)
            WHERE jsonb_typeof(kv.v) <> 'number'
               OR (kv.v::text)::numeric < 0
               OR (kv.v::text)::numeric > 600
        );
$$;

-- Valida half_splits para Factor de Eficiencia (EF) y Desacoplamiento (Pa:Hr).
CREATE OR REPLACE FUNCTION is_valid_half_splits(payload JSONB)
RETURNS BOOLEAN
LANGUAGE SQL
IMMUTABLE
STRICT
AS $$
    SELECT
        jsonb_typeof(payload) = 'object'
        AND (SELECT count(*) FROM jsonb_object_keys(payload)) = 6
        AND payload ?& ARRAY[
            'half1_distance_m', 'half1_duration_min', 'half1_hr_avg',
            'half2_distance_m', 'half2_duration_min', 'half2_hr_avg'
        ]
        AND NOT EXISTS (
            SELECT 1
            FROM jsonb_each(payload) AS kv(k, v)
            WHERE jsonb_typeof(kv.v) <> 'number'
               OR (kv.v::text)::numeric <= 0
        );
$$;

-- 1. Perfiles de atleta (3 Demo públicos inmutables + 1 perfil personal local)
CREATE TABLE users (
    user_id               TEXT PRIMARY KEY CHECK (user_id ~ '^[a-z0-9-]{3,48}$'),
    display_label         TEXT NOT NULL CHECK (char_length(display_label) BETWEEN 2 AND 64),
    is_demo               BOOLEAN NOT NULL DEFAULT false,
    is_personal           BOOLEAN NOT NULL DEFAULT false,

    -- Parámetros basales requeridos por apps/api/app/domain/
    age_years             SMALLINT NOT NULL CHECK (age_years BETWEEN 14 AND 90),
    sex                   sex_type NOT NULL,
    weight_kg             NUMERIC(5,2) NOT NULL CHECK (weight_kg > 30.0 AND weight_kg < 250.0),
    height_cm             NUMERIC(5,2) NOT NULL CHECK (height_cm > 100.0 AND height_cm < 250.0),
    ffm_kg                NUMERIC(5,2) CHECK (ffm_kg IS NULL OR (ffm_kg > 20.0 AND ffm_kg < weight_kg)),
    hr_max                SMALLINT CHECK (hr_max IS NULL OR hr_max BETWEEN 120 AND 230),
    hr_rest               SMALLINT CHECK (hr_rest IS NULL OR hr_rest BETWEEN 30 AND 110),
    neat_factor           NUMERIC(3,2) NOT NULL DEFAULT 1.25 CHECK (neat_factor BETWEEN 1.15 AND 1.55),
    goal_delta_kcal       SMALLINT NOT NULL DEFAULT 0 CHECK (goal_delta_kcal BETWEEN -1000 AND 1000),
    target_sleep_hours    NUMERIC(3,1) NOT NULL DEFAULT 8.0 CHECK (target_sleep_hours BETWEEN 5.0 AND 12.0),
    protein_g_per_kg      NUMERIC(3,2) NOT NULL DEFAULT 1.80 CHECK (protein_g_per_kg BETWEEN 1.20 AND 2.60),
    preferred_hrv_metric  hrv_metric_type NOT NULL DEFAULT 'rmssd',

    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),

    -- Un perfil es o bien Demo o bien Personal (mutuamente excluyentes)
    CONSTRAINT chk_users_exclusive_type CHECK (is_demo <> is_personal),
    -- Regla de hr_zones.py: HR_max - HR_rest >= 40 lpm
    CONSTRAINT chk_users_hr_reserve CHECK (
        hr_max IS NULL OR hr_rest IS NULL OR (hr_max - hr_rest) >= 40
    ),
    -- Clave candidata para impedir mezcla RMSSD/SDNN en daily_biometrics
    CONSTRAINT uq_users_hrv_metric UNIQUE (user_id, preferred_hrv_metric)
);

-- 2. Biometría nocturna y recuperación diaria (1 fila por usuario y fecha)
CREATE TABLE daily_biometrics (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id               TEXT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    metric_date           DATE NOT NULL,

    sleep_hours           NUMERIC(4,2) CHECK (sleep_hours IS NULL OR (sleep_hours >= 0.0 AND sleep_hours <= 24.0)),
    sleep_efficiency_pct  NUMERIC(5,2) CHECK (sleep_efficiency_pct IS NULL OR (sleep_efficiency_pct >= 0.0 AND sleep_efficiency_pct <= 100.0)),
    hrv_ms                NUMERIC(6,2) CHECK (hrv_ms IS NULL OR hrv_ms > 0.0),
    hrv_metric_type       hrv_metric_type NOT NULL,
    hr_rest_bpm           NUMERIC(5,2) CHECK (hr_rest_bpm IS NULL OR (hr_rest_bpm >= 30.0 AND hr_rest_bpm <= 110.0)),

    -- Atribución obligatoria Garmin Personal API (ej. 'Garmin Forerunner 265')
    source_device         TEXT NOT NULL CHECK (char_length(source_device) BETWEEN 2 AND 80),
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT uq_daily_biometrics_user_date UNIQUE (user_id, metric_date),
    -- Bloqueo estructural de mezcla RMSSD vs. SDNN (02-DOMAIN_MATH_ENGINE.md §2.4)
    CONSTRAINT fk_biometrics_homogeneous_hrv
        FOREIGN KEY (user_id, hrv_metric_type)
        REFERENCES users(user_id, preferred_hrv_metric)
        ON UPDATE CASCADE
);

-- 3. Sesiones de entrenamiento (Running, Fuerza y sesiones híbridas; cero notas de texto)
CREATE TABLE workouts (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id               TEXT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    workout_date          DATE NOT NULL,
    started_at            TIMESTAMPTZ NOT NULL,
    discipline            workout_discipline NOT NULL,
    duration_min          NUMERIC(6,2) NOT NULL CHECK (duration_min > 0.0 AND duration_min <= 600.0),

    -- Feedback estrictamente escalar numérico (RF-05)
    srpe                  SMALLINT NOT NULL CHECK (srpe BETWEEN 1 AND 10),
    post_session_rating   SMALLINT CHECK (post_session_rating IS NULL OR post_session_rating BETWEEN 1 AND 5),
    session_adherence_pct NUMERIC(5,2) NOT NULL DEFAULT 100.00 CHECK (session_adherence_pct BETWEEN 0.0 AND 100.0),
    estimated_kcal        NUMERIC(6,1) CHECK (estimated_kcal IS NULL OR estimated_kcal >= 0.0),

    -- Telemetría cardiovascular y de eficiencia (running_efficiency.py + training_load.py)
    distance_m            NUMERIC(8,2) CHECK (distance_m IS NULL OR distance_m > 0.0),
    hr_avg_bpm            NUMERIC(5,2) CHECK (hr_avg_bpm IS NULL OR (hr_avg_bpm >= 40.0 AND hr_avg_bpm <= 230.0)),
    hr_max_bpm            NUMERIC(5,2) CHECK (hr_max_bpm IS NULL OR (hr_max_bpm >= 50.0 AND hr_max_bpm <= 240.0)),
    is_interval           BOOLEAN NOT NULL DEFAULT false,
    primary_zone          hr_zone_type,
    speed_cv              NUMERIC(5,4) CHECK (speed_cv IS NULL OR (speed_cv >= 0.0 AND speed_cv <= 1.0)),
    zone_minutes          JSONB CHECK (zone_minutes IS NULL OR is_valid_zone_minutes(zone_minutes)),
    half_splits           JSONB CHECK (half_splits IS NULL OR is_valid_half_splits(half_splits)),

    -- Atribución de dispositivo e idempotencia para sincronización Garmin Personal API
    source_device         TEXT NOT NULL CHECK (char_length(source_device) BETWEEN 2 AND 80),
    external_activity_id  TEXT CHECK (external_activity_id IS NULL OR external_activity_id ~ '^[A-Za-z0-9_:-]{3,96}$'),
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT uq_workouts_id_user UNIQUE (id, user_id),
    -- Coherencia obligatoria en sesiones de carrera
    CONSTRAINT chk_workouts_running_fields CHECK (
        discipline <> 'running'
        OR (
            distance_m IS NOT NULL
            AND hr_avg_bpm IS NOT NULL
            AND primary_zone IS NOT NULL
            AND speed_cv IS NOT NULL
            AND zone_minutes IS NOT NULL
        )
    )
);

-- 4. Series normalizadas de gimnasio (strength_progression.py: Epley e1RM + FractionalSets)
CREATE TABLE strength_sets (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workout_id            UUID NOT NULL,
    user_id               TEXT NOT NULL,
    set_order             SMALLINT NOT NULL CHECK (set_order > 0),
    exercise_id           TEXT NOT NULL CHECK (exercise_id ~ '^[a-z0-9_]{2,64}$'),
    primary_group         muscle_group_type NOT NULL,
    secondary_groups      muscle_group_type[] NOT NULL DEFAULT '{}',
    weight_kg             NUMERIC(6,2) NOT NULL CHECK (weight_kg >= 0.0 AND weight_kg <= 600.0),
    reps                  SMALLINT NOT NULL CHECK (reps BETWEEN 1 AND 100),
    load_convention       load_convention_type NOT NULL DEFAULT 'total_load',
    is_bilateral_pair     BOOLEAN NOT NULL DEFAULT false,
    is_warmup             BOOLEAN NOT NULL DEFAULT false,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),

    -- Garantiza pertenencia consistente del set al mismo user_id del workout y acelera RLS
    CONSTRAINT fk_strength_sets_workout_user
        FOREIGN KEY (workout_id, user_id)
        REFERENCES workouts(id, user_id)
        ON DELETE CASCADE,
    CONSTRAINT uq_strength_sets_order UNIQUE (workout_id, set_order),
    CONSTRAINT chk_strength_no_duplicate_primary CHECK (NOT (primary_group = ANY(secondary_groups)))
);

-- 5. Registro nutricional diario estrictamente numérico (RF-05: CERO nombres de alimentos)
CREATE TABLE daily_nutrition_logs (
    id                           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id                      TEXT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    log_date                     DATE NOT NULL,

    intake_kcal                  NUMERIC(6,1) NOT NULL CHECK (intake_kcal >= 0.0 AND intake_kcal <= 12000.0),
    protein_g                    NUMERIC(6,1) NOT NULL CHECK (protein_g >= 0.0 AND protein_g <= 600.0),
    carbs_g                      NUMERIC(6,1) NOT NULL CHECK (carbs_g >= 0.0 AND carbs_g <= 1500.0),
    fat_g                        NUMERIC(6,1) NOT NULL CHECK (fat_g >= 0.0 AND fat_g <= 400.0),
    fiber_g                      NUMERIC(5,1) CHECK (fiber_g IS NULL OR (fiber_g >= 0.0 AND fiber_g <= 200.0)),
    sodium_mg                    NUMERIC(7,1) CHECK (sodium_mg IS NULL OR (sodium_mg >= 0.0 AND sodium_mg <= 20000.0)),
    water_ml                     NUMERIC(6,1) CHECK (water_ml IS NULL OR (water_ml >= 0.0 AND water_ml <= 15000.0)),
    micronutrients               JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (is_numeric_jsonb_object(micronutrients)),

    planned_day_fueling_profile  fueling_profile_type NOT NULL DEFAULT 'strength_or_easy_run',
    source_device                TEXT NOT NULL DEFAULT 'numeric_macro_import' CHECK (char_length(source_device) BETWEEN 2 AND 80),
    created_at                   TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT uq_daily_nutrition_user_date UNIQUE (user_id, log_date)
);

-- 6. Prescripciones RAG diarias (snapshots precalculados de Demo + histórico local personal-garmin)
CREATE TABLE daily_prescriptions (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id               TEXT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    prescription_date     DATE NOT NULL,
    plan_variant          prescription_variant NOT NULL DEFAULT 'planned_workout',
    source_mode           prescription_source_mode NOT NULL DEFAULT 'precalculated',

    decision_status       decision_status_type NOT NULL,
    discipline            prescription_discipline NOT NULL,
    session_title         TEXT NOT NULL CHECK (char_length(session_title) BETWEEN 3 AND 160),
    duration_min          SMALLINT NOT NULL CHECK (duration_min >= 0 AND duration_min <= 480),
    target_intensity      TEXT NOT NULL CHECK (char_length(target_intensity) BETWEEN 2 AND 120),
    max_allowed_zone      allowed_zone_ceiling NOT NULL,

    -- Bloques estructurados validados por Pydantic v2 antes de insertar
    safety_flags          JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(safety_flags) = 'array'),
    workout_blocks        JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(workout_blocks) = 'array'),
    nutrition_snapshot    JSONB NOT NULL CHECK (jsonb_typeof(nutrition_snapshot) = 'object'),
    physiology_snapshot   JSONB NOT NULL CHECK (jsonb_typeof(physiology_snapshot) = 'object'),
    citations             JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(citations) = 'array'),
    coach_rationale       TEXT NOT NULL CHECK (char_length(coach_rationale) BETWEEN 10 AND 1200),

    -- Transparencia obligatoria Art. 50 EU AI Act (RNF-05)
    ai_disclaimer         TEXT NOT NULL DEFAULT 'Generado por IA · Orientación deportiva, no consejo médico',

    -- Trazabilidad del modelo (JAMÁS almacenar API keys BYOK)
    llm_provider          TEXT NOT NULL CHECK (llm_provider IN ('gemini', 'openai', 'local_openai_compatible')),
    llm_model             TEXT NOT NULL CHECK (char_length(llm_model) BETWEEN 2 AND 100),
    template_keys         TEXT[] NOT NULL DEFAULT '{}',
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT uq_prescriptions_user_date_variant_mode
        UNIQUE (user_id, prescription_date, plan_variant, source_mode)
);

-- 7. Corpus científico indexado en pgvector (embeddings offline 384d: intfloat/multilingual-e5-small)
CREATE TABLE knowledge_chunks (
    chunk_id          TEXT PRIMARY KEY CHECK (chunk_id ~ '^[a-z0-9_/-]{4,128}$'),
    source_slug       TEXT NOT NULL CHECK (source_slug ~ '^[a-z0-9_-]{3,96}$'),
    source_title      TEXT NOT NULL CHECK (char_length(source_title) BETWEEN 3 AND 200),
    domain            knowledge_domain NOT NULL,
    section_title     TEXT NOT NULL CHECK (char_length(section_title) BETWEEN 2 AND 200),
    evidence_level    TEXT NOT NULL CHECK (evidence_level IN ('consensus', 'meta_analysis', 'rct', 'guideline')),
    content           TEXT NOT NULL CHECK (char_length(content) BETWEEN 30 AND 6000),
    content_hash      CHAR(64) NOT NULL UNIQUE,
    metadata          JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
    embedding         vector(384) NOT NULL,
    embedding_model   TEXT NOT NULL DEFAULT 'intfloat/multilingual-e5-small',

    -- Columna léxica generada y almacenada para búsqueda híbrida RRF
    search_tsv        tsvector GENERATED ALWAYS AS (
        setweight(to_tsvector('spanish', coalesce(source_title, '')), 'A') ||
        setweight(to_tsvector('spanish', coalesce(section_title, '')), 'B') ||
        setweight(to_tsvector('spanish', coalesce(content, '')), 'C')
    ) STORED,

    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. Vectores precomputados de las plantillas deterministas del Nodo 2 (BYOK puro sin clave de embeddings)
CREATE TABLE query_template_embeddings (
    template_key      TEXT PRIMARY KEY CHECK (template_key ~ '^[a-z0-9_]{3,96}$'),
    target_domains    knowledge_domain[] NOT NULL CHECK (cardinality(target_domains) >= 1),
    query_text        TEXT NOT NULL CHECK (char_length(query_text) BETWEEN 10 AND 1000),
    lexical_query     TEXT NOT NULL CHECK (char_length(lexical_query) BETWEEN 3 AND 300),
    embedding         vector(384) NOT NULL,
    embedding_model   TEXT NOT NULL DEFAULT 'intfloat/multilingual-e5-small',
    template_version  TEXT NOT NULL DEFAULT 'v1',
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Índices relacionales para lectura < 200 ms p95 de ventanas de 14/28 días
CREATE INDEX idx_daily_biometrics_user_date_desc
    ON daily_biometrics (user_id, metric_date DESC);

CREATE INDEX idx_workouts_user_date_desc
    ON workouts (user_id, workout_date DESC, started_at DESC);

CREATE UNIQUE INDEX uq_workouts_user_external_activity
    ON workouts (user_id, external_activity_id)
    WHERE external_activity_id IS NOT NULL;

CREATE INDEX idx_strength_sets_user_group_exercise
    ON strength_sets (user_id, primary_group, exercise_id);

CREATE INDEX idx_daily_nutrition_user_date_desc
    ON daily_nutrition_logs (user_id, log_date DESC);

CREATE INDEX idx_daily_prescriptions_lookup
    ON daily_prescriptions (user_id, prescription_date DESC, plan_variant, source_mode);

-- Índice de filtro de dominio sobre el corpus RAG
CREATE INDEX idx_knowledge_chunks_domain
    ON knowledge_chunks (domain);

-- Índice léxico GIN sobre tsvector generado
CREATE INDEX idx_knowledge_chunks_search_tsv_gin
    ON knowledge_chunks USING gin (search_tsv);

-- Índice vectorial HNSW ÚNICO permitido (VETO ESTRICTO A IVFFlat — RNF-09)
CREATE INDEX idx_knowledge_chunks_embedding_hnsw
    ON knowledge_chunks
    USING hnsw (embedding vector_cosine_ops)
    WITH (m = 16, ef_construction = 128);

CREATE OR REPLACE FUNCTION match_knowledge_chunks(
    p_query_embedding  vector(384),
    p_lexical_query    TEXT,
    p_filter_domains   knowledge_domain[] DEFAULT NULL,
    p_match_count      INT DEFAULT 5,
    p_rrf_k            INT DEFAULT 60,
    p_candidate_pool   INT DEFAULT 30
)
RETURNS TABLE (
    chunk_id           TEXT,
    source_slug        TEXT,
    source_title       TEXT,
    domain             knowledge_domain,
    section_title      TEXT,
    evidence_level     TEXT,
    content            TEXT,
    metadata           JSONB,
    cosine_similarity  DOUBLE PRECISION,
    lexical_rank_score DOUBLE PRECISION,
    rrf_score          DOUBLE PRECISION
)
LANGUAGE SQL
STABLE
SET hnsw.iterative_scan = 'relaxed_order'
SET hnsw.ef_search = '100'
AS $$
    WITH query_norm AS (
        SELECT
            NULLIF(trim(coalesce(p_lexical_query, '')), '') AS clean_lex
    ),
    vector_candidates AS (
        SELECT
            kc.chunk_id,
            (1.0 - (kc.embedding <=> p_query_embedding))::double precision AS cosine_similarity,
            row_number() OVER (
                ORDER BY kc.embedding <=> p_query_embedding ASC, kc.chunk_id ASC
            ) AS vec_rank
        FROM knowledge_chunks kc
        WHERE p_filter_domains IS NULL OR kc.domain = ANY(p_filter_domains)
        ORDER BY kc.embedding <=> p_query_embedding ASC, kc.chunk_id ASC
        LIMIT p_candidate_pool
    ),
    lexical_candidates AS (
        SELECT
            kc.chunk_id,
            ts_rank_cd(
                kc.search_tsv,
                websearch_to_tsquery('spanish', qn.clean_lex)
            )::double precision AS lexical_rank_score,
            row_number() OVER (
                ORDER BY
                    ts_rank_cd(kc.search_tsv, websearch_to_tsquery('spanish', qn.clean_lex)) DESC,
                    kc.chunk_id ASC
            ) AS lex_rank
        FROM knowledge_chunks kc
        CROSS JOIN query_norm qn
        WHERE qn.clean_lex IS NOT NULL
          AND (p_filter_domains IS NULL OR kc.domain = ANY(p_filter_domains))
          AND kc.search_tsv @@ websearch_to_tsquery('spanish', qn.clean_lex)
        ORDER BY
            ts_rank_cd(kc.search_tsv, websearch_to_tsquery('spanish', qn.clean_lex)) DESC,
            kc.chunk_id ASC
        LIMIT p_candidate_pool
    ),
    fused AS (
        SELECT
            coalesce(v.chunk_id, l.chunk_id) AS chunk_id,
            coalesce(v.cosine_similarity, 0.0)::double precision AS cosine_similarity,
            coalesce(l.lexical_rank_score, 0.0)::double precision AS lexical_rank_score,
            (
                coalesce(1.0 / (p_rrf_k + v.vec_rank), 0.0) +
                coalesce(1.0 / (p_rrf_k + l.lex_rank), 0.0)
            )::double precision AS rrf_score
        FROM vector_candidates v
        FULL OUTER JOIN lexical_candidates l
            ON v.chunk_id = l.chunk_id
    )
    SELECT
        kc.chunk_id,
        kc.source_slug,
        kc.source_title,
        kc.domain,
        kc.section_title,
        kc.evidence_level,
        kc.content,
        kc.metadata,
        f.cosine_similarity,
        f.lexical_rank_score,
        f.rrf_score
    FROM fused f
    JOIN knowledge_chunks kc
        ON kc.chunk_id = f.chunk_id
    ORDER BY f.rrf_score DESC, kc.chunk_id ASC
    LIMIT p_match_count;
$$;

-- Wrapper de 1 único roundtrip para el Nodo 3 de LangGraph (Cloud Run Madrid -> Neon UE)
CREATE OR REPLACE FUNCTION match_knowledge_chunks_by_template(
    p_template_key     TEXT,
    p_match_count      INT DEFAULT 5,
    p_rrf_k            INT DEFAULT 60
)
RETURNS TABLE (
    chunk_id           TEXT,
    source_slug        TEXT,
    source_title       TEXT,
    domain             knowledge_domain,
    section_title      TEXT,
    evidence_level     TEXT,
    content            TEXT,
    metadata           JSONB,
    cosine_similarity  DOUBLE PRECISION,
    lexical_rank_score DOUBLE PRECISION,
    rrf_score          DOUBLE PRECISION
)
LANGUAGE SQL
STABLE
AS $$
    SELECT m.*
    FROM query_template_embeddings qte
    CROSS JOIN LATERAL match_knowledge_chunks(
        qte.embedding,
        qte.lexical_query,
        qte.target_domains,
        p_match_count,
        p_rrf_k
    ) AS m
    WHERE qte.template_key = p_template_key
    ORDER BY m.rrf_score DESC, m.chunk_id ASC;
$$;

-- Lectura segura de variables transaccionales (fail-closed si no se fijaron)
CREATE OR REPLACE FUNCTION app_current_user_id()
RETURNS TEXT
LANGUAGE SQL
STABLE
AS $$
    SELECT nullif(current_setting('app.current_user_id', true), '');
$$;

CREATE OR REPLACE FUNCTION app_allow_personal_profile()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
AS $$
    SELECT coalesce(current_setting('app.allow_personal_profile', true), 'false') = 'true';
$$;

-- Trigger de defensa en profundidad: impide cualquier mutación sobre filas is_demo = true
-- cuando la conexión opera bajo el rol de runtime dailyfitness_app.
CREATE OR REPLACE FUNCTION guard_demo_immutability()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_target_user_id TEXT;
    v_is_demo        BOOLEAN;
BEGIN
    -- El propietario (migraciones / seed.sql) puede sembrar explícitamente
    IF current_user <> 'dailyfitness_app' THEN
        RETURN COALESCE(NEW, OLD);
    END IF;

    IF TG_TABLE_NAME = 'users' THEN
        IF TG_OP = 'INSERT' THEN
            IF NEW.is_demo THEN
                RAISE EXCEPTION 'DEMO_IMMUTABLE: Cannot insert demo user (%) via runtime role.', NEW.user_id
                    USING ERRCODE = '42501';
            END IF;
            RETURN NEW;
        ELSIF TG_OP = 'UPDATE' THEN
            IF OLD.is_demo OR NEW.is_demo OR (OLD.is_personal IS DISTINCT FROM NEW.is_personal) THEN
                RAISE EXCEPTION 'DEMO_IMMUTABLE: Cannot mutate demo or profile flags for (%).', OLD.user_id
                    USING ERRCODE = '42501';
            END IF;
            RETURN NEW;
        ELSE
            IF OLD.is_demo THEN
                RAISE EXCEPTION 'DEMO_IMMUTABLE: Cannot delete demo user (%).', OLD.user_id
                    USING ERRCODE = '42501';
            END IF;
            RETURN OLD;
        END IF;
    END IF;

    v_target_user_id := COALESCE(NEW.user_id, OLD.user_id);

    SELECT u.is_demo INTO v_is_demo
    FROM users u
    WHERE u.user_id = v_target_user_id;

    IF coalesce(v_is_demo, false) THEN
        RAISE EXCEPTION 'DEMO_IMMUTABLE: Table % is strictly read-only for demo user (%).',
            TG_TABLE_NAME, v_target_user_id
            USING ERRCODE = '42501';
    END IF;

    -- En UPDATE también bloquea mover una fila personal hacia un user_id demo
    IF TG_OP = 'UPDATE' AND OLD.user_id IS DISTINCT FROM NEW.user_id THEN
        SELECT u.is_demo INTO v_is_demo
        FROM users u
        WHERE u.user_id = OLD.user_id;

        IF coalesce(v_is_demo, false) THEN
            RAISE EXCEPTION 'DEMO_IMMUTABLE: Cannot reassign demo row in %.', TG_TABLE_NAME
                USING ERRCODE = '42501';
        END IF;
    END IF;

    RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trg_guard_demo_users
    BEFORE INSERT OR UPDATE OR DELETE ON users
    FOR EACH ROW EXECUTE FUNCTION guard_demo_immutability();

CREATE TRIGGER trg_guard_demo_biometrics
    BEFORE INSERT OR UPDATE OR DELETE ON daily_biometrics
    FOR EACH ROW EXECUTE FUNCTION guard_demo_immutability();

CREATE TRIGGER trg_guard_demo_workouts
    BEFORE INSERT OR UPDATE OR DELETE ON workouts
    FOR EACH ROW EXECUTE FUNCTION guard_demo_immutability();

CREATE TRIGGER trg_guard_demo_strength_sets
    BEFORE INSERT OR UPDATE OR DELETE ON strength_sets
    FOR EACH ROW EXECUTE FUNCTION guard_demo_immutability();

CREATE TRIGGER trg_guard_demo_nutrition
    BEFORE INSERT OR UPDATE OR DELETE ON daily_nutrition_logs
    FOR EACH ROW EXECUTE FUNCTION guard_demo_immutability();

CREATE TRIGGER trg_guard_demo_prescriptions
    BEFORE INSERT OR UPDATE OR DELETE ON daily_prescriptions
    FOR EACH ROW EXECUTE FUNCTION guard_demo_immutability();

-- Activar y forzar RLS en todas las tablas con datos de usuario
ALTER TABLE users                ENABLE ROW LEVEL SECURITY;
ALTER TABLE users                FORCE  ROW LEVEL SECURITY;
ALTER TABLE daily_biometrics     ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_biometrics     FORCE  ROW LEVEL SECURITY;
ALTER TABLE workouts             ENABLE ROW LEVEL SECURITY;
ALTER TABLE workouts             FORCE  ROW LEVEL SECURITY;
ALTER TABLE strength_sets        ENABLE ROW LEVEL SECURITY;
ALTER TABLE strength_sets        FORCE  ROW LEVEL SECURITY;
ALTER TABLE daily_nutrition_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_nutrition_logs FORCE  ROW LEVEL SECURITY;
ALTER TABLE daily_prescriptions  ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_prescriptions  FORCE  ROW LEVEL SECURITY;

-- 1) Políticas sobre users:
--    SELECT permite listar siempre los 3 perfiles Demo públicos y oculta personal-garmin
--    salvo cuando app.allow_personal_profile = 'true' (solo APP_ENV=local).
CREATE POLICY pol_users_select ON users
    FOR SELECT TO dailyfitness_app
    USING (
        is_demo = true
        OR (is_personal = true AND app_allow_personal_profile() = true)
    );

--    UPDATE solo sobre el perfil personal en modo local (ej. actualizar peso/HR basal).
CREATE POLICY pol_users_update_personal ON users
    FOR UPDATE TO dailyfitness_app
    USING (
        is_demo = false
        AND is_personal = true
        AND app_allow_personal_profile() = true
        AND user_id = app_current_user_id()
    )
    WITH CHECK (
        is_demo = false
        AND is_personal = true
        AND app_allow_personal_profile() = true
        AND user_id = app_current_user_id()
    );

-- 2) Función auxiliar para evitar duplicación de predicados en las 5 tablas hijas
CREATE OR REPLACE FUNCTION can_read_user_row(p_user_id TEXT)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
AS $$
    SELECT
        p_user_id = app_current_user_id()
        AND EXISTS (
            SELECT 1
            FROM users u
            WHERE u.user_id = p_user_id
              AND (
                  u.is_demo = true
                  OR (u.is_personal = true AND app_allow_personal_profile() = true)
              )
        );
$$;

CREATE OR REPLACE FUNCTION can_write_personal_row(p_user_id TEXT)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
AS $$
    SELECT
        p_user_id = app_current_user_id()
        AND app_allow_personal_profile() = true
        AND EXISTS (
            SELECT 1
            FROM users u
            WHERE u.user_id = p_user_id
              AND u.is_demo = false
              AND u.is_personal = true
        );
$$;

-- Políticas unificadas sobre daily_biometrics, workouts, strength_sets,
-- daily_nutrition_logs y daily_prescriptions
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'daily_biometrics',
        'workouts',
        'strength_sets',
        'daily_nutrition_logs',
        'daily_prescriptions'
    ]
    LOOP
        EXECUTE format(
            'CREATE POLICY pol_%I_select ON %I FOR SELECT TO dailyfitness_app USING (can_read_user_row(user_id));',
            tbl, tbl
        );
        EXECUTE format(
            'CREATE POLICY pol_%I_insert ON %I FOR INSERT TO dailyfitness_app WITH CHECK (can_write_personal_row(user_id));',
            tbl, tbl
        );
        EXECUTE format(
            'CREATE POLICY pol_%I_update ON %I FOR UPDATE TO dailyfitness_app USING (can_write_personal_row(user_id)) WITH CHECK (can_write_personal_row(user_id));',
            tbl, tbl
        );
        EXECUTE format(
            'CREATE POLICY pol_%I_delete ON %I FOR DELETE TO dailyfitness_app USING (can_write_personal_row(user_id));',
            tbl, tbl
        );
    END LOOP;
END
$$;

-- Permisos de principio de mínimo privilegio para dailyfitness_app
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO dailyfitness_app;

-- Corpus RAG: estrictamente solo lectura en runtime (ingesta offline con dailyfitness_owner)
GRANT SELECT ON knowledge_chunks, query_template_embeddings TO dailyfitness_app;
GRANT EXECUTE ON FUNCTION
    match_knowledge_chunks(vector, TEXT, knowledge_domain[], INT, INT, INT),
    match_knowledge_chunks_by_template(TEXT, INT, INT),
    app_current_user_id(),
    app_allow_personal_profile(),
    can_read_user_row(TEXT),
    can_write_personal_row(TEXT)
TO dailyfitness_app;

-- Tablas de usuario (restringidas por RLS + trigger guard_demo_immutability)
GRANT SELECT, UPDATE ON users TO dailyfitness_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON
    daily_biometrics,
    workouts,
    strength_sets,
    daily_nutrition_logs,
    daily_prescriptions
TO dailyfitness_app;

COMMIT;
