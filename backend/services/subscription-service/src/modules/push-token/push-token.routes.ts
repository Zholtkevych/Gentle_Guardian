import type { FastifyInstance } from 'fastify';
import type { PushTokenController } from './push-token.controller.js';

export function registerPushTokenRoutes(app: FastifyInstance, controller: PushTokenController): void {
  app.post('/user/push-token', (req, reply) => controller.register(req, reply));
}
