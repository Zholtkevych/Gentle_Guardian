import Fastify from 'fastify';
import { commonPlugin, getLoggerConfig } from '@gentle-guardian/fastify-common';
import { redisPlugin } from './plugins/redis.js';
import { httpClientPlugin } from './plugins/http-client.js';
import { authVerifyPlugin } from './modules/auth-verify/auth-verify.plugin.js';
import { rateLimitPlugin } from './modules/rate-limit/rate-limit.plugin.js';
import { routingPlugin } from './modules/routing/routing.plugin.js';
import type { Config } from './config.js';

export async function buildApp(config: Config) {
  const app = Fastify(getLoggerConfig('api-gateway', config.NODE_ENV));

  await app.register(redisPlugin, { url: config.REDIS_URL });

  await app.register(commonPlugin, {
    serviceName: 'api-gateway',
    readyCheck: async () => {
      await app.redis.ping();
      return true;
    },
  });

  // Downstream HTTP clients with circuit breakers
  await app.register(httpClientPlugin, {
    authUrl: config.AUTH_SERVICE_URL,
    subscriptionUrl: config.SUBSCRIPTION_SERVICE_URL,
    analyticsUrl: config.ANALYTICS_SERVICE_URL,
    reportUrl: config.REPORT_SERVICE_URL,
  });

  // JWT verification on all non-public routes
  await app.register(authVerifyPlugin, { publicKeyPath: config.JWT_PUBLIC_KEY_PATH });

  // Rate limiting
  await app.register(rateLimitPlugin, { redis: app.redis });

  // Route proxying to downstream services
  await app.register(routingPlugin);

  return app;
}
