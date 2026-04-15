import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient, ApiClientError } from '../client';

export interface ChildProfile {
  id: string;
  name: string;
  age_group: 'toddler' | 'child' | 'preteen';
  distance_threshold_cm: number;
  eating_detection: boolean;
  sensitivity: 'low' | 'medium' | 'high';
  created_at: string;
}

export interface CreateProfileInput {
  name: string;
  age_group: 'toddler' | 'child' | 'preteen';
  distance_threshold_cm?: number;
  eating_detection?: boolean;
  sensitivity?: 'low' | 'medium' | 'high';
}

interface MutationCallbacks<T> {
  onSuccess?: (data: T) => void;
  onError?: (err: ApiClientError) => void;
}

const PROFILES_KEY = ['profiles'] as const;

export function useProfiles() {
  return useQuery({
    queryKey: PROFILES_KEY,
    queryFn: () => apiClient.get<ChildProfile[]>('/profiles'),
  });
}

export function useProfile(id: string) {
  return useQuery({
    queryKey: [...PROFILES_KEY, id],
    queryFn: () => apiClient.get<ChildProfile>(`/profiles/${id}`),
    enabled: !!id,
  });
}

export function useCreateProfile(callbacks?: MutationCallbacks<ChildProfile>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateProfileInput) =>
      apiClient.post<ChildProfile>('/profiles', data),
    onSuccess: (data) => {
      void qc.invalidateQueries({ queryKey: PROFILES_KEY });
      callbacks?.onSuccess?.(data);
    },
    onError: (err: ApiClientError) => {
      callbacks?.onError?.(err);
    },
  });
}

export function useUpdateProfile(callbacks?: MutationCallbacks<ChildProfile>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<CreateProfileInput> }) =>
      apiClient.put<ChildProfile>(`/profiles/${id}`, data),
    onSuccess: (data) => {
      void qc.invalidateQueries({ queryKey: PROFILES_KEY });
      callbacks?.onSuccess?.(data);
    },
    onError: (err: ApiClientError) => {
      callbacks?.onError?.(err);
    },
  });
}

export function useDeleteProfile(callbacks?: MutationCallbacks<void>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete<void>(`/profiles/${id}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: PROFILES_KEY });
      callbacks?.onSuccess?.();
    },
    onError: (err: ApiClientError) => {
      callbacks?.onError?.(err);
    },
  });
}
