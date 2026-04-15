import type { PrismaClient } from '@prisma/client';
import type { UpdateUserProfileRequest } from '@gentle-guardian/types';

export class UserService {
  constructor(private readonly prisma: PrismaClient) {}

  async getProfile(userId: string, userEmail: string, userTier: string) {
    const prefs = await this.prisma.userPreference.findUnique({ where: { user_id: userId } });
    const profileCount = await this.prisma.childProfile.count({ where: { user_id: userId } });

    return {
      user_id: userId,
      email: userEmail,
      tier: userTier,
      child_profiles_count: profileCount,
      preferences: prefs
        ? {
            timezone: prefs.timezone,
            weekly_report_push: prefs.weekly_report_push,
            subscription_alert_push: prefs.subscription_alert_push,
          }
        : null,
    };
  }

  async updateProfile(userId: string, data: UpdateUserProfileRequest) {
    const updateData: Record<string, unknown> = {};
    if (data.timezone) updateData['timezone'] = data.timezone;
    if (data.notification_preferences?.weekly_report !== undefined) {
      updateData['weekly_report_push'] = data.notification_preferences.weekly_report;
    }
    if (data.notification_preferences?.subscription_alerts !== undefined) {
      updateData['subscription_alert_push'] = data.notification_preferences.subscription_alerts;
    }

    await this.prisma.userPreference.upsert({
      where: { user_id: userId },
      update: updateData,
      create: { user_id: userId, ...updateData },
    });
  }
}
