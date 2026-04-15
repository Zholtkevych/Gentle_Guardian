import fp from 'fastify-plugin';
import type { FastifyInstance } from 'fastify';
import { randomUUID } from 'crypto';

export const correlationPlugin = fp(async (app: FastifyInstance) => {
  app.addHook('onRequest', async (request) => {
    if (!request.headers['x-correlation-id']) {
      request.headers['x-correlation-id'] = randomUUID();
    }
  });

  app.addHook('onSend', async (request, reply) => {
    const correlationId = request.headers['x-correlation-id'];
    if (correlationId) {
      void reply.header('x-correlation-id', correlationId);
    }
  });
});
