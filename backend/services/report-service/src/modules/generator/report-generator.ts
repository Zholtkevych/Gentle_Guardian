import type { PrismaClient } from '@prisma/client';
import type { Redis } from 'ioredis';
import type { WeeklyReport, MonthlyReport, AllTimeSummary, DailyStat } from '@gentle-guardian/types';

export class ReportGenerator {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly redis: Redis,
    private readonly cacheTtlSeconds: number,
  ) {}

  async generateWeekly(profileId: string, week: string): Promise<WeeklyReport> {
    const cacheKey = `report:${profileId}:${week}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached) as WeeklyReport;

    const { startDate, endDate } = this.parseWeek(week);

    const profile = await this.prisma.childProfile.findFirst({ where: { id: profileId } });
    if (!profile) throw new Error(`Profile ${profileId} not found`);

    const summaries = await this.prisma.sessionSummary.findMany({
      where: {
        child_profile_id: profileId,
        session_date: { gte: startDate, lte: endDate },
      },
      orderBy: { session_date: 'asc' },
    });

    const totalWatch = summaries.reduce((a, s) => a + s.watch_duration_s, 0);
    const totalDistance = summaries.reduce((a, s) => a + s.distance_violations, 0);
    const totalEating = summaries.reduce((a, s) => a + s.eating_violations, 0);
    const totalViolations = totalDistance + totalEating;
    const sessions = summaries.length;

    const complianceScore = sessions === 0
      ? 100
      : Math.max(0, Math.round(100 - (totalViolations / Math.max(sessions, 1)) * 10));

    const dailyBreakdown: DailyStat[] = summaries.map((s) => ({
      date: s.session_date.toISOString().split('T')[0] ?? '',
      violations: s.distance_violations + s.eating_violations,
      watch_s: s.watch_duration_s,
    }));

    const report: WeeklyReport = {
      profile_name: profile.name,
      week,
      total_watch_time_s: totalWatch,
      total_distance_violations: totalDistance,
      total_eating_violations: totalEating,
      compliance_score: complianceScore,
      daily_breakdown: dailyBreakdown,
      trend: 'stable',
    };

    await this.redis.setex(cacheKey, this.cacheTtlSeconds, JSON.stringify(report));
    return report;
  }

  async generateMonthly(profileId: string, month: string): Promise<MonthlyReport> {
    const cacheKey = `report:${profileId}:${month}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached) as MonthlyReport;

    const [year, monthNum] = month.split('-').map(Number);
    const startDate = new Date(year!, (monthNum ?? 1) - 1, 1);
    const endDate = new Date(year!, monthNum ?? 1, 0);

    const profile = await this.prisma.childProfile.findFirst({ where: { id: profileId } });
    if (!profile) throw new Error(`Profile ${profileId} not found`);

    const summaries = await this.prisma.sessionSummary.findMany({
      where: {
        child_profile_id: profileId,
        session_date: { gte: startDate, lte: endDate },
      },
      orderBy: { session_date: 'asc' },
    });

    const totalWatch = summaries.reduce((a, s) => a + s.watch_duration_s, 0);
    const totalDistance = summaries.reduce((a, s) => a + s.distance_violations, 0);
    const totalEating = summaries.reduce((a, s) => a + s.eating_violations, 0);
    const totalViolations = totalDistance + totalEating;
    const sessions = summaries.length;
    const complianceScore = sessions === 0
      ? 100
      : Math.max(0, Math.round(100 - (totalViolations / Math.max(sessions, 1)) * 10));

    const report: MonthlyReport = {
      profile_name: profile.name,
      month,
      total_watch_time_s: totalWatch,
      total_distance_violations: totalDistance,
      total_eating_violations: totalEating,
      compliance_score: complianceScore,
      weekly_breakdown: [],
      trend: 'stable',
    };

    await this.redis.setex(cacheKey, this.cacheTtlSeconds, JSON.stringify(report));
    return report;
  }

  async generateSummary(profileId: string): Promise<AllTimeSummary> {
    const cacheKey = `report:${profileId}:summary`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached) as AllTimeSummary;

    const profile = await this.prisma.childProfile.findFirst({ where: { id: profileId } });
    if (!profile) throw new Error(`Profile ${profileId} not found`);

    const summaries = await this.prisma.sessionSummary.findMany({
      where: { child_profile_id: profileId },
      orderBy: { session_date: 'asc' },
    });

    const totalWatch = summaries.reduce((a, s) => a + s.watch_duration_s, 0);
    const totalDistance = summaries.reduce((a, s) => a + s.distance_violations, 0);
    const totalEating = summaries.reduce((a, s) => a + s.eating_violations, 0);
    const sessions = summaries.length;
    const totalViolations = totalDistance + totalEating;
    const avgCompliance = sessions === 0
      ? 100
      : Math.max(0, Math.round(100 - (totalViolations / Math.max(sessions, 1)) * 10));

    const result: AllTimeSummary = {
      profile_name: profile.name,
      total_sessions: sessions,
      total_watch_time_s: totalWatch,
      total_distance_violations: totalDistance,
      total_eating_violations: totalEating,
      avg_compliance_score: avgCompliance,
      first_session_date: summaries[0]?.session_date.toISOString().split('T')[0] ?? '',
      last_session_date: summaries.at(-1)?.session_date.toISOString().split('T')[0] ?? '',
    };

    await this.redis.setex(cacheKey, 6 * 3600, JSON.stringify(result));
    return result;
  }

  private parseWeek(week: string): { startDate: Date; endDate: Date } {
    const [yearStr, weekStr] = week.split('-W');
    const year = parseInt(yearStr ?? '2026', 10);
    const weekNum = parseInt(weekStr ?? '1', 10);
    const jan4 = new Date(year, 0, 4);
    const startOfWeek1 = new Date(jan4);
    startOfWeek1.setDate(jan4.getDate() - (jan4.getDay() || 7) + 1);
    const startDate = new Date(startOfWeek1);
    startDate.setDate(startOfWeek1.getDate() + (weekNum - 1) * 7);
    const endDate = new Date(startDate);
    endDate.setDate(startDate.getDate() + 6);
    return { startDate, endDate };
  }
}
