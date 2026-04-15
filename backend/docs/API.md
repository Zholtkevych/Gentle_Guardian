# Gentle Guardian — API Reference

Base URL: `https://api.gentleguardian.app/v1`  
Local dev: `http://localhost:3000`

All requests and responses use `Content-Type: application/json`.  
All responses use the envelope `{ data, error }`.

---

## Authentication

Authenticated endpoints require:
```
Authorization: Bearer <access_token>
```

Access tokens expire in **15 minutes**. Refresh using `POST /auth/refresh`.

---

## Error codes

| Code | HTTP | Meaning |
|---|---|---|
| `VALIDATION_ERROR` | 400 | Request body failed schema validation. `errors[]` contains field details. |
| `INVALID_TOKEN` | 401 | Token missing, malformed, or invalid. |
| `TOKEN_EXPIRED` | 401 | Token expired. Call `/auth/refresh`. |
| `TIER_REQUIRED` | 403 | Feature requires Premium subscription. |
| `PROFILE_LIMIT` | 403 | Free tier: max 1 profile. Premium: max 5. |
| `NOT_FOUND` | 404 | Resource not found or belongs to another user. |
| `ALREADY_EXISTS` | 409 | Email already registered. |
| `RECEIPT_INVALID` | 422 | Apple/Google receipt rejected. |
| `RATE_LIMITED` | 429 | Too many requests. Check `Retry-After` header. |
| `INTERNAL_ERROR` | 500 | Unexpected server error. |

---

## Rate limits

| Endpoint group | Limit |
|---|---|
| `/auth/*` | 20 req / min / IP |
| Authenticated API | 300 req / min / user |
| `/analytics/session` | 60 req / min / user |
| Public (no auth) | 100 req / min / IP |
| `/webhooks/*` | Unlimited (Apple/Google IPs only) |

---

## Health

### `GET /health`
Liveness check. No auth required.

**Response 200**
```json
{ "status": "ok", "service": "api-gateway" }
```

### `GET /ready`
Readiness check — confirms DB and Redis are reachable.

**Response 200**
```json
{ "status": "ready", "service": "api-gateway" }
```
**Response 503** — dependency unavailable.

---

## Auth

### `POST /auth/register`
Create a parent account. Returns JWT tokens.

**Request**
```json
{
  "email": "parent@example.com",
  "password": "securepassword123",
  "platform": "ios",
  "timezone": "America/Toronto"
}
```

| Field | Type | Rules |
|---|---|---|
| `email` | string | Valid email, max 320 chars |
| `password` | string | 8–72 chars |
| `platform` | enum | `ios` \| `android` |
| `timezone` | string | IANA timezone, max 50 chars |

**Response 201**
```json
{
  "data": {
    "user_id": "uuid",
    "email": "parent@example.com",
    "tier": "free",
    "access_token": "eyJ...",
    "refresh_token": "550e8400-..."
  },
  "error": null
}
```

**Errors:** `400 VALIDATION_ERROR` · `409 ALREADY_EXISTS`

---

### `POST /auth/login`

**Request**
```json
{ "email": "parent@example.com", "password": "securepassword123" }
```

**Response 200** — same shape as `/auth/register`

**Errors:** `400 VALIDATION_ERROR` · `401 INVALID_TOKEN`

---

### `POST /auth/refresh`
Rotate tokens. Old refresh token is immediately revoked.  
Include the (expired) access token in `Authorization` header.

**Request**
```json
{ "refresh_token": "550e8400-..." }
```

**Response 200**
```json
{
  "data": {
    "access_token": "eyJ...",
    "refresh_token": "new-uuid-..."
  },
  "error": null
}
```

**Errors:** `401 INVALID_TOKEN`

---

### `POST /auth/logout`
Revokes the refresh token. Access token remains valid until expiry.

**Request**
```json
{ "refresh_token": "550e8400-..." }
```

**Response 204** (no body)

---

### `DELETE /auth/account`
COPPA/GDPR-K right to erasure. Soft-deletes account and all child data within 24h. All refresh tokens revoked immediately.

**Response 204** (no body)

**Errors:** `401 INVALID_TOKEN` · `404 NOT_FOUND`

---

## User

### `GET /user/me`
Returns the authenticated user's profile.

**Response 200**
```json
{
  "data": {
    "user_id": "uuid",
    "email": "parent@example.com",
    "tier": "premium",
    "child_profiles_count": 2,
    "preferences": {
      "timezone": "America/Toronto",
      "weekly_report_push": true,
      "subscription_alert_push": true
    }
  },
  "error": null
}
```

---

### `PUT /user/me`
Update timezone or notification preferences.

