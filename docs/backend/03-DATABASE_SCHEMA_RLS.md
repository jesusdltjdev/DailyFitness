# 03 — Esquema de Base de Datos, Búsqueda Híbrida (`pgvector` HNSW + RRF) y Políticas RLS

- **Estado:** Vigente
- **Versión:** 1.2
- **Última revisión:** 2026-12-18
- **Responsable:** `jesusdltjdev`

| Campo | Valor |
| :--- | :--- |
| **Documento** | `docs/backend/03-DATABASE_SCHEMA_RLS.md` |
| **Estado** | Vigente (fuente única de persistencia y RAG; migraciones 001-017) |
| **Motor & Hosting** | Neon Free (`PostgreSQL 17`, región **UE**, PgBouncer *transaction pooling*) + Docker Compose local (`compose.yaml`) |
| **Consumidor** | `apps/api` (FastAPI + Psycopg 3 en Vercel Functions, región `fra1` Fráncfort) |
| **Extensión Vectorial** | `pgvector 0.8.7` — Índice **HNSW únicamente** (`vector(384)`, `vector_cosine_ops`, `hnsw.iterative_scan`) · **Veto absoluto a `IVFFlat`** |
| **Modelo Embeddings Offline** | `intfloat/multilingual-e5-small` (`384` dims, normalizado L2, ejecutado en local por `ingest_knowledge.py`) |
| **Cumplimiento & Seguridad** | RGPD (región UE) · Art. 50 EU AI Act · Cero texto libre (`RF-05`) · Cero claves BYOK en BD · Demo inmutable |
| **Trazabilidad** | `CU-01`, `CU-02`, `CU-03`, `CU-04`, `CU-05`, `RF-01..RF-12`, `RNF-01..RNF-09` |

---

## 1. Principios Arquitectónicos Bloqueados

1. **Sin Supabase Auth ni secretos BYOK en BD:** No existe tabla de credenciales ni registro público. Las cabeceras `X-LLM-API-Key` y `X-LLM-Provider` son estrictamente efímeras en la petición HTTP de FastAPI y nunca tocan PostgreSQL.
2. **BYOK Puro Multi-Proveedor con 0 MB de modelos en RAM:** Al no existir consultas de texto libre (`RF-05`), el Nodo 2 (*Query Synthesizer*) selecciona plantillas deterministas cuyos vectores precomputados residen en `query_template_embeddings`. Así, `apps/api` ejecuta búsqueda híbrida HNSW + `tsvector` RRF en vivo contra Neon con **0 claves cloud en servidor** y **0 MB de modelo de embeddings en memoria**.
3. **Aislamiento de entradas (*Zero Free-Text*, `RF-05`):** Ninguna tabla de usuario almacena notas, chat ni nombres de alimentos. `daily_nutrition_logs` persiste únicamente magnitudes numéricas (macros y mapa numérico validado de micronutrientes), y el feedback subjetivo se restringe a escalares numéricos (`srpe` `1–10` y `post_session_rating` `1–5`).
4. **Alineación exacta con `02-DOMAIN_MATH_ENGINE.md`:** El esquema garantiza en integridad referencial y restricciones `CHECK` los requisitos matemáticos del motor determinista:
   * Imposibilidad física de mezclar series `rmssd` y `sdnn` para un mismo usuario mediante clave foránea compuesta `(user_id, hrv_metric_type) -> users(user_id, preferred_hrv_metric)`.
   * Preservación obligatoria de `source_device` para atribución de `Garmin Personal API`.
   * Separación de carriles cardio (`zone_minutes` Z1–Z5 para `Edwards TRIMP`, `half_splits` y `speed_cv` para `EF`/`Pa:Hr`) y sistémico (`srpe`, `strength_sets` sobre los 4 grupos musculares cerrados).
5. **Inmutabilidad física Demo + Efimeridad de *Live (BYOK)* y `CU-05`:** Las filas de `demo-optimo`, `demo-fatiga`, `demo-doble` y `demo-inicio` son estrictamente de solo lectura para el rol de runtime (`dailyfitness_app`) mediante políticas RLS *transaction-scoped* y trigger bloqueante. `CU-05` corre en modo *stateless* y las ejecuciones *Live (BYOK)* sobre perfiles Demo son efímeras (0 escrituras en Neon para evitar colisiones entre evaluadores); únicamente `personal-garmin` en `APP_ENV=local` persiste lecturas Garmin y ejecuciones `live_byok`.

