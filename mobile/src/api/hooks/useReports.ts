import { useQuery, useMutation } from '@tanstack/react-query';
import { apiClient } from '../client';

export interface DailyStat {
  date: string;
  violations: number;
  watch_s: number;
}

export interface WeeklyReport {
  profile_name: string;
  week: string;
  total_watch_time_s: number;
  total_distance_violations: number;
  total_eating_violations: number;
  compliance_score: number;
  daily_breakdown: DailyStat[];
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

export interface SubscriptionStatus {
  tier: 'free' | 'premium';
  status: string;
  product_id: string;
  store: 'apple' | 'google';
  expires_at: string;
}

export interface SessionUploadData {
  child_profile_id: string;
  session_date: string;
  watch_duration_s: number;
  distance_violations: number;
  eating_violations: number;
  total_pause_duration_s: number;
}

export function useWeeklyReport(profileId: string, week: string) {
  return useQuery({
    queryKey: ['reports', 'weekly', profileId, week],
    queryFn: () =>
      apiClient.get<WeeklyReport>(
        `/reports/weekly?profile_id=${profileId}&week=${encodeURIComponent(week)}`,
      ),
    enabled: !!profileId && !!week,
    staleTime: 1000 * 60 * 60, // 1 hour — report is cached 24h server-side
  });
}

export function useAllTimeSummary(profileId: string) {
  return useQuery({
    queryKey: ['reports', 'summary', profileId],
    queryFn: () =>
      apiClient.get<AllTimeSummary>(`/reports/summary?profile_id=${profileId}`),
    enabled: !!profileId,
    staleTime: 1000 * 60 * 30,
  });
}

export function useSubscription() {
  return useQuery({
    queryKey: ['subscription'],
    queryFn: () => apiClient.get<SubscriptionStatus | null>('/subscription'),
    staleTime: 1000 * 60 * 5,
  });
}

export function useUploadSession() {
  return useMutation({
    mutationFn: (data: SessionUploadData) =>
      apiClient.post<{ id: string }>('/analytics/session', data),
    // Sessions are best-effort — failure is silently swallowed
    onError: () => {},
  });
}
