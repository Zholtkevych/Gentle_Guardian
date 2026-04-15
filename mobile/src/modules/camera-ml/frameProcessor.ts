/**
 * Vision Camera frame processor hook.
 *
 * Runs at ~10 fps on the camera thread.  Calls the native TFLite /
 * MediaPipe plugin (registered globally as `__detectFaceMeshSync` by
 * the native module in ios/ or android/).  Converts raw landmark arrays
 * into a `FrameResult` and fires the JS-thread callback.
 *
 * Native plugin contract (see ios/CameraMLPlugin.swift and android equivalent):
 *   global.__detectFaceMeshSync(frame) → {
 *     landmarks: Float32Array (468 * 3 values, xyzxyz…),
 *     irisLeft:  [cx, cy],   // normalised iris centre, left eye
 *     irisRight: [cx, cy],
 *     handBox:   { x, y, w, h } | null,  // bounding box of nearest hand
 *   } | null
 */

import { useFrameProcessor } from 'react-native-vision-camera';
import { runOnJS } from 'react-native-reanimated';
import { ipdFromPupils } from './distanceEstimator';
import type { FrameResult, NormLandmark, CalibrationData } from './types';
import { LANDMARK } from './types';

// ─── Helper: extract a single landmark from the flat Float32Array ─────────────
function lm(data: Float32Array, index: number): NormLandmark {
  const base = index * 3;
  return { x: data[base]!, y: data[base + 1]!, z: data[base + 2]! };
}

// ─── Mouth openness (MAR) from raw landmark array ────────────────────────────
function mouthOpenRatio(data: Float32Array): number {
  const upper = lm(data, LANDMARK.UPPER_LIP_TOP);
  const lower = lm(data, LANDMARK.LOWER_LIP_BOTTOM);
  const left  = lm(data, LANDMARK.MOUTH_LEFT);
  const right = lm(data, LANDMARK.MOUTH_RIGHT);
  const v = Math.abs(lower.y - upper.y);
  const h = Math.abs(right.x - left.x);
  return h > 0 ? v / h : 0;
}

// ─── Hook ─────────────────────────────────────────────────────────────────────
interface UseGGFrameProcessorOptions {
  calibration: CalibrationData | null;
  enabled: boolean;
  onResult: (result: FrameResult) => void;
}

export function useGGFrameProcessor({ calibration, enabled, onResult }: UseGGFrameProcessorOptions) {
  // `runOnJS` wraps onResult so we can call it from the worklet thread.
  const processor = useFrameProcessor(
    (frame) => {
      'worklet';
      if (!enabled) return;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const raw = (global as any).__detectFaceMeshSync?.(frame) as {
        landmarks: Float32Array;
        irisLeft: [number, number];
        irisRight: [number, number];
        handBox: { x: number; y: number; w: number; h: number } | null;
      } | null;

      if (!raw || !raw.landmarks || raw.landmarks.length < 468 * 3) {
        runOnJS(onResult)({
          ipdPx: 0,
          distanceCm: null,
          mouthOpenRatio: 0,
          handNearMouth: false,
          faceDetected: false,
          leftPupil: null,
          rightPupil: null,
        });
        return;
      }

      const { landmarks, irisLeft, irisRight, handBox } = raw;
      const frameWidth = frame.width;

      // IPD from iris centres
      const ipdPx = ipdFromPupils(irisLeft[0], irisRight[0], frameWidth);

      // Distance estimate
      let distanceCm: number | null = null;
      if (calibration && ipdPx > 0) {
        distanceCm =
          Math.round((calibration.calibrationCm * calibration.referenceIpdPx) / ipdPx);
      }

      // Mouth openness
      const mar = mouthOpenRatio(landmarks);

      // Hand near mouth — check if handBox centre is within mouth landmark region
      let handNearMouth = false;
      if (handBox) {
        const mouthL = lm(landmarks, LANDMARK.MOUTH_LEFT);
        const mouthR = lm(landmarks, LANDMARK.MOUTH_RIGHT);
        const mouthTop = lm(landmarks, LANDMARK.UPPER_LIP_TOP);
        const mouthBot = lm(landmarks, LANDMARK.LOWER_LIP_BOTTOM);
        const handCx = handBox.x + handBox.w / 2;
        const handCy = handBox.y + handBox.h / 2;
        // Expand mouth bounding box by 15% to catch wrist/knuckle proximity
        const pad = 0.15;
        const mx0 = mouthL.x - pad, mx1 = mouthR.x + pad;
        const my0 = mouthTop.y - pad, my1 = mouthBot.y + pad;
        handNearMouth = handCx >= mx0 && handCx <= mx1 && handCy >= my0 && handCy <= my1;
      }

      const leftPupil: NormLandmark  = { x: irisLeft[0],  y: irisLeft[1],  z: 0 };
      const rightPupil: NormLandmark = { x: irisRight[0], y: irisRight[1], z: 0 };

      runOnJS(onResult)({
        ipdPx,
        distanceCm,
        mouthOpenRatio: mar,
        handNearMouth,
        faceDetected: true,
        leftPupil,
        rightPupil,
      });
    },
    // deps — note: calibration is read inside the worklet via closure.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [enabled, calibration, onResult],
  );

  return processor;
}
