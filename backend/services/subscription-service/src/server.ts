import { loadConfig } from './config.js';
import { buildApp } from './app.js';
import { logStartup } from '@gentle-guardian/fastify-common';

const config = loadConfig();

buildApp(config).then(async (app) => {
  await app.listen({ port: config.PORT, host: '0.0.0.0' });
  logStartup(app, config.PORT, 'subscription-service');
}).catch((err) => {
  console.error('Failed to start subscription-service:', err);
  process.exit(1);
});
