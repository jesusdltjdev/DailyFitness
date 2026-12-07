-- Display-only Garmin values for the Salud screens. Never read by the domain engine or the AI.
-- Additive; the table's RLS policies and demo guard already cover the new columns.
ALTER TABLE daily_biometrics
    ADD COLUMN sleep_score        SMALLINT CHECK (sleep_score BETWEEN 0 AND 100),
    ADD COLUMN sleep_deep_min     SMALLINT CHECK (sleep_deep_min BETWEEN 0 AND 1440),
    ADD COLUMN sleep_light_min    SMALLINT CHECK (sleep_light_min BETWEEN 0 AND 1440),
    ADD COLUMN sleep_rem_min      SMALLINT CHECK (sleep_rem_min BETWEEN 0 AND 1440),
    ADD COLUMN sleep_awake_min    SMALLINT CHECK (sleep_awake_min BETWEEN 0 AND 1440),
    -- Wall-clock time where the athlete slept, so no time zone.
    ADD COLUMN sleep_start_local  TIMESTAMP,
    ADD COLUMN sleep_end_local    TIMESTAMP,
    ADD COLUMN sleep_hr_avg_bpm   NUMERIC(5,2) CHECK (sleep_hr_avg_bpm BETWEEN 25 AND 150),
    ADD COLUMN sleep_respiration  NUMERIC(4,1) CHECK (sleep_respiration BETWEEN 4 AND 60),
    ADD COLUMN sleep_spo2_pct     NUMERIC(5,2) CHECK (sleep_spo2_pct BETWEEN 50 AND 100),
    ADD COLUMN steps              INTEGER CHECK (steps BETWEEN 0 AND 200000),
    ADD COLUMN step_goal          INTEGER CHECK (step_goal BETWEEN 1 AND 200000),
    ADD COLUMN steps_distance_m   NUMERIC(8,1) CHECK (steps_distance_m BETWEEN 0 AND 300000),
    ADD COLUMN fitness_age        NUMERIC(4,1) CHECK (fitness_age BETWEEN 10 AND 100);
