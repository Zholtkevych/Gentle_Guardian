import type { PrismaClient } from '@prisma/client';
import type { Queue } from 'bullmq';
import type { SessionSummaryRequest, SessionSummary } from '@gentle-guardian/types';
import { ERROR_CODES } from '@gentle-guardian/types';
import type { GenerateReportJob } from '@gentle-guardian/events';
import { createHttpError } from '../../lib/http-error.js';

export class SessionService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly reportGenerateQueue: Queue<GenerateReportJob>,
  ) {}

  async upload(userId: string, data: SessionSummaryRequest): Promise<SessionSummary> {
    // Verify profile belongs to this user
    const profile = await this.prisma.childProfile.findFirst({
      where: { id: data.child_profile_id, user_id: userId },
    });
    if (!profile) {
      throw createHttpError(404, 'Profile not found', ERROR_CODES.NOT_FOUND);
    }

    const summary = await this.prisma.sessionSummary.create({
      data: {
        child_profile_id: data.child_profile_id,
        session_date: new Date(data.session_date),
        watch_duration_s: data.watch_duration_s,
        distance_violations: data.distance_violations,
        eating_violations: data.eating_violations,
        total_pause_duration_s: data.total_pause_duration_s,
      },
    });

    // Trigger async report pre-generation for this week
    const weekStr = this.getIsoWeek(new Date(data.session_date));
    await this.reportGenerateQueue.add('generate.weekly', {
      profile_id: data.child_profile_id,
      user_id: userId,
      report_type: 'weekly',
      period: weekStr,
    });

    return {
      id: summary.id,
      child_profile_id: summary.child_profile_id,
      session_date: summary.session_date.toISOString().split('T')[0] ?? data.session_date,
      watch_duration_s: summary.watch_duration_s,
      distance_violations: summary.distance_violations,
      eating_violations: summary.eating_violations,
      total_pause_duration_s: summary.total_pause_duration_s,
    };
  }

  async list(userId: string, profileId: string): Promise<SessionSummary[]> {
    const profile = await this.prisma.childProfile.findFirst({
      where: { id: profileId, user_id: userId },
    });
    if (!profile) {
      throw createHttpError(404, 'Profile not found', ERROR_CODES.NOT_FOUND);
    }

    const summaries = await this.prisma.sessionSummary.findMany({
      where: { child_profile_id: profileId },
      orderBy: { session_date: 'desc' },
      take: 90,
    });

    return summaries.map((s) => ({
      id: s.id,
      child_profile_id: s.child_profile_id,
      session_date: s.session_date.toISOString().split('T')[0] ?? '',
      watch_duration_s: s.watch_duration_s,
      distance_violations: s.distance_violations,
      eating_violations: s.eating_violations,
      total_pause_duration_s: s.total_pause_duration_s,
    }));
  }

  private getIsoWeek(date: Date): string {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
    return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
  }
}
