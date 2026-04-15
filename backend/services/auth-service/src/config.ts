import { z } from 'zod';

const ConfigSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).default(3001),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  JWT_PRIVATE_KEY_PATH: z.string().min(1),
  JWT_PUBLIC_KEY_PATH: z.string().min(1),
  // Access token: 15 minutes
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  // Refresh token: 30 days in seconds
  JWT_REFRESH_EXPIRES_IN_SECONDS: z.coerce.number().int().default(60 * 60 * 24 * 30),
  BCRYPT_ROUNDS: z.coerce.number().int().default(12),
});

export type Config = z.infer<typeof ConfigSchema>;

export function loadConfig(): Config {
  const result = ConfigSchema.safeParse(process.env);
  if (!result.success) {
    console.error('Invalid environment configuration:', result.error.format());
    process.exit(1);
  }
  return result.data;
}
