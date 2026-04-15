import type { FastifyInstance } from 'fastify';
import type { WebhookController } from './webhook.controller.js';

export function registerWebhookRoutes(app: FastifyInstance, controller: WebhookController): void {
  // Webhooks receive raw bodies (JWS strings from Apple, JSON from Google)
  app.post('/webhooks/apple', { config: { rawBody: true } }, (req, reply) =>
    controller.handleApple(req, reply));
  app.post('/webhooks/google', (req, reply) =>
    controller.handleGoogle(req, reply));
}
