/**
 * Integration tests — session upload endpoint.
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import { buildApp } from '../../app.js';
import type { Config } from '../../config.js';

const testConfig: Config = {
  NODE_ENV: 'test',
  PORT: 3097,
  DATABASE_URL: process.env['DATABASE_URL'] ?? 'postgresql://gg:gg_test_pw@localhost:5433/analytics_db',
  REDIS_URL: process.env['REDIS_URL'] ?? 'redis://localhost:6379',
  SERVICE_JWT_SECRET: 'test_service_secret',
};

const USER_HEADERS = {
  'x-user-id':    'dddddddd-dddd-dddd-dddd-dddddddddddd',
  'x-user-tier':  'free',
  'x-user-email': 'sessions@example.com',
};

describe('POST /analytics/session', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;
  let profileId: string;

  beforeAll(async () => {
    app = await buildApp(testConfig);
    // Create a profile to attach sessions to
    const res = await app.inject({
      method: 'POST', url: '/profiles', headers: USER_HEADERS,
      payload: { name: 'Session Child', age_group: 'child', distance_threshold_cm: 100, eating_detection: false, sensitivity: 'medium' },
    });
    profileId = res.json<{ data: { id: string } }>().data.id;
  });

  afterAll(async () => {
    await app.prisma.sessionSummary.deleteMany({ where: { child_profile_id: profileId } });
    await app.prisma.childProfile.delete({ where: { id: profileId } });
    await app.close();
  });

  it('returns 201 and persists the session', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/analytics/session',
      headers: USER_HEADERS,
      payload: {
        child_profile_id: profileId,
        session_date: '2025-06-10',
        watch_duration_s: 1800,
        distance_violations: 3,
        eating_violations: 1,
        total_pause_duration_s: 120,
      },
    });
    expect(res.statusCode).toBe(201);
    const { data } = res.json<{ data: { id: string } }>();
    expect(data.id).toBeTruthy();

    const stored = await app.prisma.sessionSummary.findUnique({ where: { id: data.id } });
    expect(stored?.watch_duration_s).toBe(1800);
    expect(stored?.distance_violations).toBe(3);
  });

  it('returns 403 when profile belongs to a different user', async () => {
    const otherHeaders = { ...USER_HEADERS, 'x-user-id': 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee' };
    const res = await app.inject({
      method: 'POST',
      url: '/analytics/session',
      headers: otherHeaders,
      payload: {
        child_profile_id: profileId,
        session_date: '2025-06-10',
        watch_duration_s: 600,
        distance_violations: 0,
        eating_violations: 0,
        total_pause_duration_s: 0,
      },
    });
    expect(res.statusCode).toBe(403);
  });

  it('returns 400 for negative watch duration', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/analytics/session',
      headers: USER_HEADERS,
      payload: {
        child_profile_id: profileId,
        session_date: '2025-06-10',
        watch_duration_s: -1,
        distance_violations: 0,
        eating_violations: 0,
        total_pause_duration_s: 0,
      },
    });
    expect(res.statusCode).toBe(400);
  });

  it('returns 400 for invalid date format', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/analytics/session',
      headers: USER_HEADERS,
      payload: {
        child_profile_id: profileId,
        session_date: 'not-a-date',
        watch_duration_s: 600,
        distance_violations: 0,
        eating_violations: 0,
        total_pause_duration_s: 0,
      },
    });
    expect(res.statusCode).toBe(400);
  });
});
