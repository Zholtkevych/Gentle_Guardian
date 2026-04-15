/**
 * Simple exponential moving average (EMA) smoother.
 * Used to de-noise per-frame distance readings so small head movements
 * don't cause spurious pause/resume flicker.
 */
export class EMA {
  private value: number | null = null;

  /**
   * @param alpha - smoothing factor in (0, 1]. 1 = no smoothing (raw value).
   *                Typical: 0.2–0.4 for distance data at 10 fps.
   */
  constructor(private readonly alpha: number) {}

  update(sample: number): number {
    if (this.value === null) {
      this.value = sample;
    } else {
      this.value = this.alpha * sample + (1 - this.alpha) * this.value;
    }
    return this.value;
  }

  get current(): number | null {
    return this.value;
  }

  reset(): void {
    this.value = null;
  }
}
