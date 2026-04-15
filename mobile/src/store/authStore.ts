import { create } from 'zustand';
import { Storage, STORAGE_KEYS } from '@/lib/storage';

interface AuthState {
  isAuthenticated: boolean;
  userId: string | null;
  email: string | null;
  tier: 'free' | 'premium';
  isOnboardingDone: boolean;

  // Actions
  hydrate: () => void;
  login: (data: { userId: string; email: string; tier: 'free' | 'premium' }) => void;
  logout: () => void;
  setTier: (tier: 'free' | 'premium') => void;
  completeOnboarding: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  isAuthenticated: false,
  userId: null,
  email: null,
  tier: 'free',
  isOnboardingDone: false,

  hydrate: () => {
    const userId = Storage.getString(STORAGE_KEYS.USER_ID) ?? null;
    const email = Storage.getString(STORAGE_KEYS.USER_EMAIL) ?? null;
    const tier = (Storage.getString(STORAGE_KEYS.USER_TIER) ?? 'free') as 'free' | 'premium';
    const isOnboardingDone = Storage.getBoolean(STORAGE_KEYS.ONBOARDING_DONE) ?? false;

    set({
      isAuthenticated: !!userId,
      userId,
      email,
      tier,
      isOnboardingDone,
    });
  },

  login: ({ userId, email, tier }) => {
    set({ isAuthenticated: true, userId, email, tier });
  },

  logout: () => {
    Storage.clearAll();
    set({ isAuthenticated: false, userId: null, email: null, tier: 'free' });
  },

  setTier: (tier) => {
    Storage.setString(STORAGE_KEYS.USER_TIER, tier);
    set({ tier });
  },

  completeOnboarding: () => {
    Storage.setBoolean(STORAGE_KEYS.ONBOARDING_DONE, true);
    set({ isOnboardingDone: true });
  },
}));
