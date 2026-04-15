# Gentle Guardian

AI-powered child screen safety — auto-pauses any video when a child sits too close or eats while watching.

All detection runs **100% on-device**. No camera frames, face data, or biometric signals ever leave the device.

---

## Table of Contents

1. [What it does](#what-it-does)
2. [Architecture overview](#architecture-overview)
3. [Repository structure](#repository-structure)
4. [Backend — local development](#backend--local-development)
5. [Mobile — local development](#mobile--local-development)
6. [CI/CD pipeline](#cicd-pipeline)
7. [Production deployment](#production-deployment)
8. [Environment variables & secrets](#environment-variables--secrets)
9. [API reference](#api-reference)

---

## What it does

| Feature | How |
|---|---|
| **Distance protection** | MediaPipe Face Mesh (468 landmarks) → inter-pupillary distance → pinhole camera model → real-time cm estimate |
| **Eating detection** | Mouth Aspect Ratio + hand-near-mouth proximity via MediaPipe Hands, debounced over 8 frames |
| **Auto-pause / resume** | System-level media key event — works with YouTube, Netflix, Disney+, any foreground video app |
| **Parent portal** | Child profiles, weekly + all-time reports, compliance score, push notifications |
| **Premium tier** | Up to 5 child profiles, eating detection, historical reports, monthly summary |
| **Privacy** | COPPA + GDPR-K compliant. Zero child biometric data transmitted or stored |

---

## Architecture overview

```
┌─────────────────────────────────────────────────────────┐
│                    Mobile App (RN 0.74)                 │
│  Vision Camera v4 → Frame Processor (10 fps, worklet)  │
│  MediaPipe Face Mesh + Hand Pose (TFLite, on-device)   │
│  MonitoringEngine → PlaybackController (NativeModule)   │
└──────────────────────────┬──────────────────────────────┘
                           │ HTTPS / JWT RS256
                           ▼
┌──────────────────────────────────────────────────────────┐
│                    API Gateway :3000                     │
│  Rate limiting (Redis) · JWT verification · Circuit      │
│  breaker (opossum) · Proxy to downstream services        │
└───┬──────────┬───────────┬──────────┬────────────────────┘
    │          │           │          │
    ▼          ▼           ▼          ▼
 Auth       Analytics   Report   Subscription
 :3001       :3002       :3003      :3004
 Postgres   Postgres   Postgres   Postgres
 (auth_db) (anlyt_db) (rpt_db)  (sub_db)
    │          │           │          │
    └──────────┴─────┬─────┴──────────┘
                     │ BullMQ / Redis
                     ▼
              Notification :3005
              (Expo Push SDK)
```

**Key constraints:**
- One database per service — strict isolation, no cross-service joins
- Microservices with internal module folders — acceptance criteria can change without breaking service contracts
- JWT RS256: 15-min access tokens, 30-day rotating refresh tokens (single-use, Redis)

---

## Repository structure

```
Gentle Guardian/
├── backend/                    Turborepo monorepo
│   ├── packages/
│   │   ├── types/              Shared Zod schemas + TypeScript types
│   │   ├── events/             BullMQ queue names + job payload types
│   │   └── fastify-common/     Shared Fastify plugins (logger, CORS, health, errors)
│   ├── services/
│   │   ├── api-gateway/        Public entry point — routing, auth, rate limiting
│   │   ├── auth-service/       Register, login, refresh, logout, account
│   │   ├── analytics-service/  Child profiles, session upload, user preferences
│   │   ├── report-service/     Weekly / monthly / all-time report generation
│   │   ├── subscription-service/ IAP validation (Apple + Google), push tokens
│   │   └── notification-service/ Expo Push, subscription change alerts
│   ├── docs/
│   │   ├── openapi.yaml        OpenAPI 3.1 spec (all 24 endpoints)
│   │   └── API.md              Flat Markdown API reference
│   ├── turbo.json
│   └── package.json
│
├── mobile/                     Expo 51 + React Native 0.74
│   ├── app/
│   │   ├── _layout.tsx         Root layout — auth guard + QueryClient
│   │   ├── (auth)/             Welcome, login, register
│   │   ├── (onboarding)/       Feature tour, create profile, camera calibration
│   │   ├── (monitoring)/       Full-screen monitoring session + pause overlay
│   │   └── (parent)/           Dashboard, profiles, reports, settings tabs
│   └── src/
│       ├── api/                Fetch client, React Query hooks
│       ├── components/ui/      Button, TextInput, StepDots
│       ├── lib/                MMKV storage wrapper
│       ├── modules/
│       │   ├── camera-ml/      Frame processor, distance estimator, eating detector
│       │   ├── monitoring-engine/ MonitoringEngine, EMA smoother, PauseOverlay
│       │   └── playback-controller/ Native module bridge (iOS + Android)
│       ├── store/              Zustand — authStore, monitoringStore
│       └── theme/              Colors, spacing, typography, responsive helpers
│
├── infra/
│   ├── docker/
│   │   ├── docker-compose.yml          Local dev (hot-reload, exposed ports)
│   │   ├── docker-compose.override.yml tsx watch overrides
│   │   └── docker-compose.prod.yml     Production (Docker secrets, healthchecks)
│   └── deploy/
│       ├── server-setup.sh     One-time VPS bootstrap
│       └── deploy.sh           Server-side rolling deploy script
│
└── .github/
    ├── workflows/
    │   ├── backend-ci.yml      PR: type-check + lint + integration tests (per service)
    │   ├── backend-cd.yml      main: Docker build → GHCR → SSH rolling deploy
    │   ├── mobile-ci.yml       PR: type-check + lint + expo export dry-run
    │   ├── mobile-cd.yml       main: EAS OTA update (+ native build when needed)
    │   └── security-scan.yml   Weekly: npm audit + Trivy image scan → GitHub Security
    └── dependabot.yml          Weekly npm + Actions updates (Expo SDK pinned)
```

---

## Backend — local development

### Prerequisites

- Node.js 20+
- Docker + Docker Compose

### First-time setup

```bash
cd backend
npm install
bash scripts/setup.sh        # generates RS256 key pair, creates .env from .env.example
```

### Start all services

```bash
docker compose -f infra/docker/docker-compose.yml up -d   # Postgres × 4, Redis
npm run dev                                                 # all 6 services via Turborepo
```

Services start on:

| Service | Port |
|---|---|
| API Gateway | 3000 |
| Auth | 3001 |
| Analytics | 3002 |
| Report | 3003 |
| Subscription | 3004 |
| Notification | 3005 |

### Run tests

```bash
npm run test                          # all services
npx turbo run test --filter=auth-service  # single service
```

### Run migrations

```bash
cd services/auth-service && npx prisma migrate dev
```

---

## Mobile — local development

### Prerequisites

- Node.js 20+
- Expo CLI (`npm install -g expo-cli eas-cli`)
- iOS: Xcode 15+ with simulator
- Android: Android Studio with emulator

### First-time setup

```bash
cd mobile
npm install
```

### Start

```bash
npm run ios       # iOS simulator
npm run android   # Android emulator
```

### Point to local backend

In `src/api/client.ts` the base URL reads from `expo-constants` (`app.json → extra.apiBaseUrl`).  
For local dev, set in `app.json`:

```json
"extra": {
  "apiBaseUrl": "http://localhost:3000"
}
```

Or export `EXPO_PUBLIC_API_BASE_URL=http://localhost:3000` before starting.

### Build binaries (EAS)

```bash
eas build --platform ios --profile development     # dev client (simulator)
eas build --platform android --profile preview     # APK for testing
eas build --platform all --profile production      # App Store + Play Store binaries
```

---

## CI/CD pipeline

```
PR opened
  └─ backend-ci   → lint + type-check (Turborepo affected only)
  │                → parallel integration tests per service
  └─ mobile-ci    → type-check + lint + expo export dry-run

Push to main
  ├─ backend-cd   → build Docker images (parallel, GHA layer cache)
  │               → push to GHCR (ghcr.io/ORG/gentle-guardian/SERVICE:sha-XXXXXXX)
  │               → SSH into server → run Prisma migrations → rolling restart
  │
  └─ mobile-cd    → EAS Update (OTA, ~2 min, ships to all installed apps)
                  → EAS Build (only when app.json / package.json changed)

Weekly (Monday 03:00 UTC)
  └─ security-scan → npm audit (HIGH+CRITICAL) + Trivy per Docker image → SARIF
  └─ dependabot    → PRs for npm + Actions updates
```

### Required GitHub Actions secrets

| Secret | Description |
|---|---|
| `DEPLOY_HOST` | Server IP or hostname |
| `DEPLOY_USER` | SSH username |
| `DEPLOY_SSH_KEY` | Private SSH key (ed25519 recommended) |
| `DEPLOY_PORT` | SSH port (default: 22) |
| `API_BASE_URL` | `https://api.yourdomain.com` |
| `EXPO_TOKEN` | From expo.dev → Account Settings → Access Tokens |

`GITHUB_TOKEN` is provided automatically by GitHub Actions (used for GHCR push).

---

## Production deployment

### 1. Bootstrap the server (once)

```bash
# On the VPS (Ubuntu 22.04)
curl -fsSL https://raw.githubusercontent.com/YOUR_ORG/gentle-guardian/main/infra/deploy/server-setup.sh | sudo bash
```

Then edit `/opt/gentle-guardian/.env` and fill in all values.

### 2. Copy secrets to the server

```bash
scp apple_iap.p8            user@server:/opt/gentle-guardian/secrets/
scp google_service_account.json user@server:/opt/gentle-guardian/secrets/
```

### 3. First deploy

Push any commit to `main` — the `backend-cd` workflow runs automatically.

Or manually trigger from the Actions tab.

### Rolling deploy behaviour

1. Prisma migrations run first (in isolated one-shot containers) — safe to run against a live DB
2. Services restart one at a time in dependency order (auth → analytics → report → subscription → notification → gateway)
3. Each service is health-checked before the next one starts
4. If a service becomes `unhealthy`, the deploy script exits and the previous container stays running

---

## Environment variables & secrets

Full reference in `backend/.env.example`.  
Critical vars per service:

| Variable | Service | Description |
|---|---|---|
| `DATABASE_URL` | all DB services | Per-service Postgres connection string |
| `REDIS_URL` | all | Redis connection string (with password in prod) |
| `JWT_PRIVATE_KEY_PATH` | auth | RS256 PEM — only auth-service needs the private key |
| `JWT_PUBLIC_KEY_PATH` | all | RS256 public key — used by gateway + services for verification |
| `SERVICE_JWT_SECRET` | all | HMAC secret for internal service-to-service calls |
| `BCRYPT_ROUNDS` | auth | `12` in prod, `4` in CI |
| `APPLE_BUNDLE_ID` | subscription | `com.yourcompany.gentleguardian` |
| `GOOGLE_PACKAGE_NAME` | subscription | `com.yourcompany.gentleguardian` |
| `EXPO_ACCESS_TOKEN` | notification | Expo push API token |

---

## API reference

Full OpenAPI 3.1 spec: [`backend/docs/openapi.yaml`](backend/docs/openapi.yaml)  
Flat Markdown reference: [`backend/docs/API.md`](backend/docs/API.md)

### Base URL

```
https://api.yourdomain.com
```

### Authentication

All endpoints except `/auth/register`, `/auth/login`, and `/auth/refresh` require:

```
Authorization: Bearer <access_token>
```

Access tokens expire after **15 minutes**. Use `POST /auth/refresh` with the refresh token to rotate.

### Quick endpoint map

| Method | Path | Description |
|---|---|---|
| POST | `/auth/register` | Create parent account |
| POST | `/auth/login` | Sign in |
| POST | `/auth/refresh` | Rotate access + refresh tokens |
| POST | `/auth/logout` | Revoke refresh token |
| GET | `/user/me` | Current user info |
| DELETE | `/auth/account` | Soft-delete account |
| GET | `/profiles` | List child profiles |
| POST | `/profiles` | Create profile |
| PUT | `/profiles/:id` | Update profile |
| DELETE | `/profiles/:id` | Delete profile |
| POST | `/analytics/session` | Upload session summary |
| GET | `/analytics/preferences` | Get user preferences |
| PUT | `/analytics/preferences` | Update preferences |
| GET | `/reports/weekly` | Weekly report |
| GET | `/reports/monthly` | Monthly report (Premium) |
| GET | `/reports/summary` | All-time summary |
| POST | `/subscription/validate/apple` | Validate Apple receipt |
| POST | `/subscription/validate/google` | Validate Google receipt |
| GET | `/subscription` | Current subscription status |
| POST | `/subscription/push-token` | Register push token |
| POST | `/webhook/apple` | Apple App Store Server Notifications |
| POST | `/webhook/google` | Google Play RTDN |

---

*Built with React Native 0.74 · Expo SDK 51 · Node.js 20 · Fastify 4 · Turborepo · PostgreSQL 16 · Redis 7*
