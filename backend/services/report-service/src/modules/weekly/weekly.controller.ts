import type { FastifyRequest, FastifyReply } from 'fastify';
import { ok } from '@gentle-guardian/types';
import { ERROR_CODES } from '@gentle-guardian/types';
import type { ReportGenerator } from '../generator/report-generator.js';
import { createHttpError } from '../../lib/http-error.js';

export class WeeklyController {
  constructor(private readonly generator: ReportGenerator) {}

  async get(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const { profile_id, week } = request.query as { profile_id?: string; week?: string };

    if (!profile_id || !week) {
      throw createHttpError(400, 'profile_id and week are required', ERROR_CODES.VALIDATION_ERROR);
    }

    const report = await this.generator.generateWeekly(profile_id, week);
    void reply.status(200).send(ok(report, { cached: true, generated_at: new Date().toISOString() }));
  }
}
