/**
 * MonitoringEngine
 *
 * Sits between the frame processor and the Zustand store.
 * Responsibilities:
 *   - Apply per-profile distance threshold from child profile settings.
 *   - Smooth per-frame distance readings (EMA) to avoid flicker.
 *   - Debounce eating detection (delegated to EatingDetector).
 *   - Drive state transitions: idle → active → paused → active.
 *   - Emit events for the playback controller via an EventEmitter.
 *
 * Usage:
 *   const engine = new MonitoringEngine(profile, calibration);
 *   engine.on('pause',  ({ reason }) => plabackController.pause());
 *   engine.on('resume', ()           => playbackController.resume());
 *   // each camera frame:
 *   engine.processFrame(frameResult);
 */

import EventEmitter from 'eventemitter3';
import { EMA } from './smoothing';
import { EatingDetector } from '@/modules/camera-ml/eatingDetector';
import type { FrameResult } from '@/modules/camera-ml/types';
import type { CalibrationData } from '@/modules/camera-ml/types';
import { useMonitoringStore } from '@/store/monitoringStore';

export interface MonitoringProfile {
  id: string;
  distanceThresholdCm: number; // from child profile settings
  eatingDetectionEnabled: boolean;
  sensitivity: 'low' | 'medium' | 'high';
}

// Frames the child must be too close before we pause (avoids momentary lean-in)
const DISTANCE_DEBOUNCE: Record<'low' | 'medium' | 'high', number> = {
  low: 15,    // 1.5 s at 10 fps
  medium: 8,  // 0.8 s
  high: 4,    // 0.4 s
};

// Frames the child must be back at safe distance before we resume
const RESUME_DEBOUNCE = 10; // 1 s

type EngineEvent = {
  pause:  [{ reason: 'distance' | 'eating' }];
  resume: [];
};

export class MonitoringEngine extends EventEmitter<EngineEvent> {
  private distanceSmoother: EMA;
  private eatingDetector: EatingDetector;
  private closeFrames = 0;
  private safeFrames  = 0;
  private isPaused    = false;
  private pauseReason: 'distance' | 'eating' | null = null;

  constructor(
    private profile: MonitoringProfile,
    private calibration: CalibrationData | null,
  ) {
    super();
    const smoothingAlpha = profile.sensitivity === 'high' ? 0.5 : profile.sensitivity === 'medium' ? 0.3 : 0.2;
    this.distanceSmoother = new EMA(smoothingAlpha);
    this.eatingDetector = new EatingDetector();
  }

  processFrame(frame: FrameResult): void {
    const store = useMonitoringStore.getState();

    if (!frame.faceDetected) {
      // If face disappears, treat like "safe" — child may have moved away
      this.safeFrames++;
      this.closeFrames = 0;
      if (this.isPaused && this.pauseReason === 'distance' && this.safeFrames >= RESUME_DEBOUNCE) {
        this.doResume(store);
      }
      return;
    }

    // ── Distance check ────────────────────────────────────────────────────
    const rawDist = frame.distanceCm;
    if (rawDist !== null) {
      const smoothed = this.distanceSmoother.update(rawDist);
      store.updateDistance(Math.round(smoothed));

      const tooClose = smoothed < this.profile.distanceThresholdCm;
      const debounce = DISTANCE_DEBOUNCE[this.profile.sensitivity];

      if (tooClose) {
        this.closeFrames++;
        this.safeFrames = 0;
        if (!this.isPaused && this.closeFrames >= debounce) {
          this.doPause('distance', store);
        }
      } else {
        this.safeFrames++;
        this.closeFrames = 0;
        if (this.isPaused && this.pauseReason === 'distance' && this.safeFrames >= RESUME_DEBOUNCE) {
          this.doResume(store);
        }
      }
    }

    // ── Eating check ──────────────────────────────────────────────────────
    if (this.profile.eatingDetectionEnabled) {
      const eating = this.eatingDetector.update({
        mouthOpenRatio: frame.mouthOpenRatio,
        handNearMouth: frame.handNearMouth,
      });
      store.updateEatingDetected(eating);

      if (eating && !this.isPaused) {
        this.doPause('eating', store);
      } else if (!eating && this.isPaused && this.pauseReason === 'eating') {
        this.doResume(store);
      }
    }
  }

  private doPause(reason: 'distance' | 'eating', store: ReturnType<typeof useMonitoringStore.getState>): void {
    this.isPaused = true;
    this.pauseReason = reason;
    this.closeFrames = 0;
    this.safeFrames = 0;
    store.setPaused(reason);
    this.emit('pause', { reason });
  }

  private doResume(store: ReturnType<typeof useMonitoringStore.getState>): void {
    this.isPaused = false;
    this.pauseReason = null;
    this.closeFrames = 0;
    this.safeFrames = 0;
    store.setResumed();
    this.emit('resume');
  }

  reset(): void {
    this.distanceSmoother.reset();
    this.eatingDetector.reset();
    this.closeFrames = 0;
    this.safeFrames = 0;
    this.isPaused = false;
    this.pauseReason = null;
  }

  updateProfile(profile: MonitoringProfile): void {
    this.profile = profile;
  }

  updateCalibration(calibration: CalibrationData | null): void {
    this.calibration = calibration;
  }
}
