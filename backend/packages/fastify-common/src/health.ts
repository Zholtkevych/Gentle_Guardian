import fp from 'fastify-plugin';
import type { FastifyInstance } from 'fastify';

interface HealthPluginOptions {
  serviceName: string;
  readyCheck?: () => Promise<boolean>;
}

export const healthPlugin = fp(
  async (app: FastifyInstance, opts: HealthPluginOptions) => {
    app.get('/health', async (_request, reply) => {
      return reply.status(200).send({ status: 'ok', service: opts.serviceName });
    });

    app.get('/ready', async (_request, reply) => {
      if (opts.readyCheck) {
        const isReady = await opts.readyCheck();
        if (!isReady) {
          return reply.status(503).send({ status: 'not_ready', service: opts.serviceName });
        }
      }
      return reply.status(200).send({ status: 'ready', service: opts.serviceName });
    });
  },
);
