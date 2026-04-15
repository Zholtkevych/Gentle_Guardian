import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import { buildApp } from '../../app.js';
import type { Config } from '../../config.js';

// These tests require a real Postgres + Redis (integration tests, not unit tests)
const testConfig: Config = {
  NODE_ENV: 'test',
  PORT: 3099,
  DATABASE_URL: process.env['DATABASE_URL'] ?? 'postgresql://auth_user:auth_pass@localhost:5432/db_auth_test',
  REDIS_URL: process.env['REDIS_URL'] ?? 'redis://localhost:6379',
  JWT_PRIVATE_KEY_PATH: process.env['JWT_PRIVATE_KEY_PATH'] ?? './secrets/jwt_private_key.pem',
  JWT_PUBLIC_KEY_PATH: process.env['JWT_PUBLIC_KEY_PATH'] ?? './secrets/jwt_public_key.pem',
  JWT_ACCESS_EXPIRES_IN: '15m',
  JWT_REFRESH_EXPIRES_IN_SECONDS: 86400,
  BCRYPT_ROUNDS: 4, // Low rounds for test speed
};

describe('POST /auth/register', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    app = await buildApp(testConfig);
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns 201 with tokens on valid input', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: {
        email: `test_${Date.now()}@example.com`,
        password: 'securepassword',
        platform: 'ios',
        timezone: 'America/Toronto',
      },
    });

    expect(response.statusCode).toBe(201);
    const body = response.json<{ data: { access_token: string; refresh_token: string } }>();
    expect(body.data.access_token).toBeTruthy();
    expect(body.data.refresh_token).toBeTruthy();
  });

  it('returns 409 when email already exists', async () => {
    const email = `dup_${Date.now()}@example.com`;
    const payload = { email, password: 'securepassword', platform: 'ios', timezone: 'UTC' };

    await app.inject({ method: 'POST', url: '/auth/register', payload });
    const response = await app.inject({ method: 'POST', url: '/auth/register', payload });

    expect(response.statusCode).toBe(409);
    expect(response.json<{ error: { code: string } }>().error.code).toBe('ALREADY_EXISTS');
  });

  it('returns 400 on invalid email', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { email: 'not-an-email', password: 'pass', platform: 'ios', timezone: 'UTC' },
    });
    expect(response.statusCode).toBe(400);
  });
});

describe('POST /auth/login', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    app = await buildApp(testConfig);
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns 401 for wrong password', async () => {
    const email = `login_${Date.now()}@example.com`;
    await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { email, password: 'correctpass', platform: 'ios', timezone: 'UTC' },
    });

    const response = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email, password: 'wrongpass' },
    });

    expect(response.statusCode).toBe(401);
  });
});
