import type { FastifyInstance } from 'fastify';
import type { SessionController } from './session.controller.js';

export function registerSessionRoutes(app: FastifyInstance, controller: SessionController): void {
  app.post('/analytics/session', (req, reply) => controller.upload(req, reply));
  app.get('/analytics/session', (req, reply) => controller.list(req, reply));
}
