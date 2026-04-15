import { Worker } from 'bullmq';
import type { Redis } from 'ioredis';
import { QUEUE_NAMES } from '@gentle-guardian/events';
import type { GenerateReportJob } from '@gentle-guardian/events';
import type { ReportGenerator } from './report-generator.js';

export function startGeneratorWorker(generator: ReportGenerator, redis: Redis): Worker {
  const worker = new Worker<GenerateReportJob>(
    QUEUE_NAMES.REPORT_GENERATE,
    async (job) => {
      const { profile_id, report_type, period } = job.data;

      if (report_type === 'weekly') {
        await generator.generateWeekly(profile_id, period);
      } else {
        await generator.generateMonthly(profile_id, period);
      }
    },
    {
      connection: redis,
      concurrency: 5,
    },
  );

  worker.on('failed', (job, err) => {
    console.error(`Report generation failed for job ${job?.id ?? 'unknown'}:`, err);
  });

  return worker;
}
