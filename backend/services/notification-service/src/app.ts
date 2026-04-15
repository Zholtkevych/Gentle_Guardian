import Fastify from 'fastify';
import { commonPlugin, getLoggerConfig } from '@gentle-guardian/fastify-common';
import { redisPlugin } from './plugins/redis.js';
import { PushService } from './modules/push/push.service.js';
import { startSubscriptionAlertWorker } from './modules/subscription-alert/subscription-alert.worker.js';
import { startWeeklyTriggerWorker } from './modules/weekly-trigger/weekly-trigger.worker.js';
import type { Config } from './config.js';

export async function buildApp(config: Config) {
  const app = Fastify(getLoggerConfig('notification-service', config.NODE_ENV));

  await app.register(redisPlugin, { url: config.REDIS_URL });

  await app.register(commonPlugin, {
    serviceName: 'notification-service',
    readyCheck: async () => {
      await app.redis.ping();
      return true;
    },
  });

  const pushService = new PushService(
    config.EXPO_ACCESS_TOKEN,
    app.redis,
    config.PUSH_DEDUP_TTL_SECONDS,
  );

  // Fetch push tokens for a user from Redis (subscription-service stores them)
  // Tokens are stored as a Redis hash: push_tokens:{user_id} → { ios: token, android: token }
  const getPushTokensForUser = async (userId: string): Promise<string[]> => {
    const key = `push_tokens:${userId}`;
    const tokens = await app.redis.hvals(key);
    return tokens.filter(Boolean);
  };

  const subAlertWorker = startSubscriptionAlertWorker(pushService, app.redis, getPushTokensForUser);
  const weeklyWorker = startWeeklyTriggerWorker(pushService, app.redis, getPushTokensForUser);

  app.addHook('onClose', async () => {
    await subAlertWorker.close();
    await weeklyWorker.close();
  });

  return app;
}
