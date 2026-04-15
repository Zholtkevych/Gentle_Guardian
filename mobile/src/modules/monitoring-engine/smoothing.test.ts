import { describe, it, expect, beforeEach } from '@jest/globals';
import { EMA } from './smoothing.js';

describe('EMA', () => {
  it('returns the first sample as-is (no prior history)', () => {
    const ema = new EMA(0.3);
    expect(ema.update(100)).toBe(100);
  });

  it('current is null before any update', () => {
    const ema = new EMA(0.3);
    expect(ema.current).toBeNull();
  });

  it('converges toward new value over time', () => {
    const ema = new EMA(0.5);
    ema.update(0);
    for (let i = 0; i < 20; i++) ema.update(100);
    // After 20 updates with α=0.5 the value should be very close to 100
    expect(ema.current).toBeGreaterThan(99);
  });

  it('smooths out a spike (does not jump immediately to spike value)', () => {
    const ema = new EMA(0.2);
    // Establish baseline of 100
    for (let i = 0; i < 10; i++) ema.update(100);
    // Single spike to 300
    const afterSpike = ema.update(300);
    // With α=0.2: 0.2*300 + 0.8*100 = 140
    expect(afterSpike).toBeCloseTo(140, 0);
  });

  it('reset() returns null and discards history', () => {
    const ema = new EMA(0.3);
    ema.update(50);
    ema.update(60);
    ema.reset();
    expect(ema.current).toBeNull();
    // Next update starts fresh
    expect(ema.update(75)).toBe(75);
  });

  it('alpha=1 gives raw value (no smoothing)', () => {
    const ema = new EMA(1);
    ema.update(50);
    expect(ema.update(99)).toBe(99);
  });
});
