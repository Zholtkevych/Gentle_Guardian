import { z } from 'zod';

// Standard API response envelope used by every service
export const ApiMetaSchema = z.object({
  cached: z.boolean().optional(),
  generated_at: z.string().datetime().optional(),
  next_cursor: z.string().optional(),
});

export type ApiMeta = z.infer<typeof ApiMetaSchema>;

export interface ApiResponse<T> {
  data: T;
  error: null;
  meta?: ApiMeta;
}

export interface ApiError {
  data: null;
  error: {
    code: string;
    message: string;
    // RFC 7807 — additional details for validation errors
    errors?: Array<{ field: string; message: string }>;
    correlation_id?: string;
  };
}

// Error codes aligned with SAD section 6.8
export const ERROR_CODES = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  INVALID_TOKEN: 'INVALID_TOKEN',
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',
  TIER_REQUIRED: 'TIER_REQUIRED',
  PROFILE_LIMIT: 'PROFILE_LIMIT',
  NOT_FOUND: 'NOT_FOUND',
  ALREADY_EXISTS: 'ALREADY_EXISTS',
  RECEIPT_INVALID: 'RECEIPT_INVALID',
  RATE_LIMITED: 'RATE_LIMITED',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

export function ok<T>(data: T, meta?: ApiMeta): ApiResponse<T> {
  return { data, error: null, ...(meta !== undefined ? { meta } : {}) };
}
