/**
 * Integration tests — api-gateway.
 * Tests JWT verification, public path bypass, and routing headers.
 * Downstream services are stubbed with lightweight HTTP servers.
 */
import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { buildApp } from './app.js';
import type { Config } from './config.js';
import fs from 'node:fs';
import path from 'node:path';
import { SignJWT, importPKCS8 } from 'jose';

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Start a minimal stub HTTP server that echoes the request headers as JSON. */
function stubServer(): Promise<{ url: string; close: () => void }> {
  return new Promise((resolve) => {
    const server = createServer((req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true, headers: req.headers }));
    });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo;
      resolve({ url: `http://127.0.0.1:${port}`, close: () => server.close() });
    });
  });
}

async function makeAccessToken(privateKeyPath: string, userId = 'user-test-001', tier = 'free') {
  const pem = fs.readFileSync(privateKeyPath, 'utf-8');
  const key = await importPKCS8(pem, 'RS256');
  return new SignJWT({ sub: userId, tier, email: 'test@example.com' })
    .setProtectedHeader({ alg: 'RS256' })
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(key);
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('API Gateway', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;
  let authStub: Awaited<ReturnType<typeof stubServer>>;
  let analyticsStub: Awaited<ReturnType<typeof stubServer>>;
  const PRIVATE_KEY = process.env['JWT_PRIVATE_KEY_PATH'] ?? './secrets/jwt_private_key.pem';
  const PUBLIC_KEY  = process.env['JWT_PUBLIC_KEY_PATH']  ?? './secrets/jwt_public_key.pem';

  const testConfig: Config = {
    NODE_ENV: 'test',
    PORT: 3095,
    REDIS_URL: process.env['REDIS_URL'] ?? 'redis://localhost:6379',
    JWT_PUBLIC_KEY_PATH: PUBLIC_KEY,
    // Service URLs will be overridden after stubs start
    AUTH_SERVICE_URL: '',
    ANALYTICS_SERVICE_URL: '',
    REPORT_SERVICE_URL: 'http://127.0.0.1:1',
    SUBSCRIPTION_SERVICE_URL: 'http://127.0.0.1:1',
  };

  beforeAll(async () => {
    [authStub, analyticsStub] = await Promise.all([stubServer(), stubServer()]);
    testConfig.AUTH_SERVICE_URL = authStub.url;
    testConfig.ANALYTICS_SERVICE_URL = analyticsStub.url;
    app = await buildApp(testConfig);
  });

  afterAll(async () => {
    authStub.close();
    analyticsStub.close();
    await app.close();
  });

  // ── Public paths bypass JWT ──────────────────────────────────────────────

  it('allows POST /auth/register without Authorization header', async () => {
    const res = await app.inject({ method: 'POST', url: '/auth/register', payload: {} });
    // stub returns 200; if JWT guard fires it would be 401
    expect(res.statusCode).not.toBe(401);
  });

  it('allows POST /auth/login without Authorization header', async () => {
    const res = await app.inject({ method: 'POST', url: '/auth/login', payload: {} });
    expect(res.statusCode).not.toBe(401);
  });

  // ── Protected paths require valid JWT ────────────────────────────────────

  it('returns 401 for missing Authorization header on protected route', async () => {
    const res = await app.inject({ method: 'GET', url: '/profiles' });
    expect(res.statusCode).toBe(401);
  });

  it('returns 401 for a malformed token', async () => {
    const res = await app.inject({
      method: 'GET', url: '/profiles',
      headers: { authorization: 'Bearer not.a.jwt' },
    });
    expect(res.statusCode).toBe(401);
  });

  // ── Valid JWT passes through with identity headers ────────────────────────

  it('forwards x-user-id and x-user-tier to downstream service', async () => {
    const token = await makeAccessToken(PRIVATE_KEY);
    const res = await app.inject({
      method: 'GET', url: '/profiles',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(200);
    const { headers } = res.json<{ headers: Record<string, string> }>();
    expect(headers['x-user-id']).toBe('user-test-001');
    expect(headers['x-user-tier']).toBe('free');
  });

  it('propagates x-correlation-id to downstream', async () => {
    const token = await makeAccessToken(PRIVATE_KEY);
    const res = await app.inject({
      method: 'GET', url: '/profiles',
      headers: { authorization: `Bearer ${token}`, 'x-correlation-id': 'test-corr-123' },
    });
    const { headers } = res.json<{ headers: Record<string, string> }>();
    expect(headers['x-correlation-id']).toBe('test-corr-123');
  });

  // ── Health check ─────────────────────────────────────────────────────────

  it('GET /health returns 200', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
  });
});
