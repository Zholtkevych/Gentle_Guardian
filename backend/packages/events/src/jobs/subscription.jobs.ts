import type { SubscriptionStatus, UserTier } from '@gentle-guardian/types';

export interface SubscriptionChangedJob {
  user_id: string;
  product_id: string;
  store: 'apple' | 'google';
  status: SubscriptionStatus;
  tier_before: UserTier;
  tier_after: UserTier;
  expires_at: string;
}
