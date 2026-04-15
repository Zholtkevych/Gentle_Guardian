import { z } from 'zod';

const ConfigSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(3003),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  FREE_TIER_MAX_PROFILES: z.coerce.number().int().default(1),
  PREMIUM_TIER_MAX_PROFILES: z.coerce.number().int().default(5),
});

export type Config = z.infer<typeof ConfigSchema>;

export function loadConfig(): Config {
  const result = ConfigSchema.safeParse(process.env);
  if (!result.success) {
    console.error('Invalid configuration:', result.error.format());
    process.exit(1);
  }
  return result.data;
}
