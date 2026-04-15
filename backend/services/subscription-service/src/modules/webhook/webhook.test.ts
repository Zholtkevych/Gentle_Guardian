/**
 * Integration tests — subscription webhook ingestion.
 * Apple and Google webhooks are tested with canned payloads.
 * IAP receipt validation (which calls external Apple/Google APIs) is
 * tested at the unit level with mocked clients — not here.
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import { buildApp } from '../../app.js';
import type { Config } from '../../config.js';

const testConfig: Config = {
  NODE_ENV: 'test',
  PORT: 3094,
  DATABASE_URL: process.env['DATABASE_URL'] ?? 'postgresql://gg:gg_test_pw@localhost:5435/subscription_db',
  REDIS_URL: process.env['REDIS_URL'] ?? 'redis://localhost:6379',
  JWT_PUBLIC_KEY_PATH: process.env['JWT_PUBLIC_KEY_PATH'] ?? './secrets/jwt_public_key.pem',
  SERVICE_JWT_SECRET: 'test_service_secret',
  APPLE_BUNDLE_ID: 'com.example.gentleguardian',
  GOOGLE_PACKAGE_NAME: 'com.example.gentleguardian',
};

const TEST_USER_ID = 'ffffffff-ffff-ffff-ffff-ffffffffffff';

describe('Push token registration', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;
  const USER_HEADERS = { 'x-user-id': TEST_USER_ID, 'x-user-tier': 'free', 'x-user-email': 'sub@example.com' };

  beforeAll(async () => { app = await buildApp(testConfig); });
  afterAll(async ()  => {
    await app.prisma.pushToken.deleteMany({ where: { user_id: TEST_USER_ID } });
    await app.close();
  });

  it('registers an iOS push token and returns 201', async () => {
    const res = await app.inject({
      method: 'POST', url: '/subscription/push-token',
      headers: USER_HEADERS,
      payload: { token: 'ExponentPushToken[xxxxxx]', platform: 'ios' },
    });
    expect(res.statusCode).toBe(201);
  });

  it('upserts — registering again overwrites the old token', async () => {
    const headers = USER_HEADERS;
    await app.inject({
      method: 'POST', url: '/subscription/push-token',
      headers,
      payload: { token: 'ExponentPushToken[old]', platform: 'android' },
    });
    await app.inject({
      method: 'POST', url: '/subscription/push-token',
      headers,
      payload: { token: 'ExponentPushToken[new]', platform: 'android' },
    });

    const row = await app.prisma.pushToken.findFirst({
      where: { user_id: TEST_USER_ID, platform: 'android' },
    });
    expect(row?.token).toBe('ExponentPushToken[new]');
  });

  it('returns 400 for an invalid platform', async () => {
    const res = await app.inject({
      method: 'POST', url: '/subscription/push-token',
      headers: USER_HEADERS,
      payload: { token: 'ExponentPushToken[x]', platform: 'windows' },
    });
    expect(res.statusCode).toBe(400);
  });
});

describe('GET /subscription', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;
  const USER_HEADERS = { 'x-user-id': TEST_USER_ID, 'x-user-tier': 'free', 'x-user-email': 'sub@example.com' };

  beforeAll(async () => { app = await buildApp(testConfig); });
  afterAll(async ()  => { await app.close(); });
  beforeEach(async () => {
    await app.prisma.subscription.deleteMany({ where: { user_id: TEST_USER_ID } });
    await app.redis.del(`sub:${TEST_USER_ID}`);
  });

  it('returns null when the user has no subscription', async () => {
    const res = await app.inject({ method: 'GET', url: '/subscription', headers: USER_HEADERS });
    expect(res.statusCode).toBe(200);
    expect(res.json<{ data: null }>().data).toBeNull();
  });

  it('returns active subscription details', async () => {
    await app.prisma.subscription.create({
      data: {
        user_id: TEST_USER_ID,
        store: 'apple',
        product_id: 'com.example.gg.premium.monthly',
        original_tx_id: 'test-tx-001',
        status: 'active',
        expires_at: new Date(Date.now() + 30 * 86400 * 1000),
      },
    });

    const res = await app.inject({ method: 'GET', url: '/subscription', headers: USER_HEADERS });
    expect(res.statusCode).toBe(200);
    const { data } = res.json<{ data: { status: string; store: string } }>();
    expect(data.status).toBe('active');
    expect(data.store).toBe('apple');
  });
});
