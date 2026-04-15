/**
 * Integration tests — token rotation and refresh endpoints.
 */
import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import { buildApp } from '../../app.js';
import type { Config } from '../../config.js';

const testConfig: Config = {
  NODE_ENV: 'test',
  PORT: 3096,
  DATABASE_URL: process.env['DATABASE_URL'] ?? 'postgresql://gg:gg_test_pw@localhost:5432/auth_db',
  REDIS_URL: process.env['REDIS_URL'] ?? 'redis://localhost:6379',
  JWT_PRIVATE_KEY_PATH: process.env['JWT_PRIVATE_KEY_PATH'] ?? './secrets/jwt_private_key.pem',
  JWT_PUBLIC_KEY_PATH:  process.env['JWT_PUBLIC_KEY_PATH']  ?? './secrets/jwt_public_key.pem',
  JWT_ACCESS_EXPIRES_IN: '15m',
  JWT_REFRESH_EXPIRES_IN_SECONDS: 86400,
  BCRYPT_ROUNDS: 4,
};

async function register(app: Awaited<ReturnType<typeof buildApp>>, suffix: string) {
  const res = await app.inject({
    method: 'POST', url: '/auth/register',
    payload: { email: `token_${suffix}_${Date.now()}@example.com`, password: 'test1234', platform: 'ios', timezone: 'UTC' },
  });
  return res.json<{ data: { access_token: string; refresh_token: string } }>().data;
}

describe('POST /auth/refresh', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;
  beforeAll(async () => { app = await buildApp(testConfig); });
  afterAll(async ()  => { await app.close(); });

  it('issues new tokens on valid refresh token', async () => {
    const { refresh_token } = await register(app, 'refresh');
    const res = await app.inject({
      method: 'POST', url: '/auth/refresh',
      payload: { refresh_token },
    });
    expect(res.statusCode).toBe(200);
    const { data } = res.json<{ data: { access_token: string; refresh_token: string } }>();
    expect(data.access_token).toBeTruthy();
    expect(data.refresh_token).toBeTruthy();
    expect(data.refresh_token).not.toBe(refresh_token); // new token issued
  });

  it('rejects reuse of an already-rotated refresh token (single-use)', async () => {
    const { refresh_token: original } = await register(app, 'reuse');
    // First use — valid
    await app.inject({ method: 'POST', url: '/auth/refresh', payload: { refresh_token: original } });
    // Second use of the same token — must fail
    const res = await app.inject({ method: 'POST', url: '/auth/refresh', payload: { refresh_token: original } });
    expect(res.statusCode).toBe(401);
  });

  it('returns 401 for a completely invalid token', async () => {
    const res = await app.inject({
      method: 'POST', url: '/auth/refresh',
      payload: { refresh_token: 'this-is-not-a-valid-token' },
    });
    expect(res.statusCode).toBe(401);
  });
});

describe('POST /auth/logout', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;
  beforeAll(async () => { app = await buildApp(testConfig); });
  afterAll(async ()  => { await app.close(); });

  it('returns 204 and invalidates the refresh token', async () => {
    const { access_token, refresh_token } = await register(app, 'logout');

    const logoutRes = await app.inject({
      method: 'POST', url: '/auth/logout',
      headers: { authorization: `Bearer ${access_token}` },
      payload: { refresh_token },
    });
    expect(logoutRes.statusCode).toBe(204);

    // Refresh token must now be rejected
    const refreshRes = await app.inject({
      method: 'POST', url: '/auth/refresh',
      payload: { refresh_token },
    });
    expect(refreshRes.statusCode).toBe(401);
  });
});

describe('GET /user/me', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;
  beforeAll(async () => { app = await buildApp(testConfig); });
  afterAll(async ()  => { await app.close(); });

  it('returns user info for a valid access token', async () => {
    const { access_token } = await register(app, 'me');
    const res = await app.inject({
      method: 'GET', url: '/user/me',
      headers: { authorization: `Bearer ${access_token}` },
    });
    expect(res.statusCode).toBe(200);
    const { data } = res.json<{ data: { email: string; tier: string } }>();
    expect(data.email).toContain('token_me_');
    expect(data.tier).toBe('free');
  });

  it('returns 401 without an auth header', async () => {
    const res = await app.inject({ method: 'GET', url: '/user/me' });
    expect(res.statusCode).toBe(401);
  });
});
