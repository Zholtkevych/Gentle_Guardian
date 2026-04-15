import fp from 'fastify-plugin';
import type { FastifyInstance } from 'fastify';
import { correlationPlugin } from './correlation.js';
import { registerErrorHandler } from './error-handler.js';
import { healthPlugin } from './health.js';

interface CommonPluginOptions {
  serviceName: string;
  readyCheck?: () => Promise<boolean>;
}

export const commonPlugin = fp(
  async (app: FastifyInstance, opts: CommonPluginOptions) => {
    // Correlation IDs on all requests/responses
    await app.register(correlationPlugin);

    // RFC 7807 error handler
    registerErrorHandler(app);

    // Health + readiness routes
    await app.register(healthPlugin, {
      serviceName: opts.serviceName,
      readyCheck: opts.readyCheck,
    });
  },
);