**Request**
```json
{
  "timezone": "America/New_York",
  "notification_preferences": {
    "weekly_report": true,
    "subscription_alerts": true
  }
}
```

**Response 204** (no body)

---

### `POST /user/push-token`
Register or refresh an Expo push token. Call after every app launch.

**Request**
```json
{
  "token": "ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]",
  "platform": "ios"
}
```

**Response 204** (no body)

---

## Child Profiles

### `GET /profiles`
List all child profiles for the authenticated parent.

**Response 200**
```json
{
  "data": [
    {
      "id": "uuid",
      "name": "Sofia",
      "age_group": "child",
      "distance_threshold_cm": 100,
      "eating_detection": false,
      "sensitivity": "medium",
      "created_at": "2026-04-02T10:00:00Z"
    }
  ],
  "error": null
}
```

---

### `POST /profiles`
Create a child profile.

| Tier | Max profiles |
|---|---|
| Free | 1 |
| Premium | 5 |

Setting `eating_detection: true` on free tier returns `403 TIER_REQUIRED`.

**Request**
```json
{
  "name": "Sofia",
  "age_group": "child",
  "distance_threshold_cm": 100,
  "eating_detection": false,
  "sensitivity": "medium"
}
```

| Field | Type | Rules |
|---|---|---|
| `name` | string | 1–50 chars |
| `age_group` | enum | `toddler` \| `child` \| `preteen` |
| `distance_threshold_cm` | integer | 60–150, default 100 |
| `eating_detection` | boolean | Premium only, default false |
| `sensitivity` | enum | `low` \| `medium` \| `high`, default `medium` |

**Response 201** — `ChildProfile` object

**Errors:** `403 PROFILE_LIMIT` · `403 TIER_REQUIRED`

---

### `GET /profiles/:id`
Get a single profile by UUID.

**Response 200** — `ChildProfile` object  
**Errors:** `404 NOT_FOUND`

---

### `PUT /profiles/:id`
Update profile settings. All fields optional.

**Request**
```json
{
  "distance_threshold_cm": 120,
  "sensitivity": "high"
}
```

**Response 200** — updated `ChildProfile` object  
**Errors:** `403 TIER_REQUIRED` · `404 NOT_FOUND`

---

### `DELETE /profiles/:id`
Delete profile and all associated session data (cascade).

**Response 204** (no body)  
**Errors:** `404 NOT_FOUND`

---

## Subscriptions

### `GET /subscription`
Get current subscription status. Returns `null` if free tier.

**Response 200**
```json
{
  "data": {
    "tier": "premium",
    "status": "active",
    "product_id": "com.gentleguardian.premium.monthly",
    "store": "apple",
    "expires_at": "2026-05-02T00:00:00Z"
  },
  "error": null
}
```

`status` values: `active` · `expired` · `cancelled` · `grace_period`

---

### `POST /subscription/validate/apple`
Validate a StoreKit 2 signed transaction. Upgrades user to Premium on success.

**Request**
```json
{
  "transaction_id": "2000000123456789",
  "product_id": "com.gentleguardian.premium.monthly",
  "jws_representation": "eyJ..."
}
```

**Response 200** — `SubscriptionStatus` object  
**Errors:** `422 RECEIPT_INVALID`

---

### `POST /subscription/validate/google`
Validate a Google Play Billing purchase token.

**Request**
```json
{
  "product_id": "com.gentleguardian.premium.monthly",
  "purchase_token": "abcdefg..."
}
```

**Response 200** — `SubscriptionStatus` object  
**Errors:** `422 RECEIPT_INVALID`

---

### `POST /subscription/restore`
Re-validate the most recent subscription receipt on file. Used after app reinstall.

**Response 200** — `SubscriptionStatus` object (null if no prior subscription)

---

## Analytics

### `POST /analytics/session`
Upload an anonymised session summary from the device at session end.

> **Privacy:** Only aggregate counts are transmitted. No camera frames, no face data, no detection signals ever leave the device.

**Request**
```json
{
  "child_profile_id": "uuid",
  "session_date": "2026-04-02",
  "watch_duration_s": 1800,
  "distance_violations": 3,
  "eating_violations": 1,
  "total_pause_duration_s": 45
}
```

**Response 201** — `SessionSummary` object  
**Side effect:** Enqueues background pre-generation of the weekly report cache.  
**Errors:** `404 NOT_FOUND` (profile not found or not owned by this user)

---

### `GET /analytics/session?profile_id=<uuid>`
Get the last 90 days of session summaries for a profile, ordered by date descending.

