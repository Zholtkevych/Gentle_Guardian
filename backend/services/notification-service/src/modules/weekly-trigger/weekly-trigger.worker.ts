import { Worker } from 'bullmq';
import type { Redis } from 'ioredis';
import { QUEUE_NAMES } from '@gentle-guardian/events';
import type { WeeklyReportTriggerJob } from '@gentle-guardian/events';
import type { PushService } from '../push/push.service.js';

export function startWeeklyTriggerWorker(
  pushService: PushService,
  redis: Redis,
  getPushTokensForUser: (userId: string) => Promise<string[]>,
): Worker {
  const worker = new Worker<WeeklyReportTriggerJob>(
    QUEUE_NAMES.WEEKLY_REPORT_TRIGGER,
    async (job) => {
      const { user_id, week } = job.data;

      const tokens = await getPushTokensForUser(user_id);
      for (const token of tokens) {
        await pushService.send(
          {
            user_id,
            notification_type: 'weekly_report',
            title: 'Your Weekly Report is Ready',
            body: `Your child's screen safety report for week ${week} is now available.`,
            data: { week, screen: 'reports/weekly' },
          },
          token,
        );
      }
    },
    { connection: redis, concurrency: 10 },
  );

  worker.on('failed', (job, err) => {
    console.error(`Weekly trigger failed for job ${job?.id ?? 'unknown'}:`, err);
  });

  return worker;
}