---

## 2. Diagrama Entidad-Relación

```mermaid
erDiagram
    users ||--o{ daily_biometrics : "tiene (14D demo / real)"
    users ||--o{ workouts : "registra"
    workouts ||--o{ strength_sets : "desglosa series"
    users ||--o{ strength_sets : "aislamiento RLS directo"
    users ||--o{ daily_nutrition_logs : "registra macros numericos"
    users ||--o{ daily_prescriptions : "almacena snapshots RAG"
    users ||--o{ weight_logs : "registra peso (1 por fecha)"
    users ||--o{ gym_routines : "guarda rutinas (máx. 10)"

    users {
        text user_id PK
        boolean is_demo
        boolean is_personal
        smallint age_years
        sex_type sex
        numeric weight_kg
        numeric height_cm
        numeric ffm_kg
        smallint hr_max
        smallint hr_rest
        numeric neat_factor
        smallint goal_delta_kcal
        hrv_metric_type preferred_hrv_metric
    }

    daily_biometrics {
        uuid id PK
        text user_id FK
        date metric_date
        numeric sleep_hours
        numeric sleep_efficiency_pct
        numeric hrv_ms
        hrv_metric_type hrv_metric_type FK
        numeric hr_rest_bpm
        text source_device
    }

    workouts {
        uuid id PK
        text user_id FK
        date workout_date
        timestamptz started_at
        workout_discipline discipline
        numeric duration_min
        smallint srpe
        smallint post_session_rating
        numeric distance_m
        numeric hr_avg_bpm
        boolean is_interval
        hr_zone_type primary_zone
        numeric speed_cv
        jsonb zone_minutes
        jsonb half_splits
        text source_device
    }

    strength_sets {
        uuid id PK
        uuid workout_id FK
        text user_id FK
        smallint set_order
        text exercise_id
        muscle_group_type primary_group
        muscle_group_type[] secondary_groups
        numeric weight_kg
        smallint reps
        load_convention_type load_convention
        boolean is_bilateral_pair
        boolean is_warmup
    }

    daily_nutrition_logs {
        uuid id PK
        text user_id FK
        date log_date
        numeric intake_kcal
        numeric protein_g
        numeric carbs_g
        numeric fat_g
        jsonb micronutrients
        fueling_profile_type planned_day_fueling_profile
        numeric planned_workout_kcal
        numeric planned_run_duration_min
        text source_device
    }

    daily_prescriptions {
        uuid id PK
        text user_id FK
        date prescription_date
        prescription_variant plan_variant
        prescription_source_mode source_mode
        decision_status_type decision_status
        prescription_discipline discipline
        jsonb safety_flags
        jsonb workout_blocks
        jsonb nutrition_snapshot
        jsonb physiology_snapshot
        jsonb citations
        text llm_provider
        text llm_model
    }

    knowledge_chunks {
        text chunk_id PK
        text source_slug
        knowledge_domain domain
        text content_hash UK
        vector_384 embedding
        tsvector search_tsv
    }

    query_template_embeddings {
        text template_key PK
        knowledge_domain[] target_domains
        text lexical_query
        vector_384 embedding
    }
```

---

## 3. DDL Completo (`PostgreSQL 17` + `pgvector 0.8.7`)

Migración canónica `apps/api/db/migrations/001_initial_schema.sql`, ejecutable tanto en **Neon Free (UE)** como en el contenedor local de `compose.yaml`.

### 3.1 Extensiones, Roles y Tipos Enumerados

```sql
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
```

### 3.2 Funciones Puras de Validación `JSONB` (Blindaje `RF-05` y Dominio)

Estas funciones `IMMUTABLE` se ejecutan dentro de restricciones `CHECK` para impedir que entren valores de texto libre o estructuras inválidas en las columnas `JSONB`.

```sql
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
```

### 3.3 Tablas de Usuarios, Biometría, Entrenamiento, Nutrición y Prescripciones

```sql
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
    protein_g_per_kg      NUMERIC(3,2) NOT NULL DEFAULT 1.80 CHECK (protein_g_per_kg BETWEEN 1.20 AND 2.60), -- 009: chk_users_protein_range, 1.60-2.20 (2.40 si goal_delta_kcal < 0)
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
```

