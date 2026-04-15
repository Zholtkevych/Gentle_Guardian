import fp from 'fastify-plugin';
import type { FastifyInstance } from 'fastify';
import { Queue } from 'bullmq';
import type { Redis } from 'ioredis';
import { QUEUE_NAMES } from '@gentle-guardian/events';
import type { SubscriptionChangedJob } from '@gentle-guardian/events';

declare module 'fastify' {
  interface FastifyInstance {
    queues: {
      notification: Queue<SubscriptionChangedJob>;
    };
  }
}

export const queuePlugin = fp(async (app: FastifyInstance, opts: { redis: Redis }) => {
  const connection = opts.redis;

  const notificationQueue = new Queue<SubscriptionChangedJob>(QUEUE_NAMES.NOTIFICATION, {
    connection,
    defaultJobOptions: { attempts: 3, backoff: { type: 'exponential', delay: 5000 } },
  });

  app.decorate('queues', { notification: notificationQueue });

  app.addHook('onClose', async () => {
    await notificationQueue.close();
  });
});
