import type { PrismaClient } from '@prisma/client';
import type { TokenService } from '../token/token.service.js';
import { createHttpError } from '../../lib/http-error.js';
import { ERROR_CODES } from '@gentle-guardian/types';

export class AccountService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly tokenService: TokenService,
  ) {}

  async getUser(userId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deleted_at: null },
    });

    if (!user) {
      throw createHttpError(404, 'User not found', ERROR_CODES.NOT_FOUND);
    }

    return {
      user_id: user.id,
      email: user.email,
      tier: user.tier as 'free' | 'premium',
      platform: user.platform,
      timezone: user.timezone,
      created_at: user.created_at.toISOString(),
    };
  }

  async deleteAccount(userId: string): Promise<void> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deleted_at: null },
    });

    if (!user) {
      throw createHttpError(404, 'User not found', ERROR_CODES.NOT_FOUND);
    }

    // COPPA/GDPR-K right to erasure — soft delete, purged within 24h by scheduled job
    await this.prisma.user.update({
      where: { id: userId },
      data: { deleted_at: new Date() },
    });

    // Revoke all active refresh tokens immediately
    await this.tokenService.revokeAllRefreshTokens(userId);
  }
}
