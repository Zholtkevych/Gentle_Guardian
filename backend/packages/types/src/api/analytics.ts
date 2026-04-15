import { z } from 'zod';

export const SessionSummaryRequestSchema = z.object({
  child_profile_id: z.string().uuid(),
  session_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  watch_duration_s: z.number().int().min(0),
  distance_violations: z.number().int().min(0),
  eating_violations: z.number().int().min(0),
  total_pause_duration_s: z.number().int().min(0),
});

export type SessionSummaryRequest = z.infer<typeof SessionSummaryRequestSchema>;

export interface SessionSummary {
  id: string;
  child_profile_id: string;
  session_date: string;
  watch_duration_s: number;
  distance_violations: number;
  eating_violations: number;
  total_pause_duration_s: number;
}

export interface UserProfile {
  user_id: string;
  email: string;
  tier: 'free' | 'premium';
  subscription: {
    status: string;
    expires_at: string;
    store: string;
  } | null;
  child_profiles_count: number;
  created_at: string;
}

export const UpdateUserProfileSchema = z.object({
  timezone: z.string().min(1).max(50).optional(),
  notification_preferences: z
    .object({
      weekly_report: z.boolean().optional(),
      subscription_alerts: z.boolean().optional(),
    })
    .optional(),
});

export type UpdateUserProfileRequest = z.infer<typeof UpdateUserProfileSchema>;