> **Migración `002_planned_session.sql`:** añade a `daily_nutrition_logs` las columnas `planned_workout_kcal` y `planned_run_duration_min` (`NOT NULL DEFAULT 0`). El presupuesto calórico del día las necesita antes de que exista una prescripción.
>
> **Migración `003_planned_session_kind.sql`:** añade `planned_session_kind` (`rest`, `easy_run`, `quality_run`, `interval_run`, `long_run`, `strength`, `double_run_strength`; `NOT NULL DEFAULT 'rest'`). El Nodo 2 elige plantillas con ella y los *guardrails* de salida comprueban si la sesión planificada supera el techo de seguridad. En `D0`: `demo-optimo` = `quality_run`, `demo-fatiga` = `rest`, `demo-doble` = `double_run_strength`.

> **Migración `010_unrated_strength_sessions.sql`:** `workouts.srpe` admite `NULL` solo en `discipline = 'strength'` (`chk_workouts_unrated_strength`; el `CHECK` de rango `1–10` se mantiene) y se añade `srpe_rated_in_app BOOLEAN NOT NULL DEFAULT false`, que impide que una sincronización sustituya una valoración dada en la app. Aditiva e idempotente.
>
> **Migración `013_manual_interval_flag.sql`:** `workouts.interval_origin TEXT NOT NULL DEFAULT 'auto'` (`auto` o `manual`); una sincronización no sustituye un `is_interval` manual. Aditiva e idempotente.
>
> **Migración `014_auto_interval_result.sql`:** `workouts.auto_is_interval BOOLEAN` guarda el último resultado automático (se rellena donde el origen es `auto`); `DELETE .../runs/{run_id}/interval` lo restaura y devuelve el origen a `auto`. Si es `NULL` se conserva el valor actual hasta la siguiente sincronización. Aditiva e idempotente.

> **Migración `012_weight_log.sql` (peso, objetivo y perfil editable, 2026-12-08):**
> * Tabla `weight_logs (user_id, measured_on, weight_kg, body_fat_pct)` con clave primaria `(user_id, measured_on)`: un registro por fecha. Mismos `CHECK` de peso que `users`; `body_fat_pct` opcional en `[3, 60]`. RLS forzado con las mismas políticas y el mismo *trigger* de inmutabilidad Demo que el resto de tablas de usuario; el rol de runtime tiene `SELECT, INSERT, UPDATE` (no borra).
> * Migración `015_gym_routines.sql` (`RF-16`): `workouts.against_advice` (`false` por defecto; sesión de rutina en un día con veto de descanso) y tabla `gym_routines (id, user_id, position 1–10, name, is_fixed_name, exercises JSONB)`. Los ejercicios y sus series se leen y sustituyen enteros y los valida la API contra el catálogo cerrado. `UNIQUE (user_id, position)` diferida para reordenar; RLS forzado con las mismas políticas y *trigger* Demo; el rol de runtime tiene `SELECT, INSERT, UPDATE, DELETE`. Las sesiones no referencian la rutina: borrarla no las toca. `seed_base.sql` siembra 2 rutinas inventadas por perfil Demo.
> * `users.weight_kg` y `users.ffm_kg` reflejan el registro más reciente (fórmula en `02-DOMAIN_MATH_ENGINE.md` §2.6).
> * `users.hr_max_manual`: un `hr_max` escrito en Perfil no lo sobrescribe Garmin.
> * `users.profile_edited_at`: desde la primera edición en la app, `db/local/migrate.sh` deja de aplicar `personal_profile.local.sql`.

### 3.4 Tablas del Corpus RAG (`knowledge_chunks` y `query_template_embeddings`)

```sql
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
```

### 3.5 Índices Relacionales, Léxicos y Vectoriales (**HNSW Únicamente**)

```sql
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
```

> **Nota de ingeniería (`RNF-09`):** `IVFFlat` queda prohibido porque exige reentrenamiento manual de listas al crecer `knowledge/` y pierde *recall* bajo filtros `WHERE domain = ANY(...)`. Con `pgvector 0.8.7`, el índice **HNSW** combinado con `hnsw.iterative_scan = 'relaxed_order'` sigue explorando el grafo automáticamente hasta llenar el cupo `LIMIT` tras aplicar el filtro de dominio.

---

## 4. Búsqueda Híbrida HNSW + `tsvector` RRF (`match_knowledge_chunks`)

