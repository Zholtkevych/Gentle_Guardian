/**
 * Unit tests for ReportGenerator — pure logic only.
 * No DB or Redis: Prisma and Redis are fully mocked.
 */
import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { ReportGenerator } from './report-generator.js';
import type { PrismaClient } from '@prisma/client';
import type { Redis } from 'ioredis';

// ── Minimal stubs ────────────────────────────────────────────────────────────

const mockProfile = {
  id: 'prof-001',
  user_id: 'user-001',
  name: 'Sofia',
  age_group: 'child',
  distance_threshold_cm: 100,
  eating_detection: false,
  sensitivity: 'medium',
  created_at: new Date('2025-01-01'),
};

function makePrisma(summaries: object[] = []): PrismaClient {
  return {
    childProfile: {
      findFirst: jest.fn().mockResolvedValue(mockProfile),
    },
    sessionSummary: {
      findMany: jest.fn().mockResolvedValue(summaries),
      aggregate: jest.fn().mockResolvedValue({
        _sum: { watch_duration_s: 3600, distance_violations: 4, eating_violations: 1 },
        _count: { id: 5 },
        _avg: { distance_violations: 0.8 },
      }),
    },
  } as unknown as PrismaClient;
}

function makeRedis(cached: string | null = null): Redis {
  return {
    get: jest.fn().mockResolvedValue(cached),
    setex: jest.fn().mockResolvedValue('OK'),
  } as unknown as Redis;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeGenerator(prisma: PrismaClient, redis: Redis) {
  return new ReportGenerator(prisma, redis, 86400);
}

// ── compliance score ─────────────────────────────────────────────────────────

describe('compliance score formula', () => {
  it('returns 100 when there are no sessions', async () => {
    const gen = makeGenerator(makePrisma([]), makeRedis());
    const report = await gen.generateWeekly('prof-001', '2025-W01');
    expect(report.compliance_score).toBe(100);
  });

  it('scores 90 for 1 violation across 1 session', async () => {
    const gen = makeGenerator(makePrisma([{
      child_profile_id: 'prof-001',
      session_date: new Date('2025-01-06'),
      watch_duration_s: 600,
      distance_violations: 1,
      eating_violations: 0,
      total_pause_duration_s: 30,
    }]), makeRedis());
    const report = await gen.generateWeekly('prof-001', '2025-W02');
    // formula: max(0, 100 - (1/1)*10) = 90
    expect(report.compliance_score).toBe(90);
  });

  it('scores 80 for 2 violations across 1 session', async () => {
    const gen = makeGenerator(makePrisma([{
      child_profile_id: 'prof-001',
      session_date: new Date('2025-01-06'),
      watch_duration_s: 600,
      distance_violations: 1,
      eating_violations: 1,
      total_pause_duration_s: 60,
    }]), makeRedis());
    const report = await gen.generateWeekly('prof-001', '2025-W02');
    // (2/1)*10 = 20 penalty → 80
    expect(report.compliance_score).toBe(80);
  });

  it('never goes below 0', async () => {
    // 20 violations across 1 session → penalty = 200, floored at 0
    const gen = makeGenerator(makePrisma([{
      child_profile_id: 'prof-001',
      session_date: new Date('2025-01-06'),
      watch_duration_s: 1200,
      distance_violations: 15,
      eating_violations: 5,
      total_pause_duration_s: 500,
    }]), makeRedis());
    const report = await gen.generateWeekly('prof-001', '2025-W02');
    expect(report.compliance_score).toBeGreaterThanOrEqual(0);
  });

  it('averages violations across multiple sessions', async () => {
    // 2 sessions × 1 violation each → (2/2)*10 = 10 penalty → score 90
    const gen = makeGenerator(makePrisma([
      { child_profile_id: 'prof-001', session_date: new Date('2025-01-06'), watch_duration_s: 600, distance_violations: 1, eating_violations: 0, total_pause_duration_s: 30 },
      { child_profile_id: 'prof-001', session_date: new Date('2025-01-07'), watch_duration_s: 900, distance_violations: 1, eating_violations: 0, total_pause_duration_s: 30 },
    ]), makeRedis());
    const report = await gen.generateWeekly('prof-001', '2025-W02');
    expect(report.compliance_score).toBe(90);
  });
});

// ── parseWeek ─────────────────────────────────────────────────────────────────

describe('parseWeek — ISO 8601 week to date range', () => {
  // Access via a thin wrapper that exposes the private method for testing
  class TestableGenerator extends ReportGenerator {
    public parseWeekPublic(week: string) {
      // @ts-expect-error accessing private
      return this.parseWeek(week);
    }
  }

  function make() {
    return new TestableGenerator(makePrisma(), makeRedis(), 86400);
  }

  it('2025-W01 starts on Monday 30 Dec 2024', () => {
    const { startDate } = make().parseWeekPublic('2025-W01');
    expect(startDate.toISOString().slice(0, 10)).toBe('2024-12-30');
  });

  it('2025-W01 ends on Sunday 5 Jan 2025', () => {
    const { endDate } = make().parseWeekPublic('2025-W01');
    expect(endDate.toISOString().slice(0, 10)).toBe('2025-01-05');
  });

  it('week span is always 7 days', () => {
    const weeks = ['2025-W01', '2025-W10', '2025-W52', '2026-W01'];
    const gen = make();
    for (const w of weeks) {
      const { startDate, endDate } = gen.parseWeekPublic(w);
      const diff = (endDate.getTime() - startDate.getTime()) / 86_400_000;
      expect(diff).toBe(6); // 6 days between Mon and Sun inclusive
    }
  });

  it('2025-W02 starts on Monday 6 Jan 2025', () => {
    const { startDate } = make().parseWeekPublic('2025-W02');
    expect(startDate.toISOString().slice(0, 10)).toBe('2025-01-06');
  });
});

// ── Redis cache ───────────────────────────────────────────────────────────────

describe('weekly report cache', () => {
  it('returns cached value without hitting Prisma', async () => {
    const cached = JSON.stringify({
      profile_name: 'Sofia', week: '2025-W02',
      total_watch_time_s: 1000, total_distance_violations: 2,
      total_eating_violations: 0, compliance_score: 80,
      daily_breakdown: [], trend: 'stable',
    });
    const prisma = makePrisma();
    const gen = makeGenerator(prisma, makeRedis(cached));
    const report = await gen.generateWeekly('prof-001', '2025-W02');

    expect(report.compliance_score).toBe(80);
    expect(prisma.sessionSummary.findMany).not.toHaveBeenCalled();
  });

  it('stores result in Redis on cache miss', async () => {
    const redis = makeRedis(null);
    const gen = makeGenerator(makePrisma([]), redis);
    await gen.generateWeekly('prof-001', '2025-W02');
    expect(redis.setex).toHaveBeenCalledWith(
      'report:prof-001:2025-W02',
      86400,
      expect.any(String),
    );
  });
});

// ── daily breakdown ───────────────────────────────────────────────────────────

describe('daily breakdown shape', () => {
  it('includes one entry per session', async () => {
    const gen = makeGenerator(makePrisma([
      { child_profile_id: 'prof-001', session_date: new Date('2025-01-06'), watch_duration_s: 600, distance_violations: 1, eating_violations: 0, total_pause_duration_s: 30 },
      { child_profile_id: 'prof-001', session_date: new Date('2025-01-07'), watch_duration_s: 300, distance_violations: 0, eating_violations: 1, total_pause_duration_s: 20 },
    ]), makeRedis());
    const report = await gen.generateWeekly('prof-001', '2025-W02');
    expect(report.daily_breakdown).toHaveLength(2);
    expect(report.daily_breakdown[0]).toMatchObject({ violations: 1, watch_s: 600 });
    expect(report.daily_breakdown[1]).toMatchObject({ violations: 1, watch_s: 300 });
  });
});
