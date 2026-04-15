# Testing Strategy — Gentle Guardian

---

## Table of Contents

1. [Philosophy](#philosophy)
2. [Test pyramid](#test-pyramid)
3. [Tooling](#tooling)
4. [Quick start](#quick-start)
5. [Backend testing](#backend-testing)
   - [Shared configuration](#shared-configuration)
   - [Unit tests](#unit-tests)
   - [Integration tests](#integration-tests)
   - [Service test matrix](#service-test-matrix)
6. [Mobile testing](#mobile-testing)
7. [What is intentionally not tested here](#what-is-intentionally-not-tested-here)
8. [Coverage targets](#coverage-targets)
9. [CI pipeline integration](#ci-pipeline-integration)
10. [Writing new tests](#writing-new-tests)

---

## Philosophy

Three rules that govern every test in this project.

**1. Test behaviour, not implementation.**
Tests assert what a component does from the outside — its inputs and outputs. Refactoring internals without changing observable behaviour must never require updating tests. If a test breaks because a private method was renamed, the test was written incorrectly.

**2. No mock databases.**
Integration tests run against a real PostgreSQL instance. Mock databases diverge from real Postgres behaviour in subtle ways — constraint checks, JSONB operators, date arithmetic — and produce false confidence. The CI environment provides real Postgres containers per service. This is non-negotiable.

**3. Mock only what you do not own.**
External APIs (Apple App Store, Google Play, Expo Push) are outside our control and would make tests flaky, slow, and require live credentials in CI. They are mocked. Internal infrastructure (Postgres, Redis) is real.

---

## Test pyramid

```
                         ┌──────────────────────┐
                         │   Contract / E2E     │  ← planned (Pact)
                         │   cross-service      │    API schema compatibility
                         └──────────┬───────────┘
                ┌────────────────────┴────────────────────┐
                │          Integration Tests              │
                │  Real Postgres + Redis per service      │
                │  Full HTTP request/response cycle       │
                │  via Fastify app.inject()               │
                └──────────────────┬──────────────────────┘
        ┌──────────────────────────┴──────────────────────────────┐
        │                    Unit Tests                           │
        │  Pure functions — no I/O, no network, no database      │
        │  Report formulas · ML math · State machines · Smoothing │
        └─────────────────────────────────────────────────────────┘
```

**Unit tests** are the foundation. They are fast (< 5 ms each), need no Docker, and always runnable on a developer's laptop.

**Integration tests** are the main confidence layer. They cover the full request path including authentication, database persistence, Redis caching, and business-rule enforcement (tier gates, ownership checks).

**Contract tests** are planned for a future phase once the API surface stabilises.

---

## Tooling

| Tool | Role |
|---|---|
| **Jest 29** | Test runner — backend services and mobile pure-logic modules |
| **ts-jest** | TypeScript → Jest without a separate compile step |
| `backend/jest.base.js` | Shared Jest config — all 6 services extend it |
| **jest-circus** | Deterministic test ordering (default since Jest 27) |
| `fastify.inject()` | HTTP injection — no real TCP socket, no port conflicts |
| **Postgres 16** | Real database per service (Docker service containers in CI) |
| **Redis 7** | Real Redis in CI, shared across services in the same runner |

---

## Quick start

### Prerequisites

- Node.js 20+
- Docker + Docker Compose (for integration tests)

### Start local infrastructure

```bash
cd backend
docker compose -f ../infra/docker/docker-compose.yml up -d
```

### Run all backend tests

```bash
cd backend
npm run test
```

Turborepo runs only the services with changed files. Use `--force` to run everything:

```bash
npx turbo run test --force
```

### Run a single service

```bash
npx turbo run test --filter=@gentle-guardian/auth-service
npx turbo run test --filter=@gentle-guardian/analytics-service
npx turbo run test --filter=@gentle-guardian/report-service
npx turbo run test --filter=@gentle-guardian/subscription-service
npx turbo run test --filter=@gentle-guardian/api-gateway
npx turbo run test --filter=@gentle-guardian/notification-service
```

### Run a specific test file

```bash
cd backend/services/auth-service
npx jest src/modules/auth/auth.test.ts --verbose
```

### Watch mode

```bash
cd backend/services/auth-service
npx jest --watch
```

### Run with coverage

```bash
cd backend/services/report-service
npx jest --coverage
```

### Run mobile unit tests

```bash
cd mobile
npx jest src/modules/camera-ml src/modules/monitoring-engine --verbose
```

---

## Backend testing

### Shared configuration

All six services share a single Jest base config at `backend/jest.base.js`.

```js
// backend/jest.base.js (key settings)
{
  preset: 'ts-jest/presets/default-esm',
  testEnvironment: 'node',
  testTimeout: 30_000,       // 30 s wall-clock limit per test
  bail: 1,                   // stop on first failure
  clearMocks: true,          // reset all mocks between tests
  coverageThresholds: {
    global: { lines: 70, functions: 70, branches: 60 }
  }
}
```

Each service's `package.json` extends it with a single line:

```json
"jest": { "extends": "../../jest.base.js" }
```

Tests use `--runInBand` (serial execution within a service) to avoid port conflicts between test suites that each spin up their own Fastify instance.

---

### Unit tests

Unit tests cover pure business logic. All dependencies (Prisma, Redis) are replaced with lightweight Jest mocks. No Docker required.

#### Report generator — `report-service`

**File:** `services/report-service/src/modules/generator/report-generator.test.ts`

The report generator is the most mathematically complex component in the backend. Every formula is tested in isolation.

**Compliance score formula**

```
score = max(0, round(100 − (totalViolations / max(sessions, 1)) × 10))
```

| Scenario | Input | Expected score |
|---|---|---|
| No sessions | 0 sessions | 100 |
| Perfect session | 0 violations, 1 session | 100 |
| 1 violation / 1 session | 1 violation | 90 |
| 2 violations / 1 session | 2 violations | 80 |
| Catastrophic session | 20 violations / 1 session | 0 (floored) |
| Multi-session average | 2 violations / 2 sessions | 90 |

**`parseWeek()` — ISO 8601 week to date range**

The report service converts week strings like `2025-W01` into a Monday–Sunday date range. This is non-trivial because ISO weeks can start in the previous calendar year.

| Input | Expected start | Expected end |
|---|---|---|
| `2025-W01` | 2024-12-30 (Mon) | 2025-01-05 (Sun) |
| `2025-W02` | 2025-01-06 (Mon) | 2025-01-12 (Sun) |
| Any week | — | Always exactly 6 days after start |

**Redis cache behaviour**

- Cache hit: returns stored value without calling Prisma
- Cache miss: calls Prisma, stores result with correct TTL key

---

#### Push deduplication — `notification-service`

**File:** `services/notification-service/src/push.test.ts`

The Expo SDK is mocked. Redis is a lightweight in-memory stub.

| Scenario | Expected behaviour |
|---|---|
| First notification to user | Sends via Expo |
| Same user + same notification type within 7 days | Does not send (dedup key exists in Redis) |
| Different users, same notification type | Both send independently |
| Same user, different notification types | Both send independently |
| `DeviceNotRegistered` error from Expo | Does not throw — token is silently cleaned up |

---

### Integration tests

Integration tests use Fastify's `app.inject()` to fire real HTTP requests against a fully wired application instance backed by a real Postgres database and Redis.

Each `describe` block calls `buildApp(testConfig)` with a dedicated port so multiple suites can run concurrently without conflicts. `beforeEach` cleans up test data by user ID.

---

#### auth-service

**File:** `services/auth-service/src/modules/auth/auth.test.ts`
**File:** `services/auth-service/src/modules/token/token.test.ts`

`POST /auth/register`

| Scenario | Expected |
|---|---|
| Valid email + password | 201, access token + refresh token in response |
| Duplicate email | 409 `ALREADY_EXISTS` |
| Invalid email format | 400 |
| Password too short | 400 |

`POST /auth/refresh`

| Scenario | Expected |
|---|---|
| Valid refresh token | 200, new access token + new refresh token |
| Token reuse (rotate-then-reuse) | 401 — single-use enforcement |
| Completely invalid string | 401 |

`POST /auth/logout`

| Scenario | Expected |
|---|---|
| Valid access + refresh token | 204 |
| Subsequent refresh attempt with the same token | 401 |

`GET /user/me`

| Scenario | Expected |
|---|---|
| Valid Bearer token | 200, email and tier in response |
| No Authorization header | 401 |

---

#### analytics-service

**File:** `services/analytics-service/src/modules/profile/profile.test.ts`

`POST /profiles`

| Scenario | Expected |
|---|---|
| Valid profile, free user | 201 with profile ID |
| Second profile, free user | 403 `PROFILE_LIMIT_REACHED` |
| Profiles 1–5, premium user | 201 each |
| 6th profile, premium user | 403 `PROFILE_LIMIT_REACHED` |
| `eating_detection: true`, free user | 403 (premium-only feature) |
| Invalid `age_group` value | 400 |

`GET /profiles`

| Scenario | Expected |
|---|---|
| No profiles exist | 200, empty array |
| Two users each have a profile | Each user sees only their own profile |

`DELETE /profiles/:id`

| Scenario | Expected |
|---|---|
| Owner deletes their profile | 204 |
| Different user tries to delete | 403 |

---

**File:** `services/analytics-service/src/modules/session/session.test.ts`

`POST /analytics/session`

| Scenario | Expected |
|---|---|
| Valid session, correct owner | 201, row persisted with correct values |
| Profile belongs to different user | 403 |
| Negative `watch_duration_s` | 400 |
| Invalid date format | 400 |

---

#### subscription-service

**File:** `services/subscription-service/src/modules/webhook/webhook.test.ts`

`POST /subscription/push-token`

| Scenario | Expected |
|---|---|
| New iOS token | 201 |
| Register again (upsert) | 200, old token replaced in DB |
| Invalid platform | 400 |

`GET /subscription`

| Scenario | Expected |
|---|---|
| No subscription row in DB | 200, `data: null` |
| Active subscription exists | 200, status and store returned |

---

#### api-gateway

**File:** `services/api-gateway/src/gateway.test.ts`

The gateway tests use two lightweight Node.js `http.createServer` stubs instead of real downstream services. The stubs echo back received headers as JSON, allowing exact assertions on what the gateway injects.

| Scenario | Expected |
|---|---|
| `POST /auth/register` — no token | Not 401 (public path bypasses JWT guard) |
| `POST /auth/login` — no token | Not 401 |
| `GET /profiles` — no token | 401 |
| `GET /profiles` — malformed token | 401 |
| `GET /profiles` — valid RS256 token | Downstream receives `x-user-id` and `x-user-tier` |
| Custom `x-correlation-id` header | Forwarded unchanged to downstream |
| `GET /health` | 200 |

---

### Service test matrix

| Service | DB | Redis | Test type | Test files |
|---|---|---|---|---|
| auth-service | Postgres `auth_db` | Yes | Integration | `auth.test.ts`, `token.test.ts` |
| analytics-service | Postgres `analytics_db` | Yes | Integration | `profile.test.ts`, `session.test.ts` |
| report-service | Postgres `report_db` | Yes (mocked) | Unit | `report-generator.test.ts` |
| subscription-service | Postgres `subscription_db` | Yes | Integration | `webhook.test.ts` |
| api-gateway | — | Yes | Integration | `gateway.test.ts` |
| notification-service | — | — (stub) | Unit | `push.test.ts` |

---

## Mobile testing

Mobile tests cover the pure TypeScript logic that executes on the JavaScript thread. They do not require a simulator, device, or React Native runtime — Jest runs them in a plain Node.js environment.

### Camera/ML module

**File:** `mobile/src/modules/camera-ml/distanceEstimator.test.ts`

`estimateDistance(currentIpdPx, calibration)`

Uses the pinhole camera model: `distance = referenceDistance × referenceIPD / currentIPD`

| Input | Expected |
|---|---|
| `currentIPD === referenceIPD` | Returns calibration distance exactly |
| `currentIPD` doubled (child closer) | Returns half the calibration distance |
| `currentIPD` halved (child farther) | Returns double the calibration distance |
| Non-integer result | Rounds to nearest integer |
| `currentIPD = 0` | Returns `null` |
| `referenceIPD = 0` | Returns `null` |
| Negative IPD | Returns `null` |

`ipdFromPupils(lx, rx, frameWidth)`

| Input | Expected |
|---|---|
| `lx=0.4, rx=0.6, width=800` | 160 px |
| `lx=0.6, rx=0.4` (reversed) | 160 px (always positive) |
| `lx === rx` | 0 |

---

**File:** `mobile/src/modules/camera-ml/eatingDetector.test.ts`

`computeMAR(upperLip, lowerLip, mouthLeft, mouthRight)`

| Input | Expected |
|---|---|
| Closed mouth (no vertical gap) | 0 |
| Open mouth (equal vertical and horizontal) | 1.0 |
| Degenerate: zero horizontal width | 0 |

`EatingDetector` state machine

The detector requires 8 consecutive frames with mouth open AND hand near mouth before signalling eating (debounce prevents false positives from yawning or gesturing).

| Scenario | Expected |
|---|---|
| Initial state | `detected === false` |
| 7 frames triggered (1 short of threshold) | `detected === false` |
| 8 frames triggered | `detected === true` |
| Hand absent, mouth open | Never triggers |
| Hand present, mouth closed | Never triggers |
| Trigger then sustained absence | Clears back to `false` |
| `reset()` called while triggered | Immediately `false` |

---

**File:** `mobile/src/modules/monitoring-engine/smoothing.test.ts`

`EMA` — Exponential Moving Average

| Scenario | Expected |
|---|---|
| First sample | Returned as-is (no prior history) |
| `current` before any update | `null` |
| 20 samples of 100 after baseline of 0 | Value > 99 (converged) |
| Single spike to 300 from baseline 100 (α=0.2) | ≈ 140 (dampened, not 300) |
| `reset()` then next update | Returns fresh sample as-is |
| `alpha = 1` | Returns raw value (no smoothing) |

---

## What is intentionally not tested here

| Area | Reason | How it's validated instead |
|---|---|---|
| Apple / Google IAP receipt validation | Requires live store credentials; inherently flaky | Manual testing against sandbox environments before each release |
| Expo push notification delivery | External API; `DeviceNotRegistered` handling is unit-tested | Expo dashboard delivery rate monitoring |
| TFLite model inference accuracy | Native code — not runnable in Node.js | On-device QA on physical hardware |
| React Native UI rendering | Requires simulator or device | Manual QA checklist; Expo export dry-run in CI catches bundler errors |
| Database migration SQL correctness | Verified by running against a real Postgres in CI | `npm run migrate:status` run against staging before every prod deploy |
| End-to-end user flows | Covered by manual QA and planned Detox E2E suite | QA checklist for each release |

---

## Coverage targets

Defined in `backend/jest.base.js`:

```js
coverageThresholds: {
  global: {
    lines:     70,
    functions: 70,
    branches:  60,
  }
}
```

These are **minimums**, not goals.

Paths that should target 100% branch coverage:

- `token.service.ts` — refresh token rotation and revocation
- `profile.service.ts` — tier gates and profile count enforcement
- `report-generator.ts` — compliance score formula
- `distanceEstimator.ts` — all null guards
- `eatingDetector.ts` — all state transitions

The thresholds are intentionally conservative to avoid blocking merges due to hard-to-exercise error paths (network timeouts, rare DB failures). High-value business logic is expected to exceed the thresholds significantly.

---

## CI pipeline integration

Tests run in the `backend-ci.yml` GitHub Actions workflow. Lint and type-check run first as a fast gate; test jobs only start if that gate passes.

```
PR / push to main
  │
  ├─ lint-typecheck (1 job, ~2 min)
  │    ├── tsc --noEmit (all services)
  │    └── eslint (all services)
  │
  └─ test (matrix, 6 parallel jobs, ~5–8 min total)
       ├── auth-service          Postgres :5432  Redis :6379
       ├── analytics-service     Postgres :5433  Redis :6379
       ├── report-service        Postgres :5434  Redis :6379
       ├── subscription-service  Postgres :5435  Redis :6379
       ├── api-gateway                           Redis :6379
       └── notification-service  (no DB, no Redis — pure unit tests)
```

Each job:
1. Checks out the repo (`fetch-depth: 2` for Turborepo affected detection)
2. Installs Node.js 20 + dependencies
3. Restores Turborepo cache
4. Generates an RS256 key pair for JWT tests
5. Builds shared packages (`types`, `events`, `fastify-common`)
6. Runs Prisma migrations (DB services only)
7. Runs `jest --runInBand` (serial within the service)
8. Uploads coverage artifact on failure

`bail: 1` stops a suite on the first failure — the error is immediately visible without scrolling through hundreds of passing tests.

---

## Writing new tests

### File location

Place test files next to the source file they test:

```
src/modules/profile/
  ├── profile.service.ts
  ├── profile.controller.ts
  ├── profile.routes.ts
  └── profile.test.ts       ← test file lives here
```

### Integration test template

```typescript
import { describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import { buildApp } from '../../app.js';
import type { Config } from '../../config.js';

const testConfig: Config = {
  NODE_ENV: 'test',
  PORT: 30XX,   // pick an unused port
  DATABASE_URL: process.env['DATABASE_URL'] ?? 'postgresql://gg:gg_test_pw@localhost:54XX/service_db',
  REDIS_URL: process.env['REDIS_URL'] ?? 'redis://localhost:6379',
  // ... other required config
};

describe('POST /your-endpoint', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => { app = await buildApp(testConfig); });
  afterAll(async ()  => { await app.close(); });
  beforeEach(async () => {
    // Clean up test data by a stable user ID
    await app.prisma.yourTable.deleteMany({ where: { user_id: 'test-user-uuid' } });
  });

  it('returns 201 on success', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/your-endpoint',
      headers: { 'x-user-id': 'test-user-uuid', 'x-user-tier': 'free' },
      payload: { /* ... */ },
    });
    expect(res.statusCode).toBe(201);
  });
});
```

### Naming conventions

```
describe('POST /profiles')           ← method + path for HTTP tests
describe('compliance score formula') ← concept for unit tests
describe('EatingDetector')           ← class name for state machine tests

it('returns 403 when deleting another user\'s profile')
it('does not trigger before debounce threshold')
it('never goes below 0')
```

Never write `it('works correctly')` — when it fails you have no idea what broke.

### Adding a new service to the test matrix

1. Add Jest devDependencies to the service's `package.json` (copy from `auth-service`)
2. Add `"jest": { "extends": "../../jest.base.js" }` to `package.json`
3. Add `"test": "jest --runInBand"` to `scripts`
4. Add the service to the matrix in `.github/workflows/backend-ci.yml`
5. Write at least a health-check integration test to verify `buildApp()` works