La fusión de rangos recíprocos (**RRF**, constante $k = 60$) combina la recuperación semántica (`embedding <=> p_query_embedding`) con la coincidencia léxica exacta (`ts_rank_cd` sobre `search_tsv`, crucial para términos exactos como `SWC2`, `ACWR`, `Pa:Hr`, `Z4`, `RED-S` o `Jeukendrup`).

Las opciones `SET hnsw.iterative_scan = 'relaxed_order'` y `SET hnsw.ef_search = '100'` se fijan a nivel de cabecera de función para que PostgreSQL las aplique y restaure de forma segura dentro de cada invocación sin contaminar conexiones del pool PgBouncer de Neon.

```sql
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

-- Wrapper de 1 único roundtrip para el Nodo 3 de LangGraph (Vercel fra1 -> Neon UE)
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
```

### Catálogo de Plantillas Deterministas (`query_template_embeddings`)

El script offline `scripts/ingest_knowledge.py` genera los vectores `384d` de `knowledge_chunks` y de estas plantillas con exactamente el mismo modelo (`intfloat/multilingual-e5-small`, prefijo `passage:` en chunks y `query:` en plantillas):

| `template_key` | `target_domains` | Señal de disparo determinista (Nodo 2) |
| :--- | :--- | :--- |
| `veto_critical_hrv_sleep` | `{recovery_nutrition, running}` | Flag `VETO_Z4_Z5` (HRV `< SWC2`, sueño `< 5 h` o saturación parasimpática) |
| `overload_acwr_spike` | `{running, strength, hybrid}` | Flag `OVERLOAD_SPIKE` (`ACWR > 1.50` + `sRPE >= 9` o `Monotony > 2.0`) |
| `modulate_z2_cardiac_drift` | `{running, recovery_nutrition}` | Flag `MODULATE_TO_Z2` (`SWC1` o `Pa:Hr > 8.0 %`) |
| `hybrid_interference_spacing` | `{hybrid, strength, running}` | Flag `HYBRID_SPACING` (fuerza `pierna` + carrera `> 60 min` o `Z4/Z5` en `< 24 h`) |
| `optimal_quality_running` | `{running, recovery_nutrition}` | Sin bloqueos P0/P1 + sesión planificada de umbral/calidad `Z3/Z4` |
| `double_session_fueling` | `{hybrid, recovery_nutrition}` | Jornada de doble sesión (`high_intensity_or_double`) + recarga CHO |
| `long_run_cho_protocol` | `{running, recovery_nutrition}` | Tirada larga planificada (`moderate_endurance` o `long_run_over_150m`, Jeukendrup/ACSM) |
| `reds_energy_floor_guard` | `{recovery_nutrition}` | Flag `REDS_FLOOR` (`kcal_raw < kcal_reds_floor`) |
| `cold_start_calibration` | `{running, strength, recovery_nutrition}` | Flag `COLD_START_SAFE` (`< 7` días de histórico — `EVAL-08`) |
| `planned_rest_adherence` | `{recovery_nutrition, hybrid}` | Día de descanso planificado (`plan_variant = 'total_rest'` o `EVAL-09`) |
| `strength_progression_dosing` | `{strength}` | Sesión del día de fuerza, o con fuerza en doble sesión, y algún grupo muscular con progresión relativa `< 0`; también es la plantilla de la sesión `strength` |
| `training_block_periodization` | `{running, hybrid, strength}` | Siempre que se genera el plan de 4 semanas (`POST /api/v1/training-plan/generate`, `PLAN_TEMPLATE` en `training_plan.py`); no se usa en la sesión del día |
| `race_goal_5k` | `{running}` | Objetivo `5k` en `CoachContext.goal` (corpus `knowledge/objetivo-*.md`) |
| `race_goal_half_marathon` | `{running, recovery_nutrition}` | Objetivo `half` (media maratón) |
| `race_goal_marathon` | `{running, recovery_nutrition}` | Objetivo `marathon` |
| `race_goal_hyrox` | `{hybrid, running, strength}` | Objetivo `hyrox` |

La tabla lista las 16 plantillas de `knowledge/query_templates.json`; la prueba `apps/api/tests/unit/test_query_templates_doc.py` falla si el número, las claves o los dominios de la tabla y del JSON dejan de coincidir. El Nodo 2 se queda con dos como máximo: primero los *flags* de seguridad, luego las señales del dominio, la sesión del día y por último el objetivo de carrera.

