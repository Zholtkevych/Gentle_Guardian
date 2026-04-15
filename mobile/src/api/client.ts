import { Storage, STORAGE_KEYS } from '@/lib/storage';
import Constants from 'expo-constants';

const BASE_URL =
  (Constants.expoConfig?.extra?.['apiBaseUrl'] as string | undefined) ??
  'http://localhost:3000';

interface ApiResponse<T> {
  data: T;
  error: null;
  meta?: Record<string, unknown>;
}

interface ApiError {
  data: null;
  error: {
    code: string;
    message: string;
    errors?: Array<{ field: string; message: string }>;
  };
}

export class ApiClientError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
    public readonly fieldErrors?: Array<{ field: string; message: string }>,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  authenticated = true,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) ?? {}),
  };

  if (authenticated) {
    const token = Storage.getString(STORAGE_KEYS.ACCESS_TOKEN);
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const json = (await response.json()) as ApiResponse<T> | ApiError;

  if (json.error !== null) {
    const err = json as ApiError;
    throw new ApiClientError(
      err.error.code,
      err.error.message,
      response.status,
      err.error.errors,
    );
  }

  return (json as ApiResponse<T>).data;
}

// Auto-refresh: if a 401 TOKEN_EXPIRED is received, refresh and retry once
async function requestWithRefresh<T>(path: string, options: RequestInit = {}): Promise<T> {
  try {
    return await request<T>(path, options, true);
  } catch (err) {
    if (err instanceof ApiClientError && err.code === 'TOKEN_EXPIRED') {
      const refreshed = await refreshAccessToken();
      if (refreshed) {
        return await request<T>(path, options, true);
      }
    }
    throw err;
  }
}

async function refreshAccessToken(): Promise<boolean> {
  const refreshToken = Storage.getString(STORAGE_KEYS.REFRESH_TOKEN);
  const accessToken = Storage.getString(STORAGE_KEYS.ACCESS_TOKEN);
  if (!refreshToken || !accessToken) return false;

  try {
    const result = await request<{ access_token: string; refresh_token: string }>(
      '/auth/refresh',
      {
        method: 'POST',
        body: JSON.stringify({ refresh_token: refreshToken }),
        headers: { Authorization: `Bearer ${accessToken}` },
      },
      false,
    );
    Storage.setString(STORAGE_KEYS.ACCESS_TOKEN, result.access_token);
    Storage.setString(STORAGE_KEYS.REFRESH_TOKEN, result.refresh_token);
    return true;
  } catch {
    return false;
  }
}

export const apiClient = {
  get:    <T>(path: string) => requestWithRefresh<T>(path),
  post:   <T>(path: string, body: unknown) => requestWithRefresh<T>(path, { method: 'POST', body: JSON.stringify(body) }),
  put:    <T>(path: string, body: unknown) => requestWithRefresh<T>(path, { method: 'PUT', body: JSON.stringify(body) }),
  delete: <T>(path: string) => requestWithRefresh<T>(path, { method: 'DELETE' }),

  // Public endpoints (no auth)
  postPublic: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'POST', body: JSON.stringify(body) }, false),
} as const;
