import { z } from 'zod';

export const RegisterRequestSchema = z.object({
  email: z.string().email().max(320).transform((v) => v.toLowerCase()),
  password: z.string().min(8).max(72),
  platform: z.enum(['ios', 'android']),
  timezone: z.string().min(1).max(50),
});

export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;

export const LoginRequestSchema = z.object({
  email: z.string().email().transform((v) => v.toLowerCase()),
  password: z.string().min(1),
});

export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const RefreshRequestSchema = z.object({
  refresh_token: z.string().min(1),
});

export type RefreshRequest = z.infer<typeof RefreshRequestSchema>;

export interface AuthTokensResponse {
  user_id: string;
  email: string;
  tier: 'free' | 'premium';
  access_token: string;
  refresh_token: string;
}

export interface RefreshTokensResponse {
  access_token: string;
  refresh_token: string;
}
