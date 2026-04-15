import { useMutation } from '@tanstack/react-query';
import { apiClient, ApiClientError } from '../client';
import { Storage, STORAGE_KEYS } from '@/lib/storage';
import { useAuthStore } from '@/store/authStore';

interface AuthTokens {
  user_id: string;
  email: string;
  tier: 'free' | 'premium';
  access_token: string;
  refresh_token: string;
}

function persistTokens(tokens: AuthTokens) {
  Storage.setString(STORAGE_KEYS.ACCESS_TOKEN, tokens.access_token);
  Storage.setString(STORAGE_KEYS.REFRESH_TOKEN, tokens.refresh_token);
  Storage.setString(STORAGE_KEYS.USER_ID, tokens.user_id);
  Storage.setString(STORAGE_KEYS.USER_EMAIL, tokens.email);
  Storage.setString(STORAGE_KEYS.USER_TIER, tokens.tier);
}

interface MutationCallbacks<T> {
  onSuccess?: (data: T) => void;
  onError?: (err: ApiClientError) => void;
}

export function useRegister(callbacks?: MutationCallbacks<AuthTokens>) {
  return useMutation({
    mutationFn: (data: {
      email: string;
      password: string;
      platform: 'ios' | 'android';
      timezone: string;
    }) => apiClient.postPublic<AuthTokens>('/auth/register', data),
    onSuccess: (data) => {
      persistTokens(data);
      callbacks?.onSuccess?.(data);
    },
    onError: (err: ApiClientError) => {
      callbacks?.onError?.(err);
    },
  });
}

export function useLogin(callbacks?: MutationCallbacks<AuthTokens>) {
  return useMutation({
    mutationFn: (data: { email: string; password: string }) =>
      apiClient.postPublic<AuthTokens>('/auth/login', data),
    onSuccess: (data) => {
      persistTokens(data);
      callbacks?.onSuccess?.(data);
    },
    onError: (err: ApiClientError) => {
      callbacks?.onError?.(err);
    },
  });
}

export function useLogout(callbacks?: MutationCallbacks<void>) {
  const logout = useAuthStore((s) => s.logout);
  return useMutation({
    mutationFn: () => {
      const refreshToken = Storage.getString(STORAGE_KEYS.REFRESH_TOKEN) ?? '';
      return apiClient.post<void>('/auth/logout', { refresh_token: refreshToken });
    },
    onSettled: () => {
      logout(); // clears MMKV + resets auth store → triggers redirect to (auth)/
      callbacks?.onSuccess?.();
    },
    onError: (err: ApiClientError) => {
      callbacks?.onError?.(err);
    },
  });
}

export function useDeleteAccount(callbacks?: MutationCallbacks<void>) {
  const logout = useAuthStore((s) => s.logout);
  return useMutation({
    mutationFn: () => apiClient.delete<void>('/auth/account'),
    onSuccess: () => {
      logout();
      callbacks?.onSuccess?.();
    },
    onError: (err: ApiClientError) => {
      callbacks?.onError?.(err);
    },
  });
}
