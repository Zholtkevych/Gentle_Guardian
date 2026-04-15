import { MMKV } from 'react-native-mmkv';

export const storage = new MMKV({ id: 'gentle-guardian' });

// Type-safe wrappers
export const Storage = {
  getString: (key: string): string | undefined => storage.getString(key),
  setString: (key: string, value: string): void => storage.set(key, value),
  getBoolean: (key: string): boolean | undefined => storage.getBoolean(key),
  setBoolean: (key: string, value: boolean): void => storage.set(key, value),
  getNumber: (key: string): number | undefined => storage.getNumber(key),
  setNumber: (key: string, value: number): void => storage.set(key, value),
  delete: (key: string): void => storage.delete(key),
  clearAll: (): void => storage.clearAll(),
} as const;

// Key constants — never hardcode elsewhere
export const STORAGE_KEYS = {
  ACCESS_TOKEN:    'auth.access_token',
  REFRESH_TOKEN:   'auth.refresh_token',
  USER_ID:         'auth.user_id',
  USER_TIER:       'auth.user_tier',
  USER_EMAIL:      'auth.user_email',
  ONBOARDING_DONE: 'onboarding.completed',
  CALIBRATION_CM:  'calibration.reference_cm',
  CALIBRATION_IPD: 'calibration.reference_ipd',
  ACTIVE_PROFILE:  'monitoring.active_profile_id',
} as const;
