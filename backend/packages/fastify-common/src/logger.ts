import type { FastifyInstance } from 'fastify';

export function getLoggerConfig(serviceName: string, nodeEnv: string) {
  const isDev = nodeEnv !== 'production';
  return {
    logger: {
      level: isDev ? 'debug' : 'info',
      transport: isDev
        ? { target: 'pino-pretty', options: { colorize: true, translateTime: 'HH:MM:ss' } }
        : undefined,
      redact: {
        paths: ['req.headers.authorization', 'body.password', 'body.refresh_token'],
        censor: '[REDACTED]',
      },
      base: { service: serviceName },
    },
  };
}

export function logStartup(app: FastifyInstance, port: number, serviceName: string): void {
  app.log.info({ port, service: serviceName }, `${serviceName} listening on :${port}`);
}
