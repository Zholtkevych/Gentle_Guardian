import { Worker } from 'bullmq';
import type { Redis } from 'ioredis';
import { QUEUE_NAMES } from '@gentle-guardian/events';
import type { SubscriptionChangedJob } from '@gentle-guardian/events';
import type { PushService } from '../push/push.service.js';

const SUBSCRIPTION_MESSAGES: Record<string, { title: string; body: string }> = {
  active: {
    title: 'Gentle Guardian Premium Active',
    body: 'Your Premium subscription is now active. Mindful Munching is enabled.',
  },
  cancelled: {
    title: 'Subscription Cancelled',
    body: 'Your Premium subscription has been cancelled. Features will remain active until expiry.',
  },
  expired: {
    title: 'Subscription Expired',
    body: 'Your Premium subscription has expired. Upgrade to restore Mindful Munching.',
  },
  grace_period: {
    title: 'Payment Issue',
    body: 'There was a problem with your payment. Please update your payment method to keep Premium.',
  },
};

export function startSubscriptionAlertWorker(
  pushService: PushService,
  redis: Redis,
  getPushTokensForUser: (userId: string) => Promise<string[]>,
): Worker {
  const worker = new Worker<SubscriptionChangedJob>(
    QUEUE_NAMES.NOTIFICATION,
    async (job) => {
      const { user_id, status } = job.data;
      const message = SUBSCRIPTION_MESSAGES[status];
      if (!message) return;

      const tokens = await getPushTokensForUser(user_id);
      for (const token of tokens) {
        await pushService.send(
          {
            user_id,
            notification_type:
              status === 'active' ? 'subscription_renewed' : 'subscription_cancelled',
            title: message.title,
            body: message.body,
          },
          token,
        );
      }
    },
    { connection: redis, concurrency: 10 },
  );

  worker.on('failed', (job, err) => {
    console.error(`Subscription alert failed for job ${job?.id ?? 'unknown'}:`, err);
  });

  return worker;
}
