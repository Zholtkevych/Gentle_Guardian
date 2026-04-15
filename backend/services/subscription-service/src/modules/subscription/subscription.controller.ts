import type { FastifyRequest, FastifyReply } from 'fastify';
import {
  ValidateAppleReceiptSchema,
  ValidateGoogleReceiptSchema,
  ok,
} from '@gentle-guardian/types';
import type { SubscriptionService } from './subscription.service.js';

export class SubscriptionController {
  constructor(private readonly subscriptionService: SubscriptionService) {}

  async getStatus(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const userId = request.headers['x-user-id'] as string;
    const result = await this.subscriptionService.getStatus(userId);
    void reply.status(200).send(ok(result));
  }

  async validateApple(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const userId = request.headers['x-user-id'] as string;
    const body = ValidateAppleReceiptSchema.parse(request.body);
    const result = await this.subscriptionService.validateApple(userId, body);
    void reply.status(200).send(ok(result));
  }

  async validateGoogle(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const userId = request.headers['x-user-id'] as string;
    const body = ValidateGoogleReceiptSchema.parse(request.body);
    const result = await this.subscriptionService.validateGoogle(userId, body);
    void reply.status(200).send(ok(result));
  }

  async restore(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const userId = request.headers['x-user-id'] as string;
    const result = await this.subscriptionService.getStatus(userId);
    void reply.status(200).send(ok(result));
  }
}
