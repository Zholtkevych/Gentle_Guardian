import Fastify from 'fastify';
import { commonPlugin, getLoggerConfig } from '@gentle-guardian/fastify-common';
import { prismaPlugin } from './plugins/prisma.js';
import { redisPlugin } from './plugins/redis.js';
import { queuePlugin } from './plugins/queue.js';
import { IapEventsService } from './modules/iap-events/iap-events.service.js';
import { SubscriptionService } from './modules/subscription/subscription.service.js';
import { WebhookService } from './modules/webhook/webhook.service.js';
import { PushTokenService } from './modules/push-token/push-token.service.js';
import { SubscriptionController } from './modules/subscription/subscription.controller.js';
import { WebhookController } from './modules/webhook/webhook.controller.js';
import { PushTokenController } from './modules/push-token/push-token.controller.js';
import { registerSubscriptionRoutes } from './modules/subscription/subscription.routes.js';
import { registerWebhookRoutes } from './modules/webhook/webhook.routes.js';
import { registerPushTokenRoutes } from './modules/push-token/push-token.routes.js';
import type { Config } from './config.js';

export async function buildApp(config: Config) {
  const app = Fastify(getLoggerConfig('subscription-service', config.NODE_ENV));

  await app.register(prismaPlugin);
  await app.register(redisPlugin, { url: config.REDIS_URL });
  await app.register(queuePlugin, { redis: app.redis });

  await app.register(commonPlugin, {
    serviceName: 'subscription-service',
    readyCheck: async () => {
      await app.prisma.$queryRaw`SELECT 1`;
      await app.redis.ping();
      return true;
    },
  });

  // Wire services
  const iapEventsService = new IapEventsService(app.prisma, app.queues.notification);
  const subscriptionService = new SubscriptionService(
    app.prisma,
    app.redis,
    iapEventsService,
    {
      bundleId: config.APPLE_BUNDLE_ID,
      issuerId: config.APPLE_ISSUER_ID,
      keyId: config.APPLE_KEY_ID,
      privateKeyPath: config.APPLE_PRIVATE_KEY_PATH,
    },
    {
      packageName: config.GOOGLE_PACKAGE_NAME,
      serviceAccountKeyPath: config.GOOGLE_SERVICE_ACCOUNT_KEY_PATH,
    },
  );
  const webhookService = new WebhookService(app.prisma, app.redis, iapEventsService);
  const pushTokenService = new PushTokenService(app.prisma);

  // Wire controllers
  const subscriptionController = new SubscriptionController(subscriptionService);
  const webhookController = new WebhookController(webhookService);
  const pushTokenController = new PushTokenController(pushTokenService);

  // Register routes
  registerSubscriptionRoutes(app, subscriptionController);
  registerWebhookRoutes(app, webhookController);
  registerPushTokenRoutes(app, pushTokenController);

  return app;
}
