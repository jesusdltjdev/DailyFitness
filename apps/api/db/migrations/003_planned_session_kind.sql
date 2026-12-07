-- Kind of session planned for a day. The coach graph (CU-03) needs it to pick query
-- templates and to tell whether the plan exceeds the safety ceiling. Additive only.
CREATE TYPE planned_session_kind AS ENUM (
    'rest',
    'easy_run',
    'quality_run',
    'interval_run',
    'long_run',
    'strength',
    'double_run_strength'
);

ALTER TABLE daily_nutrition_logs
    ADD COLUMN planned_session_kind planned_session_kind NOT NULL DEFAULT 'rest';