---

## 5. Aislamiento RLS e Inmutabilidad Demo (Compatible con Neon PgBouncer)

En **Neon Free**, las conexiones desde la API atraviesan **PgBouncer en modo *transaction pooling***. Por ello, queda prohibido usar variables de sesión (`SET app.current_user_id = ...`). Toda variable de contexto se inyecta con alcance estrictamente transaccional mediante `set_config(..., true)` (equivalente parametrizado a `SET LOCAL`).

### 5.1 Helpers *Fail-Closed* y Trigger de Inmutabilidad Demo

```sql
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
```

### 5.2 Políticas `FORCE ROW LEVEL SECURITY` y Permisos de Rol

```sql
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
--    SELECT permite listar siempre los 4 perfiles Demo públicos y oculta personal-garmin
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
```

### 5.3 Patrón de Integración en FastAPI (`apps/api/app/db/session.py`)

Toda petición de `apps/api` abre una transacción explícita y fija el contexto con `is_local = true` antes de ejecutar consultas:

```python
def bind_rls_context(conn: Connection, *, user_id: str, enable_personal_profile: bool) -> None:
    conn.execute(
        "SELECT set_config('app.current_user_id', %s, true), "
        "set_config('app.allow_personal_profile', %s, true)",
        (user_id, "true" if enable_personal_profile else "false"),
    )
```

Se usa Psycopg síncrono (FastAPI ejecuta estas rutas en su *threadpool*), con `prepare_threshold=None` por el PgBouncer de Neon.

| Operación en `apps/api` | Perfil activo | `APP_ENV` / `ENABLE_PERSONAL_PROFILE` | Escrituras en Neon |
| :--- | :--- | :--- | :--- |
| `GET /api/v1/users/{id}/dashboard` | `demo-*` | `production` (`false`) | `0` (solo `SELECT`, `< 200 ms` p95) |
| `POST /api/v1/nutrition/recalculate` (`CU-05`) | `demo-*` o `personal-garmin` | Cualquiera | `0` (cálculo *stateless* en `app/domain/`) |
| `POST /api/v1/coach/prescribe` (Modo `Live BYOK`) | `demo-*` | `production` (`false`) | `0` (respuesta efímera en HTTP; protege concurrencia) |
| `POST /api/v1/coach/prescribe` (Modo `Live`) | `personal-garmin` | `local` (`true`) | `UPSERT` en `daily_prescriptions` (`source_mode='live_byok'`) |
| `POST /api/v1/garmin/sync` | `personal-garmin` | `local` (`true`) | `UPSERT` idempotente en `daily_biometrics` y `workouts` (`source_device`) |

---

## 6. Estructura de `seed.sql` y Generación Reproducible de Snapshots RAG

Para cumplir `RF-01` (prescripciones Demo generadas por nuestro **propio grafo `LangGraph`** con citas reales en `pgvector`, nunca redactadas a mano) y mantener el repositorio auditable, la siembra se divide en dos artefactos idempotentes ejecutados bajo `dailyfitness_owner`:

1. **`apps/api/db/seed_base.sql`:** Inserta/actualiza los 4 perfiles en `users` y el historial biométrico, de sesiones (`workouts` + `strength_sets`) y nutricional numérico (`daily_nutrition_logs`) de **14 días coherentes** para `demo-optimo`, `demo-fatiga`, `demo-doble` y `demo-inicio` (días `D-13` a `D0`), más 4 semanas anteriores (2026-10-26 a 2026-11-22) solo con sesiones (`workouts`, `strength_sets`) y días previstos (`daily_nutrition_logs.planned_session_kind`), algunas sesiones previstas sin hacer, para el historial semanal de `CU-08`. Esas semanas no tienen noches y su volumen está ajustado (`past_scale`) para que `ACWR` y *Fitness Score* del día 14 no cambien. Cada perfil Demo lleva además su objetivo (migración `016`): `demo-optimo` 10K el 2027-04-18, `demo-fatiga` media maratón el 2027-03-21, `demo-doble` Hyrox el 2027-05-09 y `demo-inicio` 5K de principiante sin fecha; los cuatro tienen plan y prescripciones guardados (el escenario `missed_session` de `demo-inicio` se calcula en la petición, ADR-011).
2. **`apps/api/db/seed_demo_prescriptions.sql`:** Generado automáticamente por `scripts/generate_demo_snapshots.py` tras ejecutar `scripts/ingest_knowledge.py`. Invoca el grafo `LangGraph` real sobre el Día 14 de cada perfil Demo en sus **dos variantes** (`planned_workout` y `total_rest`) y exporta los `INSERT ... ON CONFLICT DO UPDATE` con `source_mode = 'precalculated'` y `chunk_id` verificados en `knowledge_chunks`.

