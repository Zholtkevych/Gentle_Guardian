# Testing Strategy

---

## Table of Contents

1. [Philosophy](#philosophy)
2. [Test pyramid](#test-pyramid)
3. [Test infrastructure](#test-infrastructure)
4. [Running tests](#running-tests)
5. [Backend tests](#backend-tests)
   - [Unit tests](#unit-tests)
   - [Integration tests](#integration-tests)
   - [What is not tested at this layer](#what-is-not-tested-at-this-layer)
6. [Mobile tests](#mobile-tests)
7. [Coverage targets](#coverage-targets)
8. [CI behaviour](#ci-behaviour)
9. [Writing new tests](#writing-new-tests)

---

## Philosophy

**Test behaviour, not implementation.**
Tests assert what a component does from the outside — inputs and outputs — not how it does it internally. Refactoring internals must never require rewriting tests.

**No mocks for the database.**
Integration tests run against a real PostgreSQL instance. Mock databases have caused production regressions in the past when the mock diverged from real Postgres behaviour (constraint checks, JSON operators, date arithmetic). The CI environment provides real Postgres containers.

**Mock at the boundary you don't own.**
External APIs (Apple App Store, Google Play, Expo Push) are mocked because they are outside our control and would make tests flaky, slow, and require credentials in CI. Internal databases and Redis are real.

**One clear reason to fail.**
Each test asserts one thing. A test named `returns 403 when deleting another user's profile` should only fail when ownership enforcement breaks — not when the response format changes.

---

## Test pyramid

```
                    ┌─────────────┐
                    │   Contract  │  (future: Pact)
                    │   Tests     │  API compatibility between services
                    └──────┬──────┘
               ┌───────────┴───────────┐
               │    Integration        │  Real Postgres + Redis
               │    Tests              │  app.inject() — full request/response
               └──────────┬────────────┘
          ┌────────────────┴────────────────┐
          │          Unit Tests             │  Pure functions, no I/O
          │  (report formulas, ML logic,    │  Mocked dependencies only
          │   EMA smoother, dedup logic)    │
          └─────────────────────────────────┘
```

**Unit tests** are the foundation — fast (< 5 ms each), no external dependencies, always runnable locally without Docker.

**Integration tests** are the main confidence layer — they exercise the full request path including database writes, constraint enforcement, and Redis caching.

**Contract tests** are planned for a future phase once the API surface stabilises.

---

## Test infrastructure

| Tool | Purpose |
|---|---|
| **Jest 29** | Test runner for all backend services and mobile pure-logic modules |
| **ts-jest** | TypeScript compilation inside Jest (no separate build step needed) |
| `jest.base.js` | Shared Jest config in `backend/` — all services extend it |
| **jest-circus** | Default runner since Jest 27; deterministic test ordering |
| `app.inject()` | Fastify's built-in HTTP injection — no real TCP socket needed |
| **Postgres 16** | Real database per service in CI (Docker service containers) |
| **Redis 7** | Real Redis in CI; shared across services in the same job |

Mobile ML tests use Jest with `--testEnvironment node` — no React Native runtime is required for pure TypeScript logic.

---

## Running tests

All commands from the `backend/` directory unless noted.

### All services

```bash
npm run test
```

Uses Turborepo — only re-runs services with changed source files.

### Single service

```bash
npx turbo run test --filter=@gentle-guardian/auth-service
npx turbo run test --filter=@gentle-guardian/analytics-service
npx turbo run test --filter=@gentle-guardian/report-service
```

### Single test file

```bash
cd services/auth-service
npx jest src/modules/auth/auth.test.ts
```

### Watch mode (local dev)

```bash
cd services/auth-service
npx jest --watch
```

### With coverage

```bash
cd services/auth-service
npx jest --coverage
```

### Mobile ML unit tests

```bash
cd mobile
npx jest src/modules/camera-ml
npx jest src/modules/monitoring-engine
```

---

## Backend tests

### Unit tests

Unit tests cover pure business logic with no database or network I/O. All dependencies are mocked inline.

| File | What is tested |
|---|---|
| [report-service/.../report-generator.test.ts](../services/report-service/src/modules/generator/report-generator.test.ts) | Compliance score formula, `parseWeek()` ISO 8601 date math, Redis cache hit/miss, daily breakdown shape |
| [notification-service/.../push.test.ts](../services/notification-service/src/push.test.ts) | Push deduplication (7-day window), per-user independence, `DeviceNotRegistered` handling |

**Compliance score formula** is specifically important — it feeds the parent-facing dashboard and must be deterministic:

```
score = max(0, round(100 - (totalViolations / max(sessions, 1)) * 10))
```

The tests verify: zero sessions → 100, 1 violation / 1 session → 90, floored at 0, averaged across multiple sessions.

**`parseWeek()`** converts ISO 8601 week strings (`2025-W01`) to date ranges. The tests verify the Monday start, 7-day span, and year boundaries (e.g. `2025-W01` starts in December 2024).

---

### Integration tests

Integration tests use `app.inject()` to fire full HTTP requests against a Fastify app wired to a real database. Each describe block gets its own `buildApp()` instance to avoid port conflicts.

#### auth-service

| File | Scenarios |
|---|---|
| [auth.test.ts](../services/auth-service/src/modules/auth/auth.test.ts) | Register → 201 with tokens; duplicate email → 409 ALREADY_EXISTS; invalid email → 400 |
| [token.test.ts](../services/auth-service/src/modules/token/token.test.ts) | Refresh → new tokens issued; token reuse → 401 (single-use enforcement); logout → refresh invalidated; `/user/me` → 200 with user data; missing auth → 401 |

#### analytics-service

| File | Scenarios |
|---|---|
| [profile.test.ts](../services/analytics-service/src/modules/profile/profile.test.ts) | Create profile → 201; free-tier second profile → 403 PROFILE_LIMIT_REACHED; premium allows 5; eating_detection for free → 403; invalid age_group → 400; GET returns only own profiles; DELETE own → 204; DELETE other user's → 403 |
| [session.test.ts](../services/analytics-service/src/modules/session/session.test.ts) | Upload session → 201, persisted correctly; wrong owner → 403; negative duration → 400; bad date format → 400 |

#### subscription-service

| File | Scenarios |
|---|---|
| [webhook.test.ts](../services/subscription-service/src/modules/webhook/webhook.test.ts) | Register push token → 201; upsert overwrites old token; invalid platform → 400; GET subscription returns null when none; returns active subscription details |

#### api-gateway

| File | Scenarios |
|---|---|
| [gateway.test.ts](../services/api-gateway/src/gateway.test.ts) | Public paths bypass JWT; missing token → 401; malformed token → 401; valid token → `x-user-id` and `x-user-tier` forwarded; `x-correlation-id` propagated; `/health` → 200 |

The gateway tests use lightweight stub HTTP servers (Node `http.createServer`) instead of real downstream services. The stubs echo back the received request headers as JSON, so the tests can assert exactly which headers the gateway injects.

---

### What is not tested at this layer

| Concern | Reason | Alternative |
|---|---|---|
| Apple / Google IAP receipt validation | Requires live store credentials; flaky by nature | Tested manually against sandbox environments before each release |
| Expo push delivery | External API; `DeviceNotRegistered` handling is unit-tested | Expo dashboard monitors delivery rates |
| TFLite model inference | Native code; not runnable in Node.js test environment | Validated on device during QA |
| React Native UI | Requires simulator / device | Manual QA checklist + Expo export dry-run in CI |
| Database migrations | Running them is verified in CI; the SQL itself is reviewed in PRs | `npm run migrate:status` in staging before prod deploy |

---

## Mobile tests

Mobile tests cover the pure TypeScript logic that runs on the JS thread. They do not test frame processors, native modules, or React components.

| File | What is tested |
|---|---|
| [distanceEstimator.test.ts](../../mobile/src/modules/camera-ml/distanceEstimator.test.ts) | `estimateDistance()` pinhole model; halving/doubling IPD; rounding; null for zero/negative inputs. `ipdFromPupils()` pixel distance from normalised coords; symmetry; zero overlap |
| [eatingDetector.test.ts](../../mobile/src/modules/camera-ml/eatingDetector.test.ts) | `computeMAR()` ratio for closed/open mouth, degenerate frame. `EatingDetector` state machine: debounce threshold (8 frames), hand-absent → no trigger, mouth-closed → no trigger, decay clears detection, `reset()` |
| [smoothing.test.ts](../../mobile/src/modules/monitoring-engine/smoothing.test.ts) | `EMA` first sample passthrough; convergence; spike smoothing; `reset()` clears state; `alpha=1` gives raw value |

Run from the `mobile/` directory:

```bash
npx jest --testPathPattern="camera-ml|monitoring-engine"
```

---

## Coverage targets

Enforced in `jest.base.js` via `coverageThresholds`:

| Metric | Target |
|---|---|
| Lines | 70% |
| Functions | 70% |
| Branches | 60% |

These are minimums, not goals. Critical paths (auth token rotation, tier gating, compliance score) should be at 100% branch coverage. The thresholds are intentionally conservative to avoid blocking legitimate coverage gaps in error-handling branches that are difficult to exercise in integration.

Excluded from coverage:
- `src/server.ts` — entry point (just calls `buildApp().listen()`)
- `src/**/index.ts` — re-export barrels
- `src/**/*.d.ts` — type declaration files

---

## CI behaviour

Tests run in parallel per service as a GitHub Actions matrix job. Each matrix slot gets its own Postgres and Redis service container.

```
backend-ci.yml
  lint-typecheck   (fast, no DB)
       │
       ▼
  test (matrix: 6 services, parallel)
    ├── auth-service        → Postgres :5432, Redis :6379
    ├── analytics-service   → Postgres :5433, Redis :6379
    ├── report-service      → Postgres :5434, Redis :6379
    ├── subscription-service → Postgres :5435, Redis :6379
    ├── api-gateway         → Redis :6379 (no Postgres)
    └── notification-service → (no DB, no Redis needed — pure unit)
```

Each job:
1. Checks out the repo
2. Installs Node.js 20 + npm deps
3. Generates an RS256 key pair for JWT tests
4. Builds shared packages (`@gentle-guardian/types`, `events`, `fastify-common`)
5. Runs Prisma migrations (services with a DB)
6. Runs `jest --runInBand` (serial within a service to avoid port conflicts)
7. Uploads coverage artifacts on failure for debugging

`--bail 1` stops a suite on the first failure to keep CI output readable.

---

## Writing new tests

### Adding a test to an existing service

1. Create `src/modules/<feature>/<feature>.test.ts` next to the source file.
2. Use `app.inject()` for HTTP assertions — never spin up a real TCP server.
3. Clean up database rows in `beforeEach` / `afterAll` using `app.prisma.*`.
4. Keep each `describe` block self-contained — do not rely on state created in other `describe` blocks.

### Adding a new service

1. Copy the Jest devDependencies from `auth-service/package.json`.
2. Add `"jest": { "extends": "../../jest.base.js" }` to the service's `package.json`.
3. Add `"test": "jest --runInBand"` to the `scripts` section.
4. Add the service to the matrix in `.github/workflows/backend-ci.yml`.

### Test naming conventions

```
describe('POST /profiles')         ← HTTP method + path for integration tests
describe('compliance score formula') ← concept name for unit tests
describe('EatingDetector')           ← class name for state machine tests

it('returns 403 when deleting another user\'s profile')  ← expected outcome
it('does not trigger before debounce threshold')          ← exact behaviour
it('returns 100 when there are no sessions')             ← concrete input/output
```

Avoid `it('works correctly')` or `it('handles edge cases')` — these tell you nothing when they fail.
