import fp from 'fastify-plugin';
import type { FastifyInstance } from 'fastify';
import rateLimit from '@fastify/rate-limit';
import type { Redis } from 'ioredis';

export const rateLimitPlugin = fp(
  async (app: FastifyInstance, opts: { redis: Redis }) => {
    // Default: 300 req/min per authenticated user
    await app.register(rateLimit, {
      global: true,
      max: 300,
      timeWindow: '1 minute',
      redis: opts.redis,
      keyGenerator: (request) => {
        // Authenticated requests keyed by user_id, otherwise by IP
        return request.user?.sub ?? request.ip;
      },
      errorResponseBuilder: (_request, context) => ({
        data: null,
        error: {
          code: 'RATE_LIMITED',
          message: `Too many requests. Retry after ${String(context.after)}.`,
        },
      }),
    });

    // Stricter limit on auth endpoints: 20 req/min per IP
    app.register(
      async (authScope) => {
        await authScope.register(rateLimit, {
          max: 20,
          timeWindow: '1 minute',
          redis: opts.redis,
          keyGenerator: (request) => `auth:${request.ip}`,
        });
        authScope.addHook('onRequest', async () => { /* scope hook — rate limit applied */ });
      },
      { prefix: '/auth' },
    );
  },
);
