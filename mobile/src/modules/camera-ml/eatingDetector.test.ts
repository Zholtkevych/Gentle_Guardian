import { describe, it, expect, beforeEach } from '@jest/globals';
import { EatingDetector, computeMAR } from './eatingDetector.js';
import type { NormLandmark } from './types.js';

const lm = (x: number, y: number): NormLandmark => ({ x, y, z: 0 });

// ── computeMAR ────────────────────────────────────────────────────────────────

describe('computeMAR', () => {
  it('returns 0 when mouth is closed (no vertical gap)', () => {
    const ratio = computeMAR(lm(0.5, 0.5), lm(0.5, 0.5), lm(0.4, 0.5), lm(0.6, 0.5));
    expect(ratio).toBe(0);
  });

  it('returns expected ratio for open mouth', () => {
    // vertical = |0.6 - 0.4| = 0.2, horizontal = |0.6 - 0.4| = 0.2 → MAR = 1.0
    const ratio = computeMAR(lm(0.5, 0.4), lm(0.5, 0.6), lm(0.4, 0.5), lm(0.6, 0.5));
    expect(ratio).toBeCloseTo(1.0);
  });

  it('returns 0 when horizontal width is 0 (degenerate frame)', () => {
    const ratio = computeMAR(lm(0.5, 0.4), lm(0.5, 0.6), lm(0.5, 0.5), lm(0.5, 0.5));
    expect(ratio).toBe(0);
  });
});

// ── EatingDetector state machine ─────────────────────────────────────────────

describe('EatingDetector', () => {
  let detector: EatingDetector;
  const DEBOUNCE = 8; // must match MIN_CONSECUTIVE_FRAMES in the source

  beforeEach(() => {
    detector = new EatingDetector();
  });

  it('is not detected initially', () => {
    expect(detector.detected).toBe(false);
  });

  it('does not trigger before debounce threshold', () => {
    for (let i = 0; i < DEBOUNCE - 1; i++) {
      detector.update({ mouthOpenRatio: 0.5, handNearMouth: true });
    }
    expect(detector.detected).toBe(false);
  });

  it('triggers exactly at debounce threshold', () => {
    for (let i = 0; i < DEBOUNCE; i++) {
      detector.update({ mouthOpenRatio: 0.5, handNearMouth: true });
    }
    expect(detector.detected).toBe(true);
  });

  it('does not trigger when hand is not near mouth', () => {
    for (let i = 0; i < DEBOUNCE * 2; i++) {
      detector.update({ mouthOpenRatio: 0.9, handNearMouth: false });
    }
    expect(detector.detected).toBe(false);
  });

  it('does not trigger when mouth is closed', () => {
    for (let i = 0; i < DEBOUNCE * 2; i++) {
      detector.update({ mouthOpenRatio: 0.1, handNearMouth: true });
    }
    expect(detector.detected).toBe(false);
  });

  it('clears detection after sustained absence', () => {
    // Trigger detection
    for (let i = 0; i < DEBOUNCE; i++) {
      detector.update({ mouthOpenRatio: 0.5, handNearMouth: true });
    }
    expect(detector.detected).toBe(true);

    // Sustained absence decays the counter
    for (let i = 0; i < DEBOUNCE + 1; i++) {
      detector.update({ mouthOpenRatio: 0.0, handNearMouth: false });
    }
    expect(detector.detected).toBe(false);
  });

  it('reset() clears all state immediately', () => {
    for (let i = 0; i < DEBOUNCE; i++) {
      detector.update({ mouthOpenRatio: 0.5, handNearMouth: true });
    }
    detector.reset();
    expect(detector.detected).toBe(false);
  });
});