**Response 200**
```json
{
  "data": [
    {
      "id": "uuid",
      "child_profile_id": "uuid",
      "session_date": "2026-04-02",
      "watch_duration_s": 1800,
      "distance_violations": 3,
      "eating_violations": 1,
      "total_pause_duration_s": 45
    }
  ],
  "error": null
}
```

---

## Reports

### `GET /reports/weekly?profile_id=<uuid>&week=<2026-W14>`
Weekly parental report with daily breakdown and compliance score.

Cached for **24 hours** after first generation.

**Free tier:** Current week only.  
**Premium tier:** Full history.

**Response 200**
```json
{
  "data": {
    "profile_name": "Sofia",
    "week": "2026-W14",
    "total_watch_time_s": 9600,
    "total_distance_violations": 12,
    "total_eating_violations": 4,
    "compliance_score": 87,
    "daily_breakdown": [
      { "date": "2026-04-01", "violations": 3, "watch_s": 1800 },
      { "date": "2026-04-02", "violations": 1, "watch_s": 900 }
    ],
    "trend": "improving"
  },
  "error": null,
  "meta": {
    "cached": true,
    "generated_at": "2026-04-07T08:00:00Z"
  }
}
```

`compliance_score`: 0–100. Higher is better.  
`trend`: `improving` · `stable` · `worsening`

---

### `GET /reports/monthly?profile_id=<uuid>&month=<2026-04>`
Monthly report with weekly breakdown. **Premium only.**

**Errors:** `403 TIER_REQUIRED`

**Response 200**
```json
{
  "data": {
    "profile_name": "Sofia",
    "month": "2026-04",
    "total_watch_time_s": 38400,
    "total_distance_violations": 48,
    "total_eating_violations": 16,
    "compliance_score": 84,
    "weekly_breakdown": [
      { "week": "2026-W14", "violations": 16, "watch_s": 9600, "compliance_score": 87 },
      { "week": "2026-W15", "violations": 10, "watch_s": 9600, "compliance_score": 91 }
    ],
    "trend": "improving"
  },
  "error": null
}
```

---

### `GET /reports/summary?profile_id=<uuid>`
All-time aggregate statistics. Cached for 6 hours.

**Response 200**
```json
{
  "data": {
    "profile_name": "Sofia",
    "total_sessions": 124,
    "total_watch_time_s": 223200,
    "total_distance_violations": 310,
    "total_eating_violations": 48,
    "avg_compliance_score": 85,
    "first_session_date": "2026-01-10",
    "last_session_date": "2026-04-07"
  },
  "error": null
}
```

---

## Webhooks

> These endpoints are IP-whitelisted to Apple/Google servers only. No user auth.

### `POST /webhooks/apple`
Receives Apple App Store Server Notifications v2 (signed JWS payload).

Handled events: renewal, cancellation, billing issue, expiry.  
On every event: subscription record updated + cache invalidated + push notification enqueued.

**Response 200** `{ "ok": true }`

---

### `POST /webhooks/google`
Receives Google Play Developer Notifications (real-time pub/sub).

**Response 200** `{ "ok": true }`

---

## Data types reference

### `ChildProfile`
```ts
{
  id:                    string (uuid)
  name:                  string
  age_group:             "toddler" | "child" | "preteen"
  distance_threshold_cm: integer (60–150)
  eating_detection:      boolean
  sensitivity:           "low" | "medium" | "high"
  created_at:            string (ISO 8601)
}
```

### `SubscriptionStatus`
```ts
{
  tier:       "free" | "premium"
  status:     "active" | "expired" | "cancelled" | "grace_period"
  product_id: string
  store:      "apple" | "google"
  expires_at: string (ISO 8601)
}
```

### `SessionSummary`
```ts
{
  id:                     string (uuid)
  child_profile_id:       string (uuid)
  session_date:           string (YYYY-MM-DD)
  watch_duration_s:       integer
  distance_violations:    integer
  eating_violations:      integer
  total_pause_duration_s: integer
}
```

### `WeeklyReport`
```ts
{
  profile_name:              string
  week:                      string  // e.g. "2026-W14"
  total_watch_time_s:        integer
  total_distance_violations: integer
  total_eating_violations:   integer
  compliance_score:          integer (0–100)
  daily_breakdown:           DailyStat[]
  trend:                     "improving" | "stable" | "worsening"
}

type DailyStat = { date: string; violations: integer; watch_s: integer }
```

---

## Viewing this spec

**Swagger UI (local):**
```bash
npx @redocly/cli preview-docs docs/openapi.yaml
```

**Import into Postman:**
1. Open Postman → Import → File
2. Select `backend/docs/openapi.yaml`
3. Set `baseUrl` variable to `http://localhost:3000`

**Validate the spec:**
```bash
npx @redocly/cli lint docs/openapi.yaml
```
