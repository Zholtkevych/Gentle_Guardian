import type { FastifyRequest, FastifyReply } from 'fastify';
import { RefreshRequestSchema, ok } from '@gentle-guardian/types';
import { ERROR_CODES } from '@gentle-guardian/types';
import type { TokenService } from './token.service.js';
import type { PrismaClient } from '@prisma/client';
import { createHttpError } from '../../lib/http-error.js';

export class TokenController {
  constructor(
    private readonly tokenService: TokenService,
    private readonly prisma: PrismaClient,
  ) {}

  async refresh(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const { refresh_token } = RefreshRequestSchema.parse(request.body);

    // Decode the access token header to extract user_id — even if expired
    const authHeader = request.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      throw createHttpError(401, 'Authorization header required', ERROR_CODES.INVALID_TOKEN);
    }

    let userId: string;
    try {
      const payload = this.tokenService.verifyAccessToken(authHeader.slice(7));
      userId = payload.sub;
    } catch {
      // Token may be expired — decode without verification to get user_id
      const [, payloadB64] = authHeader.slice(7).split('.');
      if (!payloadB64) {
        throw createHttpError(401, 'Malformed token', ERROR_CODES.INVALID_TOKEN);
      }
      const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString()) as {
        sub?: string;
      };
      if (!payload.sub) {
        throw createHttpError(401, 'Malformed token', ERROR_CODES.INVALID_TOKEN);
      }
      userId = payload.sub;
    }

    const newRefreshToken = await this.tokenService.rotateRefreshToken(userId, refresh_token);
    if (!newRefreshToken) {
      throw createHttpError(401, 'Refresh token invalid or already used', ERROR_CODES.INVALID_TOKEN);
    }

    const user = await this.prisma.user.findFirst({
      where: { id: userId, deleted_at: null },
    });
    if (!user) {
      throw createHttpError(401, 'User not found', ERROR_CODES.INVALID_TOKEN);
    }

    const newAccessToken = this.tokenService.signAccessToken({
      sub: user.id,
      email: user.email,
      tier: user.tier as 'free' | 'premium',
    });

    void reply.status(200).send(ok({ access_token: newAccessToken, refresh_token: newRefreshToken }));
  }

  async logout(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const { refresh_token } = RefreshRequestSchema.parse(request.body);

    const authHeader = request.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      try {
        const payload = this.tokenService.verifyAccessToken(authHeader.slice(7));
        await this.tokenService.revokeRefreshToken(payload.sub, refresh_token);
      } catch {
        // Best-effort logout — don't fail if token is already expired
      }
    }

    void reply.status(204).send();
  }
}
