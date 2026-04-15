// Single source of truth for all BullMQ queue names.
// Import from here — never hardcode queue names in services.
export const QUEUE_NAMES = {
  NOTIFICATION: 'notification-queue',
  REPORT_GENERATE: 'report-generate-queue',
  WEEKLY_REPORT_TRIGGER: 'weekly-report-trigger-queue',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];
