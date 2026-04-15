import Fastify from 'fastify';
import { commonPlugin, getLoggerConfig } from '@gentle-guardian/fastify-common';
import { prismaPlugin } from './plugins/prisma.js';
import { redisPlugin } from './plugins/redis.js';
import { ReportGenerator } from './modules/generator/report-generator.js';
import { startGeneratorWorker } from './modules/generator/generator.worker.js';
import { WeeklyController } from './modules/weekly/weekly.controller.js';
import { MonthlyController } from './modules/monthly/monthly.controller.js';
import { SummaryController } from './modules/summary/summary.controller.js';
import type { Config } from './config.js';

export async function buildApp(config: Config) {
  const app = Fastify(getLoggerConfig('report-service', config.NODE_ENV));

  await app.register(prismaPlugin);
  await app.register(redisPlugin, { url: config.REDIS_URL });

  await app.register(commonPlugin, {
    serviceName: 'report-service',
    readyCheck: async () => {
      await app.prisma.$queryRaw`SELECT 1`;
      await app.redis.ping();
      return true;
    },
  });

  const cacheTtlSeconds = config.REPORT_CACHE_TTL_HOURS * 3600;
  const generator = new ReportGenerator(app.prisma, app.redis, cacheTtlSeconds);

  // Start BullMQ worker for async report generation
  const worker = startGeneratorWorker(generator, app.redis);
  app.addHook('onClose', async () => { await worker.close(); });

  // Wire controllers and routes
  const weeklyController = new WeeklyController(generator);
  const monthlyController = new MonthlyController(generator);
  const summaryController = new SummaryController(generator);

  app.get('/reports/weekly', (req, reply) => weeklyController.get(req, reply));
  app.get('/reports/monthly', (req, reply) => monthlyController.get(req, reply));
  app.get('/reports/summary', (req, reply) => summaryController.get(req, reply));

  return app;
}
