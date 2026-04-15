import { z } from 'zod';

const ConfigSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(3004),
  DATABASE_URL: z.string().min(1), // Points to analytics DB read replica
  REDIS_URL: z.string().min(1),
  REPORT_CACHE_TTL_HOURS: z.coerce.number().int().default(24),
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
