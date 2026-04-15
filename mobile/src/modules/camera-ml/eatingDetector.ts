/**
 * Eating / food-near-mouth detection.
 *
 * Strategy:
 *   1. Mouth openness ratio (MAR — Mouth Aspect Ratio) using MediaPipe
 *      jaw landmarks.  Eating typically causes a larger, slower oscillation
 *      than speech.
 *   2. Hand-near-mouth proximity — if the hand bounding box (from MediaPipe
 *      Hands or a hand-pose model) overlaps with the mouth region, we assume
 *      food delivery.
 *   3. Debounce — require the condition to hold for MIN_CONSECUTIVE_FRAMES
 *      before signalling "eating detected" to avoid false positives from a
 *      yawn or one-off gesture.
 *
 * The frame processor calls `updateEatingState` each frame and reads
 * `isEatingDetected` to decide whether to pause playback.
 */

import type { NormLandmark } from './types';

const MIN_CONSECUTIVE_FRAMES = 8; // ~0.8 s at 10 fps
const MOUTH_OPEN_THRESHOLD = 0.3; // MAR above this → mouth open

interface EatingDetectorState {
  consecutiveCount: number;
  isEatingDetected: boolean;
}

/**
 * Compute the Mouth Aspect Ratio from MediaPipe landmarks.
 * MAR = vertical opening / horizontal width.
 */
export function computeMAR(
  upperLip: NormLandmark,
  lowerLip: NormLandmark,
  mouthLeft: NormLandmark,
  mouthRight: NormLandmark,
): number {
  const vertical = Math.abs(lowerLip.y - upperLip.y);
  const horizontal = Math.abs(mouthRight.x - mouthLeft.x);
  return horizontal > 0 ? vertical / horizontal : 0;
}

/**
 * Stateful eating detector.  Create one instance per monitoring session.
 */
export class EatingDetector {
  private state: EatingDetectorState = { consecutiveCount: 0, isEatingDetected: false };

  /**
   * Call once per frame with the current frame's signals.
   * @returns true if eating is (currently) detected.
   */
  update(params: {
    mouthOpenRatio: number;
    handNearMouth: boolean;
  }): boolean {
    const triggered = params.mouthOpenRatio > MOUTH_OPEN_THRESHOLD && params.handNearMouth;

    if (triggered) {
      this.state.consecutiveCount = Math.min(this.state.consecutiveCount + 1, MIN_CONSECUTIVE_FRAMES);
    } else {
      // Decay — require sustained absence before clearing
      this.state.consecutiveCount = Math.max(this.state.consecutiveCount - 1, 0);
    }

    this.state.isEatingDetected = this.state.consecutiveCount >= MIN_CONSECUTIVE_FRAMES;
    return this.state.isEatingDetected;
  }

  get detected(): boolean {
    return this.state.isEatingDetected;
  }

  reset(): void {
    this.state = { consecutiveCount: 0, isEatingDetected: false };
  }
}
