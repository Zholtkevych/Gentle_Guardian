import type { PrismaClient } from '@prisma/client';
import type { RegisterPushTokenRequest } from '@gentle-guardian/types';

export class PushTokenService {
  constructor(private readonly prisma: PrismaClient) {}

  async upsert(userId: string, data: RegisterPushTokenRequest): Promise<void> {
    await this.prisma.pushToken.upsert({
      where: { user_id_platform: { user_id: userId, platform: data.platform } },
      update: { token: data.token },
      create: { user_id: userId, token: data.token, platform: data.platform },
    });
  }

  async getTokensForUser(userId: string): Promise<Array<{ token: string; platform: string }>> {
    return this.prisma.pushToken.findMany({
      where: { user_id: userId },
      select: { token: true, platform: true },
    });
  }
}
