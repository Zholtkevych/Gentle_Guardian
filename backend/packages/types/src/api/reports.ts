export interface DailyStat {
  date: string;
  violations: number;
  watch_s: number;
}

export interface WeeklyReport {
  profile_name: string;
  week: string; // ISO 8601 week e.g. 2026-W14
  total_watch_time_s: number;
  total_distance_violations: number;
  total_eating_violations: number;
  compliance_score: number; // 0–100
  daily_breakdown: DailyStat[];
  trend: 'improving' | 'stable' | 'worsening';
}

export interface MonthlyReport {
  profile_name: string;
  month: string; // e.g. 2026-04
  total_watch_time_s: number;
  total_distance_violations: number;
  total_eating_violations: number;
  compliance_score: number;
  weekly_breakdown: Array<{
    week: string;
    violations: number;
    watch_s: number;
    compliance_score: number;
  }>;
  trend: 'improving' | 'stable' | 'worsening';
}

export interface AllTimeSummary {
  profile_name: string;
  total_sessions: number;
  total_watch_time_s: number;
  total_distance_violations: number;
  total_eating_violations: number;
  avg_compliance_score: number;
  first_session_date: string;
  last_session_date: string;
}
