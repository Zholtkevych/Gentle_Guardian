import type { FastifyRequest, FastifyReply } from 'fastify';
import { ok, ERROR_CODES } from '@gentle-guardian/types';
import type { ReportGenerator } from '../generator/report-generator.js';
import { createHttpError } from '../../lib/http-error.js';

export class SummaryController {
  constructor(private readonly generator: ReportGenerator) {}

  async get(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const { profile_id } = request.query as { profile_id?: string };
    if (!profile_id) {
      throw createHttpError(400, 'profile_id is required', ERROR_CODES.VALIDATION_ERROR);
    }
    const summary = await this.generator.generateSummary(profile_id);
    void reply.status(200).send(ok(summary));
  }
}
