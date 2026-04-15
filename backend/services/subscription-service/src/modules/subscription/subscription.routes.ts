import type { FastifyInstance } from 'fastify';
import type { SubscriptionController } from './subscription.controller.js';

export function registerSubscriptionRoutes(
  app: FastifyInstance,
  controller: SubscriptionController,
): void {
  app.get('/subscription', (req, reply) => controller.getStatus(req, reply));
  app.post('/subscription/validate/apple', (req, reply) => controller.validateApple(req, reply));
  app.post('/subscription/validate/google', (req, reply) => controller.validateGoogle(req, reply));
  app.post('/subscription/restore', (req, reply) => controller.restore(req, reply));
}
