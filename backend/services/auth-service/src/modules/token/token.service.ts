import jwt from 'jsonwebtoken';
import { randomUUID } from 'crypto';
import type { Redis } from 'ioredis';
import type { UserJwtPayload } from '@gentle-guardian/types';
import type { JwtKeys } from '../../lib/jwt-keys.js';

const REFRESH_TOKEN_PREFIX = 'refresh:';

export class TokenService {
  constructor(
    private readonly keys: JwtKeys,
    private readonly redis: Redis,
    private readonly accessExpiresIn: string,
    private readonly refreshExpiresSec: number,
  ) {}

  signAccessToken(payload: Omit<UserJwtPayload, 'iat' | 'exp'>): string {
    return jwt.sign(payload, this.keys.privateKey, {
      algorithm: 'RS256',
      expiresIn: this.accessExpiresIn,
    });
  }

  verifyAccessToken(token: string): UserJwtPayload {
    return jwt.verify(token, this.keys.publicKey, {
      algorithms: ['RS256'],
    }) as UserJwtPayload;
  }

  async issueRefreshToken(userId: string): Promise<string> {
    const token = randomUUID();
    const key = `${REFRESH_TOKEN_PREFIX}${userId}:${token}`;
    await this.redis.setex(key, this.refreshExpiresSec, '1');
    return token;
  }

  async rotateRefreshToken(userId: string, oldToken: string): Promise<string | null> {
    const oldKey = `${REFRESH_TOKEN_PREFIX}${userId}:${oldToken}`;
    // Single-use: delete the old token atomically
    const deleted = await this.redis.del(oldKey);
    if (deleted === 0) {
      return null; // Token not found or already used
    }
    return this.issueRefreshToken(userId);
  }

  async revokeRefreshToken(userId: string, token: string): Promise<void> {
    const key = `${REFRESH_TOKEN_PREFIX}${userId}:${token}`;
    await this.redis.del(key);
  }

  async revokeAllRefreshTokens(userId: string): Promise<void> {
    const pattern = `${REFRESH_TOKEN_PREFIX}${userId}:*`;
    const keys = await this.redis.keys(pattern);
    if (keys.length > 0) {
      await this.redis.del(...keys);
    }
  }
}
