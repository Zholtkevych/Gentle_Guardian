import type { FastifyRequest, FastifyReply } from 'fastify';
import { UpdateUserProfileSchema, ok } from '@gentle-guardian/types';
import type { UserService } from './user.service.js';

export class UserController {
  constructor(private readonly userService: UserService) {}

  async getMe(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const userId = request.headers['x-user-id'] as string;
    const email = request.headers['x-user-email'] as string;
    const tier = request.headers['x-user-tier'] as string;
    const result = await this.userService.getProfile(userId, email, tier);
    void reply.status(200).send(ok(result));
  }

  async updateMe(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const userId = request.headers['x-user-id'] as string;
    const body = UpdateUserProfileSchema.parse(request.body);
    await this.userService.updateProfile(userId, body);
    void reply.status(204).send();
  }
}
