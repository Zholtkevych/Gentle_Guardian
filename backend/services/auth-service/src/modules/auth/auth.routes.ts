import type { FastifyInstance } from 'fastify';
import type { AuthController } from './auth.controller.js';

export function registerAuthRoutes(app: FastifyInstance, controller: AuthController): void {
  app.post('/auth/register', (req, reply) => controller.register(req, reply));
  app.post('/auth/login', (req, reply) => controller.login(req, reply));
}
