import type { ErrorCode } from '@gentle-guardian/types';

export interface HttpError extends Error {
  statusCode: number;
  code: string;
}

export function createHttpError(
  statusCode: number,
  message: string,
  code: ErrorCode | string,
): HttpError {
  const err = new Error(message) as HttpError;
  err.statusCode = statusCode;
  err.code = code;
  return err;
}
