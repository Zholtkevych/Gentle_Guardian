import { z } from 'zod';

export type SubscriptionStatus = 'active' | 'expired' | 'cancelled' | 'grace_period';
export type SubscriptionStore = 'apple' | 'google';
export type UserTier = 'free' | 'premium';

export const ValidateAppleReceiptSchema = z.object({
  transaction_id: z.string().min(1),
  product_id: z.string().min(1),
  jws_representation: z.string().min(1),
});

export type ValidateAppleReceiptRequest = z.infer<typeof ValidateAppleReceiptSchema>;

export const ValidateGoogleReceiptSchema = z.object({
  product_id: z.string().min(1),
  purchase_token: z.string().min(1),
});

export type ValidateGoogleReceiptRequest = z.infer<typeof ValidateGoogleReceiptSchema>;

export const RegisterPushTokenSchema = z.object({
  token: z.string().min(1).max(500),
  platform: z.enum(['ios', 'android']),
});

export type RegisterPushTokenRequest = z.infer<typeof RegisterPushTokenSchema>;

export interface SubscriptionResponse {
  tier: UserTier;
  status: SubscriptionStatus;
  product_id: string;
  store: SubscriptionStore;
  expires_at: string;
}
