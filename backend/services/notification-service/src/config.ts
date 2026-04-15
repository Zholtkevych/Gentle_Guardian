import { z } from 'zod';

const ConfigSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(3005),
  REDIS_URL: z.string().min(1),
  EXPO_ACCESS_TOKEN: z.string().min(1),
  PUSH_DEDUP_TTL_SECONDS: z.coerce.number().int().default(60 * 60 * 24 * 7), // 7 days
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
