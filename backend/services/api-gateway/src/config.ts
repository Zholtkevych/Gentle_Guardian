import { z } from 'zod';

const ConfigSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(3000),
  REDIS_URL: z.string().min(1),
  JWT_PUBLIC_KEY_PATH: z.string().min(1),
  AUTH_SERVICE_URL: z.string().url(),
  SUBSCRIPTION_SERVICE_URL: z.string().url(),
  ANALYTICS_SERVICE_URL: z.string().url(),
  REPORT_SERVICE_URL: z.string().url(),
  NOTIFICATION_SERVICE_URL: z.string().url().optional(),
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
