/**
 * Vision calibration screen.
 *
 * Flow:
 *  1. Child sits at their normal watching distance (~1 m).
 *  2. We run the face mesh frame processor and capture IPD (inter-pupillary
 *     distance in pixels) for 60 frames, then compute the median.
 *  3. We store:
 *       - CALIBRATION_IPD  (median IPD in pixels, used as reference in the
 *                           monitoring engine to compute distance in real-time)
 *       - CALIBRATION_CM   (the actual distance — user-confirmed, in cm)
 *  4. On success → mark onboarding done, redirect to parent portal.
 *
 *  The camera/ML integration is via the frame processor hook defined in
 *  src/modules/camera-ml/ (built in the next step). During onboarding we
 *  use it in a lightweight "calibration" mode.
 */
import {
  View, Text, StyleSheet, Pressable, ActivityIndicator,
} from 'react-native';
import { useRef, useState, useCallback, useEffect } from 'react';
import { router } from 'expo-router';
import {
  Camera, useCameraDevice, useCameraPermission, useFrameProcessor,
} from 'react-native-vision-camera';
import { Worklets } from 'react-native-worklets-core';
import { runOnJS } from 'react-native-reanimated';
import { Colors, Spacing, Typography, responsive } from '@/theme';
import { Button } from '@/components/ui';
import { Storage, STORAGE_KEYS } from '@/lib/storage';
import { useAuthStore } from '@/store/authStore';

const CAPTURE_FRAMES = 60;
const ASSUMED_DISTANCE_CM = 100; // we assume child is 1 m away during calibration

type CalibrationPhase =
  | 'permission'   // awaiting camera permission
  | 'positioning'  // camera live, no face detected yet
  | 'capturing'    // face detected, collecting frames
  | 'done'         // median computed
  | 'error';

