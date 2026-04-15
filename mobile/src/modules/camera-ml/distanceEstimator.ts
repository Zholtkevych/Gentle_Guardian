/**
 * Distance estimation from inter-pupillary distance (IPD).
 *
 * Physics:  IPD_ref (px) was captured at dist_ref (cm).
 * Because the camera projection is pinhole:
 *
 *   IPD_px / IPD_ref = dist_ref / dist_current
 *   ⟹  dist_current = dist_ref × IPD_ref / IPD_px
 *
 * This is a simplified model — it ignores lens distortion and assumes the
 * average adult IPD (≈6.3 cm), but it's accurate enough for a ±5 cm
 * proximity alert.
 */

import type { CalibrationData } from './types';

/**
 * Estimate the child's distance from the camera in centimetres.
 *
 * @param currentIpdPx  - IPD measured in the current frame (pixels).
 * @param calibration   - Reference IPD + distance captured at onboarding.
 * @returns distance in cm, or null if inputs are invalid.
 */
export function estimateDistance(
  currentIpdPx: number,
  calibration: CalibrationData,
): number | null {
  if (currentIpdPx <= 0 || calibration.referenceIpdPx <= 0) return null;
  const distCm = (calibration.calibrationCm * calibration.referenceIpdPx) / currentIpdPx;
  return Math.round(distCm);
}

/**
 * Compute IPD in pixels from two normalised pupil coordinates.
 *
 * @param lx - left pupil normalised x  (0–1)
 * @param rx - right pupil normalised x (0–1)
 * @param frameWidth - frame width in pixels
 */
export function ipdFromPupils(lx: number, rx: number, frameWidth: number): number {
  return Math.abs(rx - lx) * frameWidth;
}
