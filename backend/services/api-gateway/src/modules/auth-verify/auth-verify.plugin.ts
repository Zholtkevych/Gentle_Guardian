import fp from 'fastify-plugin';
import type { FastifyInstance } from 'fastify';
import { readFileSync } from 'fs';
import jwt from 'jsonwebtoken';
import type { UserJwtPayload } from '@gentle-guardian/types';
import { ERROR_CODES } from '@gentle-guardian/types';
import { createHttpError } from '../../../lib/http-error.js';

// Routes that do NOT require authentication
const PUBLIC_PATHS = new Set([
  '/auth/register',
  '/auth/login',
  '/auth/refresh',
  '/health',
  '/ready',
]);

declare module 'fastify' {
  interface FastifyRequest {
    user: UserJwtPayload;
  }
}

export const authVerifyPlugin = fp(
  async (app: FastifyInstance, opts: { publicKeyPath: string }) => {
    const publicKey = readFileSync(opts.publicKeyPath, 'utf8');

    app.addHook('onRequest', async (request) => {
      if (PUBLIC_PATHS.has(request.url)) return;

      const authHeader = request.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        throw createHttpError(401, 'Missing authorization header', ERROR_CODES.INVALID_TOKEN);
      }

      try {
        request.user = jwt.verify(authHeader.slice(7), publicKey, {
          algorithms: ['RS256'],
        }) as UserJwtPayload;
      } catch (err: unknown) {
        const isExpired = err instanceof Error && err.message.toLowerCase().includes('expired');
        throw createHttpError(
          401,
          isExpired ? 'Token expired' : 'Invalid token',
          isExpired ? ERROR_CODES.TOKEN_EXPIRED : ERROR_CODES.INVALID_TOKEN,
        );
      }
    });
  },
);
