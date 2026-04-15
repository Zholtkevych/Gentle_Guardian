import type { FastifyInstance } from 'fastify';
import type { ProfileController } from './profile.controller.js';

export function registerProfileRoutes(app: FastifyInstance, controller: ProfileController): void {
  app.get('/profiles', (req, reply) => controller.list(req, reply));
  app.post('/profiles', (req, reply) => controller.create(req, reply));
  app.get('/profiles/:id', (req, reply) => controller.get(req, reply));
  app.put('/profiles/:id', (req, reply) => controller.update(req, reply));
  app.delete('/profiles/:id', (req, reply) => controller.delete(req, reply));
}
