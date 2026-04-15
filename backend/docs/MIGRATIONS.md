# Database Migrations

Gentle Guardian uses **Prisma Migrate** for schema management. Each microservice owns its own PostgreSQL database — migrations are isolated per service and never cross database boundaries.

---

## Table of Contents

1. [Overview](#overview)
2. [Service databases](#service-databases)
3. [Running migrations](#running-migrations)
4. [Creating a new migration](#creating-a-new-migration)
5. [Schema reference](#schema-reference)
   - [auth-service](#auth-service)
   - [analytics-service](#analytics-service)
   - [subscription-service](#subscription-service)
6. [Design decisions](#design-decisions)

---

## Overview

```
backend/
└── services/
    ├── auth-service/prisma/
    │   ├── schema.prisma
    │   └── migrations/
    │       ├── migration_lock.toml
    │       └── 20250101000000_init/
    │           └── migration.sql
    │
    ├── analytics-service/prisma/
    │   ├── schema.prisma
    │   └── migrations/
    │       ├── migration_lock.toml
    │       └── 20250101000000_init/
    │           └── migration.sql
    │
    └── subscription-service/prisma/
        ├── schema.prisma
        └── migrations/
            ├── migration_lock.toml
            └── 20250101000000_init/
                └── migration.sql
```

> **report-service** has no migrations. It reads directly from the analytics database using a read-only connection — it owns no tables and never writes.

`migration_lock.toml` is auto-managed by Prisma. Never edit it manually — commit it as-is.

---

## Service databases

| Service | Database | Port (local dev) | Owns migrations |
|---|---|---|---|
| auth-service | `auth_db` | 5432 | Yes |
| analytics-service | `analytics_db` | 5433 | Yes |
| report-service | `analytics_db` | 5433 | No — read-only |
| subscription-service | `subscription_db` | 5434 | Yes |
| api-gateway | — | — | No DB |
| notification-service | — | — | No DB |

---

## Running migrations

All commands run from the `backend/` directory.

### Apply all pending migrations (all services)

```bash
npm run migrate
```

Safe for production. Equivalent to `prisma migrate deploy` per service. Never prompts, never resets, never generates new migration files.

### Apply migrations for a single service

```bash
bash scripts/migrate.sh deploy auth-service
bash scripts/migrate.sh deploy analytics-service
bash scripts/migrate.sh deploy subscription-service
```

### Check migration status

```bash
npm run migrate:status
```

Shows which migrations are applied and which are pending for every service.

```
▶ [auth-service] migrate status
✓ 20250101000000_init  applied

▶ [analytics-service] migrate status
✓ 20250101000000_init  applied

▶ [subscription-service] migrate status
✓ 20250101000000_init  applied
```

### Regenerate Prisma clients (after schema changes)

```bash
npm run db:generate
```

Runs `prisma generate` for all services. Required after editing any `schema.prisma` file.

### Reset (development only)

```bash
npm run migrate:reset                        # all services
bash scripts/migrate.sh reset auth-service  # single service
```

Drops the schema and re-applies all migrations from scratch. **Blocked when `NODE_ENV=production`.**

---

## Creating a new migration

1. **Edit the Prisma schema** for the relevant service.

   ```bash
   # Example: add last_login_at to users in auth-service
   vim services/auth-service/prisma/schema.prisma
   ```

2. **Generate the migration file** from the schema diff.

   ```bash
   bash scripts/migrate.sh dev auth-service add_last_login_at
   # creates: services/auth-service/prisma/migrations/20250XYZ_add_last_login_at/migration.sql
   ```

3. **Review the generated SQL** before committing. Add any indexes or constraints that Prisma would not generate automatically.

4. **Regenerate the Prisma client.**

   ```bash
   npm run db:generate
   ```

5. **Commit both files** — `schema.prisma` and the new `migrations/` folder.

> Migration files are immutable once merged to `main`. Never edit a migration that has been applied to any environment. Create a new migration instead.

---

## Schema reference

### auth-service

**Database:** `auth_db`

#### `users`

Stores parent accounts. Supports soft-delete: `deleted_at` is set on account deletion, the row is never physically removed.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK, default `gen_random_uuid()` | |
| `email` | `VARCHAR(320)` | Unique (partial — active only) | RFC 5321 max length |
| `password_hash` | `VARCHAR(72)` | NOT NULL | bcrypt output, max 72 chars |
| `tier` | `VARCHAR(10)` | CHECK `free\|premium` | Mirrors subscription status |
| `platform` | `VARCHAR(10)` | CHECK `ios\|android` | Registration platform |
| `timezone` | `VARCHAR(50)` | NOT NULL | IANA timezone string |
| `created_at` | `TIMESTAMPTZ` | default `NOW()` | |
| `deleted_at` | `TIMESTAMPTZ` | nullable | Set on soft-delete |

**Indexes:**

| Name | Columns | Type | Purpose |
|---|---|---|---|
| `users_email_key` | `email` WHERE `deleted_at IS NULL` | Unique partial | Login lookup; allows re-registration after deletion |
| `users_active_idx` | `id` WHERE `deleted_at IS NULL` | Partial | Fast active-user checks |

---

#### `refresh_tokens`

Single-use rotating refresh tokens. Each `/auth/refresh` call consumes the current token and issues a new one. The hash is stored, never the raw token.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK | |
| `user_id` | `UUID` | NOT NULL | References `users.id` (no FK — cross-service boundary) |
| `token_hash` | `VARCHAR(72)` | Unique | bcrypt hash of the token |
| `expires_at` | `TIMESTAMPTZ` | NOT NULL | 30 days from issuance |
| `created_at` | `TIMESTAMPTZ` | default `NOW()` | |

**Indexes:**

| Name | Columns | Type | Purpose |
|---|---|---|---|
| `refresh_tokens_token_hash_key` | `token_hash` | Unique | O(1) lookup on every refresh call |
| `refresh_tokens_user_id_idx` | `user_id` | Standard | Revoke all tokens for a user (logout-all / account delete) |
| `refresh_tokens_expires_at_idx` | `expires_at` WHERE `expires_at > NOW()` | Partial | Efficient expired-token cleanup job |

---

### analytics-service

**Database:** `analytics_db`

#### `child_profiles`

One row per child. A free account may have at most 1 profile; premium up to 5. This limit is enforced in application code, not at the database level.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK | |
| `user_id` | `UUID` | NOT NULL | Parent account ID (no FK — auth DB is separate) |
| `name` | `VARCHAR(50)` | NOT NULL | Display name |
| `age_group` | `VARCHAR(10)` | CHECK `toddler\|child\|preteen` | Used to set default threshold |
| `distance_threshold_cm` | `INTEGER` | CHECK 30–300 | Pause trigger distance in cm |
| `eating_detection` | `BOOLEAN` | default `false` | Premium feature flag |
| `sensitivity` | `VARCHAR(10)` | CHECK `low\|medium\|high` | Debounce aggressiveness |
| `created_at` | `TIMESTAMPTZ` | default `NOW()` | |

**Indexes:**

| Name | Columns | Purpose |
|---|---|---|
| `child_profiles_user_id_idx` | `user_id` | `GET /profiles` — all profiles for a parent |

---

#### `session_summaries`

One row per monitoring session. Stores aggregate counters — no per-frame data is ever persisted (privacy-by-design).

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK | |
| `child_profile_id` | `UUID` | FK → `child_profiles(id)` ON DELETE CASCADE | |
| `session_date` | `DATE` | NOT NULL | Calendar date of the session |
| `watch_duration_s` | `INTEGER` | CHECK ≥ 0 | Total seconds the video was playing |
| `distance_violations` | `INTEGER` | CHECK ≥ 0 | Times video paused for distance |
| `eating_violations` | `INTEGER` | CHECK ≥ 0 | Times video paused for eating |
| `total_pause_duration_s` | `INTEGER` | CHECK ≥ 0 | Total seconds paused across all reasons |

**Cascade:** deleting a `child_profile` row automatically deletes all its `session_summaries`.

**Indexes:**

| Name | Columns | Purpose |
|---|---|---|
| `session_summaries_profile_date_idx` | `(child_profile_id, session_date DESC)` | Weekly/monthly report aggregation |
| `session_summaries_date_idx` | `session_date DESC` | Cross-profile date-range queries |

---

#### `user_preferences`

One row per user, upserted on first use. Controls push notification opt-ins.

| Column | Type | Notes |
|---|---|---|
| `id` | `UUID` | PK |
| `user_id` | `UUID` | Unique — one row per user |
| `timezone` | `VARCHAR(50)` | Used to schedule weekly report push at local midnight |
| `weekly_report_push` | `BOOLEAN` | default `true` |
| `subscription_alert_push` | `BOOLEAN` | default `true` |
| `updated_at` | `TIMESTAMPTZ` | Auto-updated by Prisma |

---

### subscription-service

**Database:** `subscription_db`

#### `subscriptions`

Current subscription state per user. Multiple rows may exist over time (renewals, plan changes). The active row is the one with the highest `expires_at` where `status IN ('active', 'grace_period')`.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK | |
| `user_id` | `UUID` | NOT NULL | |
| `store` | `VARCHAR(15)` | CHECK `apple\|google` | |
| `product_id` | `VARCHAR(100)` | NOT NULL | Store product identifier |
| `original_tx_id` | `VARCHAR(200)` | Unique | Apple/Google's stable transaction ID across renewals |
| `status` | `VARCHAR(20)` | CHECK (see below) | |
| `expires_at` | `TIMESTAMPTZ` | NOT NULL | Subscription expiry from the store |
| `created_at` | `TIMESTAMPTZ` | default `NOW()` | |
| `updated_at` | `TIMESTAMPTZ` | auto-updated | |

**Valid status values:** `active`, `expired`, `grace_period`, `billing_retry`, `paused`, `revoked`, `refunded`

**Indexes:**

| Name | Columns | Type | Purpose |
|---|---|---|---|
| `subscriptions_tx_unique` | `original_tx_id` | Unique | Idempotent upsert on store webhooks |
| `subscriptions_user_id_idx` | `user_id` | Standard | Fetch subscription for a user |
| `subscriptions_active_idx` | `(user_id, expires_at DESC)` WHERE active | Partial | Redis cache rebuild; only reads active rows |

---

#### `iap_events`

Immutable append-only audit log of every App Store Server Notification and Google Play RTDN received. Never updated, never deleted.

| Column | Type | Notes |
|---|---|---|
| `id` | `UUID` | PK |
| `user_id` | `UUID` | Resolved from `original_tx_id` at ingestion |
| `event_name` | `VARCHAR(60)` | e.g. `DID_RENEW`, `SUBSCRIBED`, `EXPIRED` |
| `store` | `VARCHAR(10)` | `apple` or `google` |
| `product_id` | `VARCHAR(100)` | |
| `transaction_id` | `VARCHAR(200)` | Store transaction ID for this specific event |
| `original_tx_id` | `VARCHAR(200)` | nullable — links renewals to the original purchase |
| `tier_before` | `VARCHAR(10)` | nullable — set when tier changes |
| `tier_after` | `VARCHAR(10)` | nullable — set when tier changes |
| `raw_payload` | `JSONB` | Full webhook body, stored for replay/debugging |
| `occurred_at` | `TIMESTAMPTZ` | Timestamp from the store (not server receive time) |
| `recorded_at` | `TIMESTAMPTZ` | Server receive time |

**Indexes:**

| Name | Columns | Purpose |
|---|---|---|
| `iap_events_user_occurred_idx` | `(user_id, occurred_at DESC)` | Audit trail per user |
| `iap_events_tx_id_idx` | `transaction_id` | Idempotency — prevent double-processing |

---

#### `push_tokens`

One row per `(user × platform)`. Upserted on app launch and after notification permission is granted.

| Column | Type | Notes |
|---|---|---|
| `id` | `UUID` | PK |
| `user_id` | `UUID` | |
| `token` | `VARCHAR(500)` | Expo push token |
| `platform` | `VARCHAR(10)` | `ios` or `android` |
| `updated_at` | `TIMESTAMPTZ` | Updated on every app launch |

**Unique constraint** `(user_id, platform)` — a user can have at most one active token per platform. Registering a new token overwrites the old one.

---

## Design decisions

**No foreign keys across services.**
Each service's database is independent. `user_id` appears in every service but there is no FK pointing to `auth_db.users`. This is intentional — it preserves service isolation and allows independent deployments without cross-DB constraint violations.

**Soft-delete on users.**
`users.deleted_at` is set instead of deleting the row. This satisfies GDPR right-to-erasure (the account is inaccessible) while preserving referential integrity for session/subscription history during the 30-day retention window before hard purge.

**Partial unique index on `users.email`.**
The uniqueness constraint only covers rows where `deleted_at IS NULL`. A user who deleted their account can re-register with the same email address.

**`CHECK` constraints on all enum columns.**
Every column with a fixed set of valid values (`tier`, `platform`, `age_group`, `sensitivity`, `store`, `status`) has a database-level `CHECK` constraint. This provides a safety net independent of application validation.

**`iap_events` is append-only.**
Webhook events are written once and never modified. This makes the table a reliable audit log for billing disputes and simplifies idempotency: before processing a notification, the service checks for an existing row with the same `transaction_id`.

**No migrations for report-service.**
`report-service` is a read-only consumer of the analytics database. It uses a dedicated read-only Postgres user and does not own or migrate any tables. If the analytics schema changes, only the analytics-service migration needs updating.

**`raw_payload JSONB` on `iap_events`.**
The full webhook body is stored alongside the parsed fields. Store notification formats change over time — storing the raw payload allows retroactive re-parsing without data loss.
