import { create } from 'zustand';

export type PauseReason = 'distance' | 'eating' | null;

export type MonitoringState =
  | 'idle'      // not monitoring
  | 'active'    // monitoring, child safe
  | 'paused';   // monitoring, video paused

interface MonitoringStoreState {
  state: MonitoringState;
  pauseReason: PauseReason;
  activeProfileId: string | null;

  // Live detection values (not stored)
  currentDistanceCm: number | null;
  isEatingDetected: boolean;

  // Session stats (accumulated since session start)
  sessionStartTime: number | null;
  distanceViolations: number;
  eatingViolations: number;
  totalPauseMs: number;
  currentPauseStart: number | null;

  // Actions
  startMonitoring: (profileId: string) => void;
  stopMonitoring: () => void;
  setPaused: (reason: 'distance' | 'eating') => void;
  setResumed: () => void;
  updateDistance: (cm: number) => void;
  updateEatingDetected: (detected: boolean) => void;
  resetSession: () => void;
  getSessionSummary: () => {
    watch_duration_s: number;
    distance_violations: number;
    eating_violations: number;
    total_pause_duration_s: number;
    session_date: string;
  };
}

export const useMonitoringStore = create<MonitoringStoreState>((set, get) => ({
  state: 'idle',
  pauseReason: null,
  activeProfileId: null,
  currentDistanceCm: null,
  isEatingDetected: false,
  sessionStartTime: null,
  distanceViolations: 0,
  eatingViolations: 0,
  totalPauseMs: 0,
  currentPauseStart: null,

  startMonitoring: (profileId) => {
    set({
      state: 'active',
      activeProfileId: profileId,
      sessionStartTime: Date.now(),
      distanceViolations: 0,
      eatingViolations: 0,
      totalPauseMs: 0,
      currentPauseStart: null,
    });
  },

  stopMonitoring: () => {
    const { currentPauseStart, totalPauseMs } = get();
    const additionalPause = currentPauseStart ? Date.now() - currentPauseStart : 0;
    set({
      state: 'idle',
      pauseReason: null,
      currentPauseStart: null,
      totalPauseMs: totalPauseMs + additionalPause,
    });
  },

  setPaused: (reason) => {
    const { state, distanceViolations, eatingViolations } = get();
    if (state === 'paused') return; // Already paused

    set({
      state: 'paused',
      pauseReason: reason,
      currentPauseStart: Date.now(),
      distanceViolations: reason === 'distance' ? distanceViolations + 1 : distanceViolations,
      eatingViolations: reason === 'eating' ? eatingViolations + 1 : eatingViolations,
    });
  },

  setResumed: () => {
    const { currentPauseStart, totalPauseMs } = get();
    const pauseDuration = currentPauseStart ? Date.now() - currentPauseStart : 0;
    set({
      state: 'active',
      pauseReason: null,
      currentPauseStart: null,
      totalPauseMs: totalPauseMs + pauseDuration,
    });
  },

  updateDistance: (cm) => set({ currentDistanceCm: cm }),
  updateEatingDetected: (detected) => set({ isEatingDetected: detected }),

  resetSession: () => {
    set({
      distanceViolations: 0,
      eatingViolations: 0,
      totalPauseMs: 0,
      sessionStartTime: Date.now(),
      currentPauseStart: null,
    });
  },

  getSessionSummary: () => {
    const { sessionStartTime, distanceViolations, eatingViolations, totalPauseMs, currentPauseStart } = get();
    const now = Date.now();
    const watchMs = sessionStartTime ? now - sessionStartTime : 0;
    const extraPause = currentPauseStart ? now - currentPauseStart : 0;
    const totalPause = totalPauseMs + extraPause;
    const date = new Date();
    const sessionDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

    return {
      watch_duration_s: Math.round(watchMs / 1000),
      distance_violations: distanceViolations,
      eating_violations: eatingViolations,
      total_pause_duration_s: Math.round(totalPause / 1000),
      session_date: sessionDate,
    };
  },
}));
