import Fastify from 'fastify';
import { commonPlugin, getLoggerConfig } from '@gentle-guardian/fastify-common';
import { prismaPlugin } from './plugins/prisma.js';
import { redisPlugin } from './plugins/redis.js';
import { TokenService } from './modules/token/token.service.js';
import { AuthService } from './modules/auth/auth.service.js';
import { AccountService } from './modules/account/account.service.js';
import { AuthController } from './modules/auth/auth.controller.js';
import { TokenController } from './modules/token/token.controller.js';
import { AccountController } from './modules/account/account.controller.js';
import { registerAuthRoutes } from './modules/auth/auth.routes.js';
import { registerTokenRoutes } from './modules/token/token.routes.js';
import { registerAccountRoutes } from './modules/account/account.routes.js';
import { loadJwtKeys } from './lib/jwt-keys.js';
import type { Config } from './config.js';

export async function buildApp(config: Config) {
  const app = Fastify(getLoggerConfig('auth-service', config.NODE_ENV));

  // Infrastructure plugins
  await app.register(prismaPlugin);
  await app.register(redisPlugin, { url: config.REDIS_URL });

  // Common: error handler, correlation IDs, health routes
  await app.register(commonPlugin, {
    serviceName: 'auth-service',
    readyCheck: async () => {
      await app.prisma.$queryRaw`SELECT 1`;
      await app.redis.ping();
      return true;
    },
  });

  // Wire up services
  const jwtKeys = loadJwtKeys(config.JWT_PRIVATE_KEY_PATH, config.JWT_PUBLIC_KEY_PATH);
  const tokenService = new TokenService(
    jwtKeys,
    app.redis,
    config.JWT_ACCESS_EXPIRES_IN,
    config.JWT_REFRESH_EXPIRES_IN_SECONDS,
  );
  const authService = new AuthService(app.prisma, tokenService, config.BCRYPT_ROUNDS);
  const accountService = new AccountService(app.prisma, tokenService);

  // Wire up controllers
  const authController = new AuthController(authService);
  const tokenController = new TokenController(tokenService, app.prisma);
  const accountController = new AccountController(accountService);

  // Register routes
  registerAuthRoutes(app, authController);
  registerTokenRoutes(app, tokenController);
  registerAccountRoutes(app, accountController, tokenService);

  return app;
}
