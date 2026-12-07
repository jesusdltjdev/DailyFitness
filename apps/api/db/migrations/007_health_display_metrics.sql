-- Display-only Garmin values for the Salud screens. Never read by the domain engine or the AI.
-- Additive and idempotent (db/local/migrate.sh re-applies it); the table's RLS policies and demo guard already cover the new columns.
ALTER TABLE daily_biometrics
    ADD COLUMN IF NOT EXISTS sleep_score        SMALLINT CHECK (sleep_score BETWEEN 0 AND 100),
    ADD COLUMN IF NOT EXISTS sleep_deep_min     SMALLINT CHECK (sleep_deep_min BETWEEN 0 AND 1440),
    ADD COLUMN IF NOT EXISTS sleep_light_min    SMALLINT CHECK (sleep_light_min BETWEEN 0 AND 1440),
    ADD COLUMN IF NOT EXISTS sleep_rem_min      SMALLINT CHECK (sleep_rem_min BETWEEN 0 AND 1440),
    ADD COLUMN IF NOT EXISTS sleep_awake_min    SMALLINT CHECK (sleep_awake_min BETWEEN 0 AND 1440),
    -- Wall-clock time where the athlete slept, so no time zone.
    ADD COLUMN IF NOT EXISTS sleep_start_local  TIMESTAMP,
    ADD COLUMN IF NOT EXISTS sleep_end_local    TIMESTAMP,
    ADD COLUMN IF NOT EXISTS sleep_hr_avg_bpm   NUMERIC(5,2) CHECK (sleep_hr_avg_bpm BETWEEN 25 AND 150),
    ADD COLUMN IF NOT EXISTS sleep_respiration  NUMERIC(4,1) CHECK (sleep_respiration BETWEEN 4 AND 60),
    ADD COLUMN IF NOT EXISTS sleep_spo2_pct     NUMERIC(5,2) CHECK (sleep_spo2_pct BETWEEN 50 AND 100),
    ADD COLUMN IF NOT EXISTS steps              INTEGER CHECK (steps BETWEEN 0 AND 200000),
    ADD COLUMN IF NOT EXISTS step_goal          INTEGER CHECK (step_goal BETWEEN 1 AND 200000),
    ADD COLUMN IF NOT EXISTS steps_distance_m   NUMERIC(8,1) CHECK (steps_distance_m BETWEEN 0 AND 300000),
    ADD COLUMN IF NOT EXISTS fitness_age        NUMERIC(4,1) CHECK (fitness_age BETWEEN 10 AND 100);
