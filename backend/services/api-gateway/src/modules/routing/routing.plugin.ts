import fp from 'fastify-plugin';
import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import type { ServiceClients } from '../../plugins/http-client.js';

// Proxy a request to a downstream service and pipe the response back
async function proxy(
  client: ServiceClients[keyof ServiceClients],
  method: 'get' | 'post' | 'put' | 'delete',
  path: string,
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const headers: Record<string, string> = {};

  // Forward correlation ID
  const correlationId = request.headers['x-correlation-id'];
  if (correlationId) headers['x-correlation-id'] = String(correlationId);

  // Forward authenticated user identity as a trusted internal header
  if (request.user) {
    headers['x-user-id'] = request.user.sub;
    headers['x-user-tier'] = request.user.tier;
    headers['x-user-email'] = request.user.email;
  }

  const body = method !== 'get' && method !== 'delete' ? request.body : undefined;

  const upstream =
    method === 'get' || method === 'delete'
      ? await client[method](path, headers)
      : await client[method](path, body, headers);

  const upstreamBody = await upstream.json();
  void reply.status(upstream.status).send(upstreamBody);
}

export const routingPlugin = fp(
  async (app: FastifyInstance) => {
    const { services } = app;

    // ── Auth routes (public) ────────────────────────────────────────────────
    app.post('/auth/register', (req, reply) =>
      proxy(services.auth, 'post', '/auth/register', req, reply));
    app.post('/auth/login', (req, reply) =>
      proxy(services.auth, 'post', '/auth/login', req, reply));
    app.post('/auth/refresh', (req, reply) =>
      proxy(services.auth, 'post', '/auth/refresh', req, reply));
    app.post('/auth/logout', (req, reply) =>
      proxy(services.auth, 'post', '/auth/logout', req, reply));
    app.delete('/auth/account', (req, reply) =>
      proxy(services.auth, 'delete', '/auth/account', req, reply));

    // ── User routes ─────────────────────────────────────────────────────────
    app.get('/user/me', (req, reply) =>
      proxy(services.analytics, 'get', '/user/me', req, reply));
    app.put('/user/me', (req, reply) =>
      proxy(services.analytics, 'put', '/user/me', req, reply));
    app.post('/user/push-token', (req, reply) =>
      proxy(services.subscription, 'post', '/user/push-token', req, reply));

    // ── Child profile routes ─────────────────────────────────────────────────
    app.get('/profiles', (req, reply) =>
      proxy(services.analytics, 'get', '/profiles', req, reply));
    app.post('/profiles', (req, reply) =>
      proxy(services.analytics, 'post', '/profiles', req, reply));
    app.get('/profiles/:id', (req, reply) =>
      proxy(services.analytics, 'get', `/profiles/${(req.params as { id: string }).id}`, req, reply));
    app.put('/profiles/:id', (req, reply) =>
      proxy(services.analytics, 'put', `/profiles/${(req.params as { id: string }).id}`, req, reply));
    app.delete('/profiles/:id', (req, reply) =>
      proxy(services.analytics, 'delete', `/profiles/${(req.params as { id: string }).id}`, req, reply));

    // ── Subscription routes ──────────────────────────────────────────────────
    app.get('/subscription', (req, reply) =>
      proxy(services.subscription, 'get', '/subscription', req, reply));
    app.post('/subscription/validate/apple', (req, reply) =>
      proxy(services.subscription, 'post', '/subscription/validate/apple', req, reply));
    app.post('/subscription/validate/google', (req, reply) =>
      proxy(services.subscription, 'post', '/subscription/validate/google', req, reply));
    app.post('/subscription/restore', (req, reply) =>
      proxy(services.subscription, 'post', '/subscription/restore', req, reply));

    // ── Analytics routes ─────────────────────────────────────────────────────
    app.post('/analytics/session', (req, reply) =>
      proxy(services.analytics, 'post', '/analytics/session', req, reply));
    app.get('/analytics/session', (req, reply) =>
      proxy(services.analytics, 'get', '/analytics/session', req, reply));

    // ── Report routes ────────────────────────────────────────────────────────
    app.get('/reports/weekly', (req, reply) =>
      proxy(services.report, 'get', '/reports/weekly', req, reply));
    app.get('/reports/monthly', (req, reply) =>
      proxy(services.report, 'get', '/reports/monthly', req, reply));
    app.get('/reports/summary', (req, reply) =>
      proxy(services.report, 'get', '/reports/summary', req, reply));

    // ── Webhook routes (no auth) ─────────────────────────────────────────────
    app.post('/webhooks/apple', (req, reply) =>
      proxy(services.subscription, 'post', '/webhooks/apple', req, reply));
    app.post('/webhooks/google', (req, reply) =>
      proxy(services.subscription, 'post', '/webhooks/google', req, reply));
  },
);
