import type { FastifyInstance } from 'fastify';
import type { AccountController } from './account.controller.js';
import type { TokenService } from '../token/token.service.js';
import { ERROR_CODES } from '@gentle-guardian/types';
import { createHttpError } from '../../lib/http-error.js';

export function registerAccountRoutes(
  app: FastifyInstance,
  controller: AccountController,
  tokenService: TokenService,
): void {
  // Auth guard for all account routes
  app.addHook('onRequest', async (request) => {
    const authHeader = request.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      throw createHttpError(401, 'Missing authorization header', ERROR_CODES.INVALID_TOKEN);
    }
    try {
      request.user = tokenService.verifyAccessToken(authHeader.slice(7));
    } catch (err: unknown) {
      const isExpired =
        err instanceof Error && err.message.toLowerCase().includes('expired');
      throw createHttpError(
        401,
        isExpired ? 'Token expired' : 'Invalid token',
        isExpired ? ERROR_CODES.TOKEN_EXPIRED : ERROR_CODES.INVALID_TOKEN,
      );
    }
  });

  app.get('/user/me', (req, reply) => controller.getMe(req, reply));
  app.delete('/auth/account', (req, reply) => controller.deleteAccount(req, reply));
}
