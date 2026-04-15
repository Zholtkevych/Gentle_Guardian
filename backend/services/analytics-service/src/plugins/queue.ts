import fp from 'fastify-plugin';
import type { FastifyInstance } from 'fastify';
import { Queue } from 'bullmq';
import type { Redis } from 'ioredis';
import { QUEUE_NAMES } from '@gentle-guardian/events';
import type { GenerateReportJob } from '@gentle-guardian/events';

declare module 'fastify' {
  interface FastifyInstance {
    queues: { reportGenerate: Queue<GenerateReportJob> };
  }
}

export const queuePlugin = fp(async (app: FastifyInstance, opts: { redis: Redis }) => {
  const reportGenerateQueue = new Queue<GenerateReportJob>(QUEUE_NAMES.REPORT_GENERATE, {
    connection: opts.redis,
    defaultJobOptions: { attempts: 3, backoff: { type: 'exponential', delay: 5000 } },
  });
  app.decorate('queues', { reportGenerate: reportGenerateQueue });
  app.addHook('onClose', async () => { await reportGenerateQueue.close(); });
});