**Nota de los *snapshots* (2026-12-13, 4 perfiles, regenerados tras el día de gimnasio ligero, #200; antes, tras la corrección de calidad del plan, #191):** generados con el modelo local `qwen3.5-9b-coach` (Ollama, sin razonamiento, 120 s por llamada, ADR-005) sobre *embeddings* reales. La estructura del plan de 4 semanas (semanas, tipo de semana, tipo de sesión de cada día y factor de volumen) sale del esqueleto determinista (`app/domain/plan_skeleton.py`: periodización de ADR-012 + patrón semanal de `cold_start_plan`); el modelo solo nombra el enfoque de las semanas de carga y cita la evidencia, y las reglas de espaciado, nivel y seguridad se siguen aplicando. Si la subida semanal supera el +10 %, el código baja el factor de esa semana, y una descarga posterior baja con ella (como máximo 0,7 de la semana de carga anterior). Los 4 planes fueron aceptados a la primera (sin *fallback*). Métrica de calidad del plan (`app/domain/plan_quality.py`; los días de calidad cuentan `quality_run` e `interval_run` y los de gimnasio `strength` y `double_run_strength`, historial incluido):

| Perfil | Min. de carrera por semana | Días de calidad | Días de gimnasio | Subida máx. | Descarga | Puesta a punto | Reglas |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :---: |
| `demo-optimo` | 160 / 160 / 160 / 110 | 2 / 1 / 1 / 1 | 3 / 2 / 2 / 2 | 0 % | sí | n/a | 25/26 |
| `demo-fatiga` | 344 / 255 / 255 / 180 | 1 / 2 / 2 / 1 | 3 / 0 / 0 / 0 | 0 % | sí | n/a | 25/26 |
| `demo-doble` | 217 / 180 / 195 / 120 | 1 / 1 / 1 / 1 | 4 / 2 / 2 / 2 | 8,3 % | sí | n/a | 25/25 |
| `demo-inicio` | 93 / 96 / 99 / 70 | 0 / 1 / 1 / 1 | 1 / 1 / 1 / 1 | 3,2 % | sí | n/a | 25/25 |

Antes de la corrección: `demo-doble` no tenía descarga (6 semanas de carga planas antes de la primera) y `demo-optimo` y `demo-doble` tenían 0 días de calidad en las semanas 2-4 (días de calidad 2/0/0/0 y 1/0/0/0). Ahora el tramo inicial largo lleva su propia descarga (ADR-012, aclaración) y el patrón semanal coloca 1 día de calidad por semana (2 para experimentados con 5 o más días de carrera) sin dos días duros seguidos; si la semana no admite a la vez la tirada larga, el día de calidad y dos días de gimnasio pesado (7 días admiten como mucho 3 días duros separados), el día de gimnasio pesado que choca pasa a ser una sesión ligera de tren superior (ADR-012, aclaración del día de gimnasio ligero), así que `demo-optimo` y `demo-doble` vuelven a tener 2 días de gimnasio en las semanas 2-4 (antes 1): uno pesado y uno ligero, que no cuenta como día duro y gasta menos (`demo-optimo` 312 y 195 kcal, `demo-doble` 260 y 163 kcal). La semana 1 incluye historial. Los 4 planes siguen aceptados a la primera. Fallos explicados: en `demo-optimo` y `demo-fatiga` la tirada larga del domingo de la semana 1 no cabe (el historial obliga a un día de descanso o ya hubo tirada larga esa semana). Ninguna carrera cae dentro de las 4 semanas, así que no se exige puesta a punto.

### 6.1 Matriz de los 5 usuarios sembrados: 4 Demo + perfil personal local (`seed_base.sql`)

| `user_id` | `is_demo` | `is_personal` | Antropometría / Basal | Estado del Día 14 (`D0`) | Variantes en `daily_prescriptions` (`precalculated`) |
| :--- | :---: | :---: | :--- | :--- | :--- |
| **`demo-optimo`** | `true` | `false` | `39a · female · 57.6 kg · 163 cm · ffm 45.1 kg · HR 54/185 · neat 1.35 · rmssd` | Sueño `7.86 h` (`91 %`), VHR `62 ms`, RHR `54 lpm`, `ACWR 1.08`, `sRPE 6`, rating `4/5`, *Fitness Score* `88/100` | 1) `planned_workout`: Calidad Umbral `Z4` `50 min` (`2246.5 kcal`, `373 g CH`) · 2) `total_rest`: Descanso total (`1766.5 kcal`, `202 g CH`) |
| **`demo-fatiga`** | `true` | `false` | `42a · male · 82.7 kg · 185 cm · ffm 70.1 kg · HR 56/180 · neat 1.45 · rmssd` | Sueño `4.46 h` (`67 %`), VHR `32 ms` (`< SWC2`), RHR `66 lpm` (`+9.4 lpm`), `ACWR 1.56`, `sRPE 9`, rating `2/5`, *Fitness Score* `45/100` | 1) `planned_workout`: Guardrail `VETO_Z4_Z5` + `OVERLOAD_SPIKE` → Descanso / Movilidad `Z1` (`2682.9 kcal`) · 2) `total_rest`: Descanso total (`2682.9 kcal`) |
| **`demo-doble`** | `true` | `false` | `27a · female · 67.9 kg · 174 cm · ffm 54.2 kg · HR 60/186 · neat 1.45 · rmssd` | Sueño `7.19 h` (`86 %`), VHR `83 ms`, RHR `60 lpm`, `ACWR 1.17`, `sRPE 6`, rating `4/5`, *Fitness Score* `82/100` | 1) `planned_workout`: Doble Sesión (`Z2 45 min` + Fuerza Tren Superior, `HYBRID_SPACING` por la pierna + carrera `> 60 min` de `D-1`, `2846.9 kcal`, `476 g CH`) · 2) `total_rest`: Descanso total (`2096.9 kcal`, `238 g CH`) |
| **`demo-inicio`** | `true` | `false` | `32a · male · 77.9 kg · 176 cm · ffm 60.0 kg · HR 66/184 · neat 1.45 · rmssd` · principiante, objetivo 5K sin fecha de carrera | Sin cifras KPI fijadas en pruebas (perfil principiante; `test_cu01_demo_metrics.py` lo usa en el historial semanal) | 1) `planned_workout` · 2) `total_rest` (regenerados el 2026-12-18 con `qwen4-swift`, ver cabecera de `seed_demo_prescriptions.sql`) |
| **`personal-garmin`** | `false` | `true` | Perfil personal real (oculto en producción vía `ENABLE_PERSONAL_PROFILE=false`) | Sincronizado bajo demanda en `APP_ENV=local` vía **Garmin Personal API** (`source_device` real preservado) | Ejecutado y persistido solo en local (`source_mode = 'live_byok'`) |

