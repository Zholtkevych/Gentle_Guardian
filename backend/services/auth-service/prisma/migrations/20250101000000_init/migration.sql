-- ─────────────────────────────────────────────────────────────────────────────
-- Auth service — initial schema
-- ─────────────────────────────────────────────────────────────────────────────

-- gen_random_uuid() is built-in since PostgreSQL 13.
-- Enable pgcrypto for environments that still need it (e.g. Amazon RDS PG 12).
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─── users ───────────────────────────────────────────────────────────────────

CREATE TABLE "users" (
    "id"            UUID          NOT NULL DEFAULT gen_random_uuid(),
    "email"         VARCHAR(320)  NOT NULL,
    "password_hash" VARCHAR(72)   NOT NULL,
    "tier"          VARCHAR(10)   NOT NULL DEFAULT 'free',
    "platform"      VARCHAR(10)   NOT NULL,
    "timezone"      VARCHAR(50)   NOT NULL,
    "created_at"    TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    "deleted_at"    TIMESTAMPTZ,

    CONSTRAINT "users_pkey"          PRIMARY KEY ("id"),
    CONSTRAINT "users_tier_check"    CHECK ("tier" IN ('free', 'premium')),
    CONSTRAINT "users_platform_check" CHECK ("platform" IN ('ios', 'android'))
);

-- Unique index on email — only over non-deleted rows so a deleted user can
-- re-register with the same address.
CREATE UNIQUE INDEX "users_email_key"
    ON "users" ("email")
    WHERE "deleted_at" IS NULL;

-- Partial index to make the deleted_at filter fast in auth checks.
CREATE INDEX "users_active_idx"
    ON "users" ("id")
    WHERE "deleted_at" IS NULL;

-- ─── refresh_tokens ───────────────────────────────────────────────────────────

CREATE TABLE "refresh_tokens" (
    "id"           UUID         NOT NULL DEFAULT gen_random_uuid(),
    "user_id"      UUID         NOT NULL,
    "token_hash"   VARCHAR(72)  NOT NULL,
    "expires_at"   TIMESTAMPTZ  NOT NULL,
    "created_at"   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- Unique lookup by hashed token value (used on every /auth/refresh call).
CREATE UNIQUE INDEX "refresh_tokens_token_hash_key"
    ON "refresh_tokens" ("token_hash");

-- All active tokens for a user (used by revokeAll on account delete / logout all).
CREATE INDEX "refresh_tokens_user_id_idx"
    ON "refresh_tokens" ("user_id");

-- Partial index for non-expired tokens — fast cleanup of expired rows.
CREATE INDEX "refresh_tokens_expires_at_idx"
    ON "refresh_tokens" ("expires_at")
    WHERE "expires_at" > NOW();
