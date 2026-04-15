/**
 * Integration tests — analytics-service child profile endpoints.
 * Requires: DATABASE_URL (Postgres), REDIS_URL.
 * In CI these are provided as service containers (see backend-ci.yml).
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import { buildApp } from '../../app.js';
import type { Config } from '../../config.js';

const testConfig: Config = {
  NODE_ENV: 'test',
  PORT: 3098,
  DATABASE_URL: process.env['DATABASE_URL'] ?? 'postgresql://gg:gg_test_pw@localhost:5433/analytics_db',
  REDIS_URL: process.env['REDIS_URL'] ?? 'redis://localhost:6379',
  SERVICE_JWT_SECRET: 'test_service_secret',
};

// Simulate the x-user-* headers that the api-gateway injects after JWT verification
const USER_HEADERS = {
  'x-user-id':    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  'x-user-tier':  'free',
  'x-user-email': 'parent@example.com',
};

const PREMIUM_HEADERS = { ...USER_HEADERS, 'x-user-tier': 'premium' };

describe('Child profiles', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => { app = await buildApp(testConfig); });
  afterAll(async ()  => { await app.close(); });

  // Clean up profiles created during tests
  beforeEach(async () => {
    await app.prisma.sessionSummary.deleteMany({ where: { child_profile: { user_id: USER_HEADERS['x-user-id'] } } });
    await app.prisma.childProfile.deleteMany({ where: { user_id: USER_HEADERS['x-user-id'] } });
  });

  // ── POST /profiles ────────────────────────────────────────────────────────

  describe('POST /profiles', () => {
    it('creates a profile and returns 201', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/profiles',
        headers: USER_HEADERS,
        payload: { name: 'Mia', age_group: 'child', distance_threshold_cm: 100, eating_detection: false, sensitivity: 'medium' },
      });
      expect(res.statusCode).toBe(201);
      const { data } = res.json<{ data: { id: string; name: string } }>();
      expect(data.name).toBe('Mia');
      expect(data.id).toBeTruthy();
    });

    it('rejects a second profile for free-tier users', async () => {
      const payload = { name: 'Leo', age_group: 'child', distance_threshold_cm: 100, eating_detection: false, sensitivity: 'medium' };
      await app.inject({ method: 'POST', url: '/profiles', headers: USER_HEADERS, payload });

      const res = await app.inject({ method: 'POST', url: '/profiles', headers: USER_HEADERS, payload: { ...payload, name: 'Max' } });
      expect(res.statusCode).toBe(403);
      expect(res.json<{ error: { code: string } }>().error.code).toBe('PROFILE_LIMIT_REACHED');
    });

    it('allows up to 5 profiles for premium users', async () => {
      for (let i = 1; i <= 5; i++) {
        const res = await app.inject({
          method: 'POST', url: '/profiles', headers: PREMIUM_HEADERS,
          payload: { name: `Child ${i}`, age_group: 'child', distance_threshold_cm: 100, eating_detection: false, sensitivity: 'medium' },
        });
        expect(res.statusCode).toBe(201);
      }
      // 6th should fail
      const res = await app.inject({
        method: 'POST', url: '/profiles', headers: PREMIUM_HEADERS,
        payload: { name: 'Child 6', age_group: 'child', distance_threshold_cm: 100, eating_detection: false, sensitivity: 'medium' },
      });
      expect(res.statusCode).toBe(403);
    });

    it('rejects eating_detection for free-tier', async () => {
      const res = await app.inject({
        method: 'POST', url: '/profiles', headers: USER_HEADERS,
        payload: { name: 'Mia', age_group: 'child', distance_threshold_cm: 100, eating_detection: true, sensitivity: 'medium' },
      });
      expect(res.statusCode).toBe(403);
    });

    it('returns 400 for invalid age_group', async () => {
      const res = await app.inject({
        method: 'POST', url: '/profiles', headers: USER_HEADERS,
        payload: { name: 'Mia', age_group: 'adult', distance_threshold_cm: 100, eating_detection: false, sensitivity: 'medium' },
      });
      expect(res.statusCode).toBe(400);
    });
  });

  // ── GET /profiles ─────────────────────────────────────────────────────────

  describe('GET /profiles', () => {
    it('returns empty array when no profiles exist', async () => {
      const res = await app.inject({ method: 'GET', url: '/profiles', headers: USER_HEADERS });
      expect(res.statusCode).toBe(200);
      expect(res.json<{ data: unknown[] }>().data).toEqual([]);
    });

    it('returns only profiles belonging to the requesting user', async () => {
      await app.inject({
        method: 'POST', url: '/profiles', headers: USER_HEADERS,
        payload: { name: 'My Child', age_group: 'child', distance_threshold_cm: 100, eating_detection: false, sensitivity: 'medium' },
      });
      // Different user
      const otherHeaders = { ...USER_HEADERS, 'x-user-id': 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb' };
      await app.inject({
        method: 'POST', url: '/profiles', headers: otherHeaders,
        payload: { name: 'Other Child', age_group: 'child', distance_threshold_cm: 100, eating_detection: false, sensitivity: 'medium' },
      });

      const res = await app.inject({ method: 'GET', url: '/profiles', headers: USER_HEADERS });
      const profiles = res.json<{ data: Array<{ name: string }> }>().data;
      expect(profiles).toHaveLength(1);
      expect(profiles[0]?.name).toBe('My Child');
    });
  });

  // ── DELETE /profiles/:id ──────────────────────────────────────────────────

  describe('DELETE /profiles/:id', () => {
    it('returns 204 on successful delete', async () => {
      const create = await app.inject({
        method: 'POST', url: '/profiles', headers: USER_HEADERS,
        payload: { name: 'Temp', age_group: 'child', distance_threshold_cm: 100, eating_detection: false, sensitivity: 'medium' },
      });
      const { id } = create.json<{ data: { id: string } }>().data;

      const res = await app.inject({ method: 'DELETE', url: `/profiles/${id}`, headers: USER_HEADERS });
      expect(res.statusCode).toBe(204);
    });

    it('returns 403 when deleting another user\'s profile', async () => {
      const create = await app.inject({
        method: 'POST', url: '/profiles', headers: USER_HEADERS,
        payload: { name: 'Target', age_group: 'child', distance_threshold_cm: 100, eating_detection: false, sensitivity: 'medium' },
      });
      const { id } = create.json<{ data: { id: string } }>().data;
      const otherHeaders = { ...USER_HEADERS, 'x-user-id': 'cccccccc-cccc-cccc-cccc-cccccccccccc' };

      const res = await app.inject({ method: 'DELETE', url: `/profiles/${id}`, headers: otherHeaders });
      expect(res.statusCode).toBe(403);
    });
  });
});
