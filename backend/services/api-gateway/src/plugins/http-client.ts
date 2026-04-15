import fp from 'fastify-plugin';
import type { FastifyInstance } from 'fastify';
import { fetch } from 'undici';
import CircuitBreaker from 'opossum';

export interface ServiceClient {
  get(path: string, headers?: Record<string, string>): Promise<Response>;
  post(path: string, body: unknown, headers?: Record<string, string>): Promise<Response>;
  put(path: string, body: unknown, headers?: Record<string, string>): Promise<Response>;
  delete(path: string, headers?: Record<string, string>): Promise<Response>;
}

function createServiceClient(baseUrl: string): ServiceClient {
  async function request(
    method: string,
    path: string,
    body?: unknown,
    headers: Record<string, string> = {},
  ): Promise<Response> {
    const url = `${baseUrl}${path}`;
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', ...headers },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(5000),
    });
    return res as unknown as Response;
  }

  // Wrap with circuit breaker — opens after 50% failure in a 10s window
  const breaker = new CircuitBreaker(request, {
    timeout: 5000,
    errorThresholdPercentage: 50,
    resetTimeout: 30000,
  });

  return {
    get: (path, headers) => breaker.fire('GET', path, undefined, headers) as Promise<Response>,
    post: (path, body, headers) => breaker.fire('POST', path, body, headers) as Promise<Response>,
    put: (path, body, headers) => breaker.fire('PUT', path, body, headers) as Promise<Response>,
    delete: (path, headers) => breaker.fire('DELETE', path, undefined, headers) as Promise<Response>,
  };
}

export interface ServiceClients {
  auth: ServiceClient;
  subscription: ServiceClient;
  analytics: ServiceClient;
  report: ServiceClient;
}

declare module 'fastify' {
  interface FastifyInstance {
    services: ServiceClients;
  }
}

export const httpClientPlugin = fp(
  async (
    app: FastifyInstance,
    opts: {
      authUrl: string;
      subscriptionUrl: string;
      analyticsUrl: string;
      reportUrl: string;
    },
  ) => {
    app.decorate('services', {
      auth: createServiceClient(opts.authUrl),
      subscription: createServiceClient(opts.subscriptionUrl),
      analytics: createServiceClient(opts.analyticsUrl),
      report: createServiceClient(opts.reportUrl),
    });
  },
);
