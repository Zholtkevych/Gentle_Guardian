import type { FastifyRequest, FastifyReply } from 'fastify';
import { RegisterRequestSchema, LoginRequestSchema } from '@gentle-guardian/types';
import { ok } from '@gentle-guardian/types';
import type { AuthService } from './auth.service.js';

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  async register(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const body = RegisterRequestSchema.parse(request.body);
    const result = await this.authService.register(body);
    void reply.status(201).send(ok(result));
  }

  async login(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const body = LoginRequestSchema.parse(request.body);
    const result = await this.authService.login(body);
    void reply.status(200).send(ok(result));
  }
}
