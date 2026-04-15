import bcrypt from 'bcrypt';
import type { PrismaClient } from '@prisma/client';
import type { RegisterRequest, LoginRequest, AuthTokensResponse } from '@gentle-guardian/types';
import { ERROR_CODES } from '@gentle-guardian/types';
import type { TokenService } from '../token/token.service.js';
import { createHttpError } from '../../lib/http-error.js';

export class AuthService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly tokenService: TokenService,
    private readonly bcryptRounds: number,
  ) {}

  async register(data: RegisterRequest): Promise<AuthTokensResponse> {
    const existing = await this.prisma.user.findFirst({
      where: { email: data.email, deleted_at: null },
    });

    if (existing) {
      throw createHttpError(409, 'Email already registered', ERROR_CODES.ALREADY_EXISTS);
    }

    const password_hash = await bcrypt.hash(data.password, this.bcryptRounds);

    const user = await this.prisma.user.create({
      data: {
        email: data.email,
        password_hash,
        platform: data.platform,
        timezone: data.timezone,
        tier: 'free',
      },
    });

    const accessToken = this.tokenService.signAccessToken({
      sub: user.id,
      email: user.email,
      tier: 'free',
    });

    const refreshToken = await this.tokenService.issueRefreshToken(user.id);

    return {
      user_id: user.id,
      email: user.email,
      tier: 'free',
      access_token: accessToken,
      refresh_token: refreshToken,
    };
  }

  async login(data: LoginRequest): Promise<AuthTokensResponse> {
    const user = await this.prisma.user.findFirst({
      where: { email: data.email, deleted_at: null },
    });

    if (!user) {
      throw createHttpError(401, 'Invalid email or password', ERROR_CODES.INVALID_TOKEN);
    }

    const valid = await bcrypt.compare(data.password, user.password_hash);
    if (!valid) {
      throw createHttpError(401, 'Invalid email or password', ERROR_CODES.INVALID_TOKEN);
    }

    const tier = user.tier as 'free' | 'premium';

    const accessToken = this.tokenService.signAccessToken({
      sub: user.id,
      email: user.email,
      tier,
    });

    const refreshToken = await this.tokenService.issueRefreshToken(user.id);

    return {
      user_id: user.id,
      email: user.email,
      tier,
      access_token: accessToken,
      refresh_token: refreshToken,
    };
  }
}
