import type { FastifyRequest, FastifyReply } from 'fastify';
import { SessionSummaryRequestSchema, ok } from '@gentle-guardian/types';
import type { SessionService } from './session.service.js';

export class SessionController {
  constructor(private readonly sessionService: SessionService) {}

  async upload(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const userId = request.headers['x-user-id'] as string;
    const body = SessionSummaryRequestSchema.parse(request.body);
    const result = await this.sessionService.upload(userId, body);
    void reply.status(201).send(ok(result));
  }

  async list(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const userId = request.headers['x-user-id'] as string;
    const { profile_id } = request.query as { profile_id: string };
    const results = await this.sessionService.list(userId, profile_id);
    void reply.status(200).send(ok(results));
  }
}