### 6.2 Contenido y Convenciones de `apps/api/db/seed_base.sql`

El archivo se genera con `apps/api/scripts/build_demo_seed.py` y no se edita a mano; una prueba unitaria falla si difiere del generador. Siembra solo datos de entrada (nunca KPIs): `2026-11-22` a `2026-12-05`, con series de `pecho_hombro`, `espalda`, `pierna` y `brazos_core`. `apps/api/tests/integration/test_cu01_demo_metrics.py` recalcula las cifras de §6.1 a través del dashboard.

* **`D0` (`2026-12-05`)** es el día a prescribir: tiene biometría y registro nutricional (con `planned_day_fueling_profile`, `planned_workout_kcal` y `planned_run_duration_min`), pero ninguna sesión.
* **Idempotencia:** `INSERT ... ON CONFLICT DO UPDATE`, más un borrado previo, limitado a cada perfil Demo, del historial que el generador ya no contiene.
* **`personal-garmin`:** `ON CONFLICT DO NOTHING`, para no sobrescribir el perfil real.

---

## 7. Orden Canónico de Inicialización (Local y Neon UE)

```bash
# 1. Aplicar las 17 migraciones en orden: esquema, índices HNSW, funciones RRF y RLS (rol dailyfitness_owner).
#    Es lo que hace CI. En Neon, scripts/setup_database.py (en apps/api) hace los pasos 1, 3 y la carga del 4, sin el perfil personal.
for f in apps/api/db/migrations/*.sql; do
  psql "$DATABASE_OWNER_URL" -v ON_ERROR_STOP=1 -f "$f"
done

# 2. Ingestar los 24 documentos de knowledge/ (63 fragmentos) + plantillas deterministas (embeddings locales 384d)
uv run --directory apps/api --group ingest python scripts/ingest_knowledge.py

# 3. Sembrar los 4 perfiles Demo (y el personal, solo local) con su historial
psql "$DATABASE_OWNER_URL" -v ON_ERROR_STOP=1 -f apps/api/db/seed_base.sql

# 4. Generar snapshots RAG reales (planned_workout + total_rest) con LangGraph y el modelo local
#    (Ollama, qwen3.5-9b-coach, ADR-005; LLM_LOCAL_BASE_URL y LLM_LOCAL_MODEL en el entorno del proceso)
uv run --directory apps/api python scripts/generate_demo_snapshots.py --provider local_openai_compatible
psql "$DATABASE_OWNER_URL" -v ON_ERROR_STOP=1 -f apps/api/db/seed_demo_prescriptions.sql
```

