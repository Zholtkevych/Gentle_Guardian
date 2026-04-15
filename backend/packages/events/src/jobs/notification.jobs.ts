export type NotificationType =
  | 'weekly_report'
  | 'subscription_renewed'
  | 'subscription_cancelled'
  | 'subscription_billing_issue'
  | 'subscription_expired';

export interface SendPushJob {
  user_id: string;
  notification_type: NotificationType;
  title: string;
  body: string;
  data?: Record<string, string>;
}

export interface WeeklyReportTriggerJob {
  profile_id: string;
  user_id: string;
  week: string; // ISO 8601 week e.g. '2026-W14'
}
