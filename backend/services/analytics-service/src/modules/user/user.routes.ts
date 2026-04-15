import type { FastifyInstance } from 'fastify';
import type { UserController } from './user.controller.js';

export function registerUserRoutes(app: FastifyInstance, controller: UserController): void {
  app.get('/user/me', (req, reply) => controller.getMe(req, reply));
  app.put('/user/me', (req, reply) => controller.updateMe(req, reply));
}
