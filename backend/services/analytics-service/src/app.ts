import Fastify from 'fastify';
import { commonPlugin, getLoggerConfig } from '@gentle-guardian/fastify-common';
import { prismaPlugin } from './plugins/prisma.js';
import { redisPlugin } from './plugins/redis.js';
import { queuePlugin } from './plugins/queue.js';
import { ProfileService } from './modules/profile/profile.service.js';
import { SessionService } from './modules/session/session.service.js';
import { UserService } from './modules/user/user.service.js';
import { ProfileController } from './modules/profile/profile.controller.js';
import { SessionController } from './modules/session/session.controller.js';
import { UserController } from './modules/user/user.controller.js';
import { registerProfileRoutes } from './modules/profile/profile.routes.js';
import { registerSessionRoutes } from './modules/session/session.routes.js';
import { registerUserRoutes } from './modules/user/user.routes.js';
import type { Config } from './config.js';

export async function buildApp(config: Config) {
  const app = Fastify(getLoggerConfig('analytics-service', config.NODE_ENV));

  await app.register(prismaPlugin);
  await app.register(redisPlugin, { url: config.REDIS_URL });
  await app.register(queuePlugin, { redis: app.redis });

  await app.register(commonPlugin, {
    serviceName: 'analytics-service',
    readyCheck: async () => {
      await app.prisma.$queryRaw`SELECT 1`;
      await app.redis.ping();
      return true;
    },
  });

  const profileService = new ProfileService(
    app.prisma,
    config.FREE_TIER_MAX_PROFILES,
    config.PREMIUM_TIER_MAX_PROFILES,
  );
  const sessionService = new SessionService(app.prisma, app.queues.reportGenerate);
  const userService = new UserService(app.prisma);

  registerProfileRoutes(app, new ProfileController(profileService));
  registerSessionRoutes(app, new SessionController(sessionService));
  registerUserRoutes(app, new UserController(userService));

  return app;
}
