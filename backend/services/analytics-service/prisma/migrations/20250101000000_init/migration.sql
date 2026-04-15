-- ─────────────────────────────────────────────────────────────────────────────
-- Analytics service — initial schema
-- ─────────────────────────────────────────────────────────────────────────────

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─── child_profiles ──────────────────────────────────────────────────────────

CREATE TABLE "child_profiles" (
    "id"                    UUID         NOT NULL DEFAULT gen_random_uuid(),
    "user_id"               UUID         NOT NULL,
    "name"                  VARCHAR(50)  NOT NULL,
    "age_group"             VARCHAR(10)  NOT NULL DEFAULT 'child',
    "distance_threshold_cm" INTEGER      NOT NULL DEFAULT 100,
    "eating_detection"      BOOLEAN      NOT NULL DEFAULT FALSE,
    "sensitivity"           VARCHAR(10)  NOT NULL DEFAULT 'medium',
    "created_at"            TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT "child_profiles_pkey"              PRIMARY KEY ("id"),
    CONSTRAINT "child_profiles_age_group_check"   CHECK ("age_group"   IN ('toddler', 'child', 'preteen')),
    CONSTRAINT "child_profiles_sensitivity_check" CHECK ("sensitivity" IN ('low', 'medium', 'high')),
    CONSTRAINT "child_profiles_threshold_check"   CHECK ("distance_threshold_cm" BETWEEN 30 AND 300)
);

-- All profiles for a user — used on GET /profiles.
CREATE INDEX "child_profiles_user_id_idx"
    ON "child_profiles" ("user_id");

-- Profile count per user — used by the tier-gate (free ≤ 1, premium ≤ 5).
-- A partial index on user_id is sufficient; the service counts in application code.

-- ─── session_summaries ───────────────────────────────────────────────────────

CREATE TABLE "session_summaries" (
    "id"                     UUID    NOT NULL DEFAULT gen_random_uuid(),
    "child_profile_id"       UUID    NOT NULL,
    "session_date"           DATE    NOT NULL,
    "watch_duration_s"       INTEGER NOT NULL DEFAULT 0,
    "distance_violations"    INTEGER NOT NULL DEFAULT 0,
    "eating_violations"      INTEGER NOT NULL DEFAULT 0,
    "total_pause_duration_s" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "session_summaries_pkey"               PRIMARY KEY ("id"),
    CONSTRAINT "session_summaries_profile_fk"
        FOREIGN KEY ("child_profile_id")
        REFERENCES "child_profiles" ("id")
        ON DELETE CASCADE,
    CONSTRAINT "session_summaries_duration_check"      CHECK ("watch_duration_s"       >= 0),
    CONSTRAINT "session_summaries_dist_viol_check"     CHECK ("distance_violations"    >= 0),
    CONSTRAINT "session_summaries_eat_viol_check"      CHECK ("eating_violations"      >= 0),
    CONSTRAINT "session_summaries_pause_check"         CHECK ("total_pause_duration_s" >= 0)
);

-- Primary access pattern: all sessions for a profile ordered by date desc
-- (used for weekly/monthly report generation).
CREATE INDEX "session_summaries_profile_date_idx"
    ON "session_summaries" ("child_profile_id", "session_date" DESC);

-- Lookup sessions within a date range (ISO week / calendar month queries).
CREATE INDEX "session_summaries_date_idx"
    ON "session_summaries" ("session_date" DESC);

-- ─── user_preferences ────────────────────────────────────────────────────────

CREATE TABLE "user_preferences" (
    "id"                      UUID         NOT NULL DEFAULT gen_random_uuid(),
    "user_id"                 UUID         NOT NULL,
    "timezone"                VARCHAR(50)  NOT NULL DEFAULT 'UTC',
    "weekly_report_push"      BOOLEAN      NOT NULL DEFAULT TRUE,
    "subscription_alert_push" BOOLEAN      NOT NULL DEFAULT TRUE,
    "updated_at"              TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT "user_preferences_pkey"    PRIMARY KEY ("id"),
    CONSTRAINT "user_preferences_user_uk" UNIQUE ("user_id")
);
