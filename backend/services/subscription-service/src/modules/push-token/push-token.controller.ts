import type { FastifyRequest, FastifyReply } from 'fastify';
import { RegisterPushTokenSchema, ok } from '@gentle-guardian/types';
import type { PushTokenService } from './push-token.service.js';

export class PushTokenController {
  constructor(private readonly pushTokenService: PushTokenService) {}

  async register(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const body = RegisterPushTokenSchema.parse(request.body);
    const userId = request.headers['x-user-id'] as string;
    await this.pushTokenService.upsert(userId, body);
    void reply.status(204).send();
  }
}