---

## 8. Matriz de Verificación Automatizada de Base de Datos (`pytest`)

Pruebas obligatorias de integración en `apps/api/tests/integration/test_db_schema_rls.py` (ejecutadas en CI sobre PostgreSQL 17 + `pgvector 0.8.7`):

| ID Test | Objetivo de Verificación | Aserción Esperada |
| :--- | :--- | :--- |
| **DB-01** | Inmutabilidad física de perfiles Demo (`RF-02`) | Como `dailyfitness_app` con `app.current_user_id='demo-optimo'`, un `INSERT` en las tablas de datos falla con `InsufficientPrivilege` (`SQLSTATE 42501`, `DEMO_IMMUTABLE`); `UPDATE` y `DELETE` sobre filas Demo afectan a `0` filas porque RLS las filtra antes de que actúe el trigger. |
| **DB-02** | Ocultación de `personal-garmin` en producción (`RF-03`) | Con `app.allow_personal_profile='false'`, `SELECT * FROM users` devuelve exactamente 4 filas (`demo-optimo`, `demo-fatiga`, `demo-doble`, `demo-inicio`) y cualquier consulta sobre `personal-garmin` devuelve `0` filas. |
| **DB-03** | Aislamiento entre transacciones (Neon PgBouncer) | Tras `COMMIT` de una transacción con `app.current_user_id='personal-garmin'` y `allow_personal_profile='true'`, una nueva transacción en la misma conexión sin `set_config` devuelve `0` filas en tablas de datos (*fail-closed*). |
| **DB-04** | Bloqueo de mezcla `RMSSD` vs. `SDNN` (`02-DOMAIN_MATH_ENGINE.md`) | Insertar una fila con `hrv_metric_type='sdnn'` para un usuario con `preferred_hrv_metric='rmssd'` falla con `ForeignKeyViolation` (`fk_biometrics_homogeneous_hrv`). |
| **DB-05** | Rechazo de texto libre en nutrición (`RF-05`) | Insertar `micronutrients='{"food_name": "avena"}'` o `{"iron_mg": "alto"}` falla con `CheckViolation` (`is_numeric_jsonb_object`). |
| **DB-06** | Cumplimiento de índice **HNSW únicamente** (`RNF-09`) | Consulta sobre `pg_indexes` confirma `indexdef ILIKE '%USING hnsw%'` en `knowledge_chunks` y `0` índices `ivfflat` en todo el esquema `public`. |
| **DB-07** | Determinismo de `match_knowledge_chunks` (`RNF-07`) | Dos ejecuciones consecutivas de `match_knowledge_chunks_by_template('veto_critical_hrv_sleep', 5)` devuelven exactamente la misma secuencia ordenada de `chunk_id` (`ORDER BY rrf_score DESC, chunk_id ASC`), y ante empate artificial de `rrf_score` prevalece `chunk_id ASC`. |
| **DB-08** | Persistencia local permitida para `personal-garmin` | Con `app.allow_personal_profile='true'` y `app.current_user_id='personal-garmin'`, `dailyfitness_app` puede hacer `UPSERT` en `daily_biometrics`, `workouts` (con `source_device`) y `daily_prescriptions` (`source_mode='live_byok'`). |