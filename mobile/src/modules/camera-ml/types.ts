/** Landmark index helpers for MediaPipe Face Mesh (468 landmarks). */
export const LANDMARK = {
  // Left eye
  LEFT_EYE_OUTER: 33,
  LEFT_EYE_INNER: 133,
  LEFT_PUPIL: 468,      // iris centre (MediaPipe adds 5 extra iris landmarks: 468–472)

  // Right eye
  RIGHT_EYE_OUTER: 263,
  RIGHT_EYE_INNER: 362,
  RIGHT_PUPIL: 473,     // iris centre

  // Jaw / mouth (used for eating detection)
  UPPER_LIP_TOP: 13,
  LOWER_LIP_BOTTOM: 14,
  JAW_LEFT: 234,
  JAW_RIGHT: 454,
  MOUTH_LEFT: 61,
  MOUTH_RIGHT: 291,

  // Nose tip
  NOSE_TIP: 4,
} as const;

/** Raw 2-D landmark point normalised to [0, 1] by MediaPipe. */
export interface NormLandmark {
  x: number; // 0 (left) → 1 (right)
  y: number; // 0 (top)  → 1 (bottom)
  z: number; // depth (relative, unitless)
}

/**
 * Processed result from one camera frame.
 * Produced by the frame processor worklet and handed to the JS engine.
 */
export interface FrameResult {
  /** Inter-pupillary distance in pixels (or normalised units × frame width). */
  ipdPx: number;
  /** Estimated distance from the camera in cm. Requires a prior calibration IPD. */
  distanceCm: number | null;
  /** Mouth-openness ratio  (0 = closed, 1 = fully open). */
  mouthOpenRatio: number;
  /** True when a hand is detected near the mouth region. */
  handNearMouth: boolean;
  /** True when the frame contained a detectable face. */
  faceDetected: boolean;
  /** Raw iris-centre landmarks, if available. */
  leftPupil: NormLandmark | null;
  rightPupil: NormLandmark | null;
}

export interface CalibrationData {
  referenceIpdPx: number; // captured IPD at calibrationCm
  calibrationCm: number;  // distance at which that IPD was captured
}
