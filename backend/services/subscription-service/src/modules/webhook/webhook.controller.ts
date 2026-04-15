import type { FastifyRequest, FastifyReply } from 'fastify';
import type { WebhookService } from './webhook.service.js';

export class WebhookController {
  constructor(private readonly webhookService: WebhookService) {}

  async handleApple(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    await this.webhookService.handleApple(request.body);
    void reply.status(200).send({ ok: true });
  }

  async handleGoogle(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    await this.webhookService.handleGoogle(request.body);
    void reply.status(200).send({ ok: true });
  }
}
