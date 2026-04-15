import type { FastifyRequest, FastifyReply } from 'fastify';
import { ok, ERROR_CODES } from '@gentle-guardian/types';
import type { ReportGenerator } from '../generator/report-generator.js';
import { createHttpError } from '../../lib/http-error.js';

export class MonthlyController {
  constructor(private readonly generator: ReportGenerator) {}

  async get(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const tier = request.headers['x-user-tier'] as string;
    if (tier !== 'premium') {
      throw createHttpError(403, 'Monthly reports require Premium tier', ERROR_CODES.TIER_REQUIRED);
    }

    const { profile_id, month } = request.query as { profile_id?: string; month?: string };
    if (!profile_id || !month) {
      throw createHttpError(400, 'profile_id and month are required', ERROR_CODES.VALIDATION_ERROR);
    }

    const report = await this.generator.generateMonthly(profile_id, month);
    void reply.status(200).send(ok(report, { cached: true, generated_at: new Date().toISOString() }));
  }
}
