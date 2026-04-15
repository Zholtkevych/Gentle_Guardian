import type { FastifyRequest, FastifyReply } from 'fastify';
import { ok } from '@gentle-guardian/types';
import { ERROR_CODES } from '@gentle-guardian/types';
import type { AccountService } from './account.service.js';
import { createHttpError } from '../../lib/http-error.js';
import type { UserJwtPayload } from '@gentle-guardian/types';

export class AccountController {
  constructor(private readonly accountService: AccountService) {}

  async getMe(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const user = request.user;
    const result = await this.accountService.getUser(user.sub);
    void reply.status(200).send(ok(result));
  }

  async deleteAccount(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const user = request.user;
    await this.accountService.deleteAccount(user.sub);
    void reply.status(204).send();
  }
}

// Augment Fastify request with authenticated user
declare module 'fastify' {
  interface FastifyRequest {
    user: UserJwtPayload;
  }
}
