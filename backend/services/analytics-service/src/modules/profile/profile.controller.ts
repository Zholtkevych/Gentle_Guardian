import type { FastifyRequest, FastifyReply } from 'fastify';
import {
  CreateProfileRequestSchema,
  UpdateProfileRequestSchema,
  ok,
} from '@gentle-guardian/types';
import type { ProfileService } from './profile.service.js';

export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  async list(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const userId = request.headers['x-user-id'] as string;
    const profiles = await this.profileService.list(userId);
    void reply.status(200).send(ok(profiles));
  }

  async get(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const userId = request.headers['x-user-id'] as string;
    const { id } = request.params as { id: string };
    const profile = await this.profileService.get(userId, id);
    void reply.status(200).send(ok(profile));
  }

  async create(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const userId = request.headers['x-user-id'] as string;
    const tier = (request.headers['x-user-tier'] as 'free' | 'premium') ?? 'free';
    const body = CreateProfileRequestSchema.parse(request.body);
    const profile = await this.profileService.create(userId, tier, body);
    void reply.status(201).send(ok(profile));
  }

  async update(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const userId = request.headers['x-user-id'] as string;
    const tier = (request.headers['x-user-tier'] as 'free' | 'premium') ?? 'free';
    const { id } = request.params as { id: string };
    const body = UpdateProfileRequestSchema.parse(request.body);
    const profile = await this.profileService.update(userId, id, tier, body);
    void reply.status(200).send(ok(profile));
  }

  async delete(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const userId = request.headers['x-user-id'] as string;
    const { id } = request.params as { id: string };
    await this.profileService.delete(userId, id);
    void reply.status(204).send();
  }
}
