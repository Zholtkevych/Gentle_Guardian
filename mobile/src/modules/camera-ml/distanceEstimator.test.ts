import { describe, it, expect } from '@jest/globals';
import { estimateDistance, ipdFromPupils } from './distanceEstimator.js';
import type { CalibrationData } from './types.js';

const CAL: CalibrationData = { referenceIpdPx: 80, calibrationCm: 100 };

describe('estimateDistance', () => {
  it('returns calibration distance when IPD equals reference', () => {
    expect(estimateDistance(80, CAL)).toBe(100);
  });

  it('returns half the distance when IPD doubles (closer)', () => {
    // Doubled IPD → child is twice as close
    expect(estimateDistance(160, CAL)).toBe(50);
  });

  it('returns double the distance when IPD halves (farther)', () => {
    expect(estimateDistance(40, CAL)).toBe(200);
  });

  it('rounds to nearest integer', () => {
    // 100 * 80 / 90 = 88.88… → 89
    expect(estimateDistance(90, CAL)).toBe(89);
  });

  it('returns null for zero currentIpdPx', () => {
    expect(estimateDistance(0, CAL)).toBeNull();
  });

  it('returns null for zero referenceIpdPx', () => {
    expect(estimateDistance(80, { referenceIpdPx: 0, calibrationCm: 100 })).toBeNull();
  });

  it('returns null for negative IPD', () => {
    expect(estimateDistance(-5, CAL)).toBeNull();
  });
});

describe('ipdFromPupils', () => {
  it('computes pixel distance from normalised coordinates', () => {
    // lx=0.4, rx=0.6, width=800 → |0.6-0.4|*800 = 160
    expect(ipdFromPupils(0.4, 0.6, 800)).toBeCloseTo(160);
  });

  it('is always positive regardless of pupil order', () => {
    expect(ipdFromPupils(0.6, 0.4, 800)).toBeCloseTo(160);
  });

  it('returns 0 when pupils overlap', () => {
    expect(ipdFromPupils(0.5, 0.5, 800)).toBe(0);
  });
});
