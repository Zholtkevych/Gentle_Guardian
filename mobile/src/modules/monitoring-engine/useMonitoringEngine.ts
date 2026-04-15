/**
 * React hook that wires together:
 *   - Camera frame processor
 *   - MonitoringEngine (business logic)
 *   - PlaybackController (pause/resume the foreground video)
 *   - MonitoringStore (session stats)
 *
 * Returns everything the monitoring screen needs to render.
 */

import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useCameraDevice, useCameraPermission } from 'react-native-vision-camera';
import { useGGFrameProcessor } from '@/modules/camera-ml/frameProcessor';
import type { FrameResult, CalibrationData } from '@/modules/camera-ml/types';
import { MonitoringEngine, type MonitoringProfile } from './MonitoringEngine';
import { useMonitoringStore } from '@/store/monitoringStore';
import { Storage, STORAGE_KEYS } from '@/lib/storage';

interface UseMonitoringEngineOptions {
  profile: MonitoringProfile;
}

export function useMonitoringEngine({ profile }: UseMonitoringEngineOptions) {
  const device = useCameraDevice('front');
  const { hasPermission } = useCameraPermission();

  const { state: monState, startMonitoring, stopMonitoring } = useMonitoringStore();
  const isActive = monState !== 'idle';

  // ── Calibration ───────────────────────────────────────────────────────────
  const calibration = useMemo<CalibrationData | null>(() => {
    const refIpd = Storage.getNumber(STORAGE_KEYS.CALIBRATION_IPD);
    const refCm  = Storage.getNumber(STORAGE_KEYS.CALIBRATION_CM);
    if (!refIpd || !refCm) return null;
    return { referenceIpdPx: refIpd, calibrationCm: refCm };
  }, []);

  // ── Engine instance (stable across renders) ───────────────────────────────
  const engineRef = useRef<MonitoringEngine | null>(null);

  useEffect(() => {
    engineRef.current = new MonitoringEngine(profile, calibration);
    return () => {
      engineRef.current?.removeAllListeners();
      engineRef.current = null;
    };
  // Only recreate when profile id changes (not on every render)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.id]);

  // Keep profile + calibration in sync without recreating the engine
  useEffect(() => {
    engineRef.current?.updateProfile(profile);
  }, [profile]);

  useEffect(() => {
    engineRef.current?.updateCalibration(calibration);
  }, [calibration]);

  // ── Wire engine events to playback controller ─────────────────────────────
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    // Dynamic import to avoid circular deps at module load time
    void import('@/modules/playback-controller').then(({ PlaybackController }) => {
      engine.on('pause',  () => PlaybackController.pause());
      engine.on('resume', () => PlaybackController.resume());
    });

    return () => {
      engine.removeAllListeners('pause');
      engine.removeAllListeners('resume');
    };
  }, []);

  // ── Frame callback ────────────────────────────────────────────────────────
  const handleFrame = useCallback((result: FrameResult) => {
    if (!isActive) return;
    engineRef.current?.processFrame(result);
  }, [isActive]);

  // ── Frame processor ───────────────────────────────────────────────────────
  const frameProcessor = useGGFrameProcessor({
    calibration,
    enabled: isActive && hasPermission,
    onResult: handleFrame,
  });

  // ── Public API ────────────────────────────────────────────────────────────
  const start = useCallback(() => {
    engineRef.current?.reset();
    startMonitoring(profile.id);
  }, [profile.id, startMonitoring]);

  const stop = useCallback(() => {
    stopMonitoring();
    engineRef.current?.reset();
  }, [stopMonitoring]);

  return {
    device,
    hasPermission,
    frameProcessor,
    isActive,
    start,
    stop,
    calibration,
  };
}
