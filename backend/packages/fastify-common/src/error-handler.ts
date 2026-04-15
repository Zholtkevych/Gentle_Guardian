import type { FastifyError, FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { ERROR_CODES } from '@gentle-guardian/types';

export function registerErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler(
    (error: FastifyError | ZodError | Error, request: FastifyRequest, reply: FastifyReply) => {
      const correlationId = request.headers['x-correlation-id'] as string | undefined;

      // Zod validation errors
      if (error instanceof ZodError) {
        return reply.status(400).send({
          data: null,
          error: {
            code: ERROR_CODES.VALIDATION_ERROR,
            message: 'Request validation failed',
            errors: error.errors.map((e) => ({
              field: e.path.join('.'),
              message: e.message,
            })),
            correlation_id: correlationId,
          },
        });
      }

      // Fastify validation errors (schema-based)
      if ('validation' in error && error.validation) {
        return reply.status(400).send({
          data: null,
          error: {
            code: ERROR_CODES.VALIDATION_ERROR,
            message: error.message,
            correlation_id: correlationId,
          },
        });
      }

      // Known HTTP errors with statusCode
      const statusCode = ('statusCode' in error && error.statusCode) ? error.statusCode : 500;

      if (statusCode < 500) {
        return reply.status(statusCode).send({
          data: null,
          error: {
            code: ('code' in error && typeof error.code === 'string')
              ? error.code
              : ERROR_CODES.INTERNAL_ERROR,
            message: error.message,
            correlation_id: correlationId,
          },
        });
      }

      // 5xx — log and return generic message
      app.log.error({ err: error, correlationId }, 'Unhandled server error');
      return reply.status(500).send({
        data: null,
        error: {
          code: ERROR_CODES.INTERNAL_ERROR,
          message: 'An unexpected error occurred',
          correlation_id: correlationId,
        },
      });
    },
  );
}