export default function CalibrationScreen() {
  const { hasPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('front');
  const completeOnboarding = useAuthStore((s) => s.completeOnboarding);

  const [phase, setPhase] = useState<CalibrationPhase>(hasPermission ? 'positioning' : 'permission');
  const [progress, setProgress] = useState(0); // 0–100
  const [errorMsg, setErrorMsg] = useState('');

  const ipdSamples = useRef<number[]>([]);

  // Called from the frame processor worklet via Worklets.createRunOnJS
  const onIpdSample = useCallback((ipd: number) => {
    if (ipdSamples.current.length >= CAPTURE_FRAMES) return;
    ipdSamples.current.push(ipd);
    const pct = Math.round((ipdSamples.current.length / CAPTURE_FRAMES) * 100);
    setProgress(pct);
    setPhase('capturing');

    if (ipdSamples.current.length === CAPTURE_FRAMES) {
      const sorted = [...ipdSamples.current].sort((a, b) => a - b);
      const median = sorted[Math.floor(sorted.length / 2)]!;
      Storage.setNumber(STORAGE_KEYS.CALIBRATION_IPD, median);
      Storage.setNumber(STORAGE_KEYS.CALIBRATION_CM, ASSUMED_DISTANCE_CM);
      setPhase('done');
    }
  }, []);

  const onNoFace = useCallback(() => {
    if (phase === 'capturing') return; // don't flicker once we've started
    setPhase('positioning');
  }, [phase]);

  // Frame processor — runs on the camera thread at 10 fps.
  // We extract a simplified IPD from the eye landmark positions.
  // Full MediaPipe integration is in src/modules/camera-ml/; here we call
  // the same JS-backed worklet function `detectFaceMesh`.
  const frameProcessor = useFrameProcessor((frame) => {
    'worklet';
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = (global as any).__detectFaceMeshSync?.(frame);
    if (result && result.ipdPx && result.ipdPx > 0) {
      runOnJS(onIpdSample)(result.ipdPx);
    } else {
      runOnJS(onNoFace)();
    }
  }, [onIpdSample, onNoFace]);

  const handlePermission = async () => {
    const granted = await requestPermission();
    if (granted) setPhase('positioning');
    else setErrorMsg('Camera access is required for calibration. Please enable it in Settings.');
  };

  const handleFinish = () => {
    completeOnboarding();
    // _layout.tsx will redirect to (parent)/
  };

  // ── Render ────────────────────────────────────────────────────────────────

  if (phase === 'permission') {
    return (
      <View style={styles.center}>
        <Text style={styles.permEmoji}>📷</Text>
        <Text style={styles.heading}>Camera access needed</Text>
        <Text style={styles.body}>
          We need the front camera to measure your child's distance from the screen. No images are stored.
        </Text>
        {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}
        <Button label="Grant camera access" onPress={handlePermission} style={styles.btn} />
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.skipRow}>
          <Text style={styles.skipText}>Skip calibration</Text>
        </Pressable>
      </View>
    );
  }

  if (phase === 'error') {
    return (
      <View style={styles.center}>
        <Text style={styles.permEmoji}>⚠️</Text>
        <Text style={styles.heading}>Calibration failed</Text>
        <Text style={styles.body}>{errorMsg || 'Something went wrong. Please try again.'}</Text>
        <Button label="Try again" onPress={() => { ipdSamples.current = []; setProgress(0); setPhase('positioning'); }} style={styles.btn} />
      </View>
    );
  }

  if (phase === 'done') {
    return (
      <View style={styles.center}>
        <Text style={styles.permEmoji}>✅</Text>
        <Text style={styles.heading}>Calibration complete!</Text>
        <Text style={styles.body}>
          Reference distance saved ({ASSUMED_DISTANCE_CM} cm). Gentle Guardian will now know when your child is too close.
        </Text>
        <Button label="Go to dashboard" onPress={handleFinish} style={styles.btn} />
      </View>
    );
  }

  if (!device) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={Colors.primary[400]} />
        <Text style={styles.body}>Looking for front camera…</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Live camera preview */}
      <Camera
        style={StyleSheet.absoluteFill}
        device={device}
        isActive
        frameProcessor={frameProcessor}
        fps={10}
      />

      {/* Overlay */}
      <View style={styles.overlay}>
        {/* Face guide oval */}
        <View style={styles.ovalGuide} />

        {/* Top instructions */}
        <View style={styles.topCard}>
          <Text style={styles.topTitle}>
            {phase === 'positioning' ? 'Position your child\'s face in the oval' : 'Hold still…'}
          </Text>
          <Text style={styles.topBody}>
            {phase === 'positioning'
              ? 'Sit at their normal viewing distance (~1 metre from the TV).'
              : `Capturing reference — ${progress}%`}
          </Text>
        </View>

        {/* Progress bar */}
        {phase === 'capturing' ? (
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${progress}%` }]} />
          </View>
        ) : null}

        {/* Cancel */}
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.cancelRow}>
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  center: {
    flex: 1,
    backgroundColor: Colors.background.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: responsive.screenPadding,
    gap: Spacing[5],
  },
  permEmoji: { fontSize: 64 },
  heading: { ...Typography.h2, color: Colors.text.primary, textAlign: 'center' },
  body: { ...Typography.bodyLg, color: Colors.text.secondary, textAlign: 'center', lineHeight: 26 },
  errorText: { ...Typography.body, color: Colors.danger[400], textAlign: 'center' },
  btn: { width: '100%', maxWidth: 340 },
  skipRow: { paddingVertical: Spacing[2] },
  skipText: { ...Typography.body, color: Colors.text.tertiary },

  // Camera overlay
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: responsive.screenPadding,
    paddingVertical: Spacing[10],
  },
  ovalGuide: {
    width: 220,
    height: 290,
    borderRadius: 110,
    borderWidth: 3,
    borderColor: Colors.primary[400],
    borderStyle: 'dashed',
  },
  topCard: {
    position: 'absolute',
    top: Spacing[14],
    left: responsive.screenPadding,
    right: responsive.screenPadding,
    backgroundColor: 'rgba(0,0,0,0.65)',
    borderRadius: Spacing.radius.lg,
    padding: Spacing[4],
    gap: Spacing[1],
    alignItems: 'center',
  },
  topTitle: { ...Typography.h4, color: '#FFFFFF', textAlign: 'center' },
  topBody: { ...Typography.body, color: 'rgba(255,255,255,0.75)', textAlign: 'center' },
  progressTrack: {
    position: 'absolute',
    bottom: Spacing[20],
    left: responsive.screenPadding,
    right: responsive.screenPadding,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.2)',
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: Colors.primary[400], borderRadius: 3 },
  cancelRow: {
    position: 'absolute',
    bottom: Spacing[10],
  },
  cancelText: { ...Typography.body, color: 'rgba(255,255,255,0.6)' },
});
