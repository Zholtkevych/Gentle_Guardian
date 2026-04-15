import type { FastifyInstance } from 'fastify';
import type { TokenController } from './token.controller.js';

export function registerTokenRoutes(app: FastifyInstance, controller: TokenController): void {
  app.post('/auth/refresh', (req, reply) => controller.refresh(req, reply));
  app.post('/auth/logout', (req, reply) => controller.logout(req, reply));
}
