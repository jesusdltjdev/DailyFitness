-- Shared daily budget of the server-paid live demo (audit M2). One counter per UTC day and scope,
-- so every API instance spends from the same cap: scope 'global' is the whole demo, any other
-- scope is a per-client key, the HMAC-SHA256 of the client IP under a secret and the day (the
-- key differs every day: rows of different days cannot be linked). No raw IP, no user id, no
-- link to any users row; the table is not row-level secured because no athlete data lives in it.
-- The API deletes rows older than 7 days on every write. Additive and idempotent (db/local/migrate.sh
-- re-applies it). The runtime role gets exactly what the UPSERT needs on this table; the demo
-- rows, their RLS policies and the demo guard are untouched.
BEGIN;

CREATE TABLE IF NOT EXISTS live_budget_usage (
    day   DATE NOT NULL,
    scope TEXT NOT NULL CHECK (scope = 'global' OR scope ~ '^[0-9a-f]{64}$'),
    calls INTEGER NOT NULL CHECK (calls >= 0),
    PRIMARY KEY (day, scope)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON live_budget_usage TO dailyfitness_app;

COMMIT;
