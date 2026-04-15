-- ─────────────────────────────────────────────────────────────────────────────
-- Subscription service — initial schema
-- ─────────────────────────────────────────────────────────────────────────────

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─── subscriptions ───────────────────────────────────────────────────────────
-- One active subscription row per user.  Historical rows are kept for audit;
-- only the row with the latest expires_at is considered "active" in queries.

CREATE TABLE "subscriptions" (
    "id"             UUID         NOT NULL DEFAULT gen_random_uuid(),
    "user_id"        UUID         NOT NULL,
    "store"          VARCHAR(15)  NOT NULL,
    "product_id"     VARCHAR(100) NOT NULL,
    "original_tx_id" VARCHAR(200) NOT NULL,
    "status"         VARCHAR(20)  NOT NULL,
    "expires_at"     TIMESTAMPTZ  NOT NULL,
    "created_at"     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    "updated_at"     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT "subscriptions_pkey"            PRIMARY KEY ("id"),
    CONSTRAINT "subscriptions_tx_unique"       UNIQUE ("original_tx_id"),
    CONSTRAINT "subscriptions_store_check"     CHECK ("store"   IN ('apple', 'google')),
    CONSTRAINT "subscriptions_status_check"    CHECK ("status"  IN (
        'active', 'expired', 'grace_period',
        'billing_retry', 'paused', 'revoked', 'refunded'
    ))
);

-- Fetch the current subscription for a user (most common read path).
CREATE INDEX "subscriptions_user_id_idx"
    ON "subscriptions" ("user_id");

-- Partial index for active + grace-period rows — powers the Redis cache rebuild.
CREATE INDEX "subscriptions_active_idx"
    ON "subscriptions" ("user_id", "expires_at" DESC)
    WHERE "status" IN ('active', 'grace_period');

-- ─── iap_events ──────────────────────────────────────────────────────────────
-- Immutable audit log of every App Store / Play Store server notification.

CREATE TABLE "iap_events" (
    "id"             UUID         NOT NULL DEFAULT gen_random_uuid(),
    "user_id"        UUID         NOT NULL,
    "event_name"     VARCHAR(60)  NOT NULL,
    "store"          VARCHAR(10)  NOT NULL,
    "product_id"     VARCHAR(100) NOT NULL,
    "transaction_id" VARCHAR(200) NOT NULL,
    "original_tx_id" VARCHAR(200),
    "tier_before"    VARCHAR(10),
    "tier_after"     VARCHAR(10),
    "raw_payload"    JSONB        NOT NULL,
    "occurred_at"    TIMESTAMPTZ  NOT NULL,
    "recorded_at"    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT "iap_events_pkey"         PRIMARY KEY ("id"),
    CONSTRAINT "iap_events_store_check"  CHECK ("store" IN ('apple', 'google'))
);

-- Audit trail per user ordered chronologically.
CREATE INDEX "iap_events_user_occurred_idx"
    ON "iap_events" ("user_id", "occurred_at" DESC);

-- Idempotency check — prevent double-processing the same transaction.
CREATE INDEX "iap_events_tx_id_idx"
    ON "iap_events" ("transaction_id");

-- ─── push_tokens ─────────────────────────────────────────────────────────────
-- One row per (user × platform). Upserted on app launch / permission grant.

CREATE TABLE "push_tokens" (
    "id"         UUID         NOT NULL DEFAULT gen_random_uuid(),
    "user_id"    UUID         NOT NULL,
    "token"      VARCHAR(500) NOT NULL,
    "platform"   VARCHAR(10)  NOT NULL,
    "updated_at" TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT "push_tokens_pkey"             PRIMARY KEY ("id"),
    CONSTRAINT "push_tokens_user_platform_uk" UNIQUE ("user_id", "platform"),
    CONSTRAINT "push_tokens_platform_check"   CHECK ("platform" IN ('ios', 'android'))
);

-- All tokens for a user (a user may have both an iOS and an Android device).
CREATE INDEX "push_tokens_user_id_idx"
    ON "push_tokens" ("user_id");
