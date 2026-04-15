/**
 * Monitoring session screen.
 *
 * Layout:
 *   - Full-screen front camera preview (runs the ML frame processor).
 *   - Thin status bar at the top (distance badge, session timer, stop btn).
 *   - PauseOverlay rendered on top when state === 'paused'.
 *   - On stop → upload session summary → navigate back to parent portal.
 *
 * Route params:
 *   profileId  — uuid of the child profile to monitor.
 *   profileName
 *   thresholdCm
 *   eatingEnabled — 'true' | 'false'
 *   sensitivity   — 'low' | 'medium' | 'high'
 */

import { View, Text, StyleSheet, Pressable, Alert } from 'react-native';
import { useEffect, useRef, useState } from 'react';
import { useLocalSearchParams, router } from 'expo-router';
import { Camera } from 'react-native-vision-camera';
import { useMonitoringEngine } from '@/modules/monitoring-engine/useMonitoringEngine';
import { PauseOverlay } from '@/modules/monitoring-engine/PauseOverlay';
import { useMonitoringStore } from '@/store/monitoringStore';
import { useUploadSession } from '@/api';
import { Colors, Spacing, Typography } from '@/theme';
import type { MonitoringProfile } from '@/modules/monitoring-engine';

type Sensitivity = 'low' | 'medium' | 'high';

function useSessionTimer(isRunning: boolean) {
  const [elapsedS, setElapsedS] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (isRunning) {
      intervalRef.current = setInterval(() => setElapsedS((s) => s + 1), 1000);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [isRunning]);

  const mm = String(Math.floor(elapsedS / 60)).padStart(2, '0');
  const ss = String(elapsedS % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export default function MonitoringSessionScreen() {
  const params = useLocalSearchParams<{
    profileId: string;
    profileName: string;
    thresholdCm: string;
    eatingEnabled: string;
    sensitivity: string;
  }>();

  const profile: MonitoringProfile = {
    id: params.profileId,
    distanceThresholdCm: Number(params.thresholdCm ?? 100),
    eatingDetectionEnabled: params.eatingEnabled === 'true',
    sensitivity: (params.sensitivity ?? 'medium') as Sensitivity,
  };

  const { device, hasPermission, frameProcessor, isActive, start, stop } = useMonitoringEngine({ profile });

  const { state, pauseReason, currentDistanceCm, getSessionSummary } = useMonitoringStore();
  const { mutate: uploadSession } = useUploadSession();
  const timer = useSessionTimer(isActive);

  // Start monitoring when screen mounts
  useEffect(() => {
    start();
    return () => { stop(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleStop = () => {
    Alert.alert(
      'End session?',
      'Your session summary will be saved.',
      [
        { text: 'Keep watching', style: 'cancel' },
        {
          text: 'End session',
          style: 'destructive',
          onPress: () => {
            stop();
            const summary = getSessionSummary();
            uploadSession({
              child_profile_id: profile.id,
              ...summary,
            });
            router.replace('/(parent)/');
          },
        },
      ],
    );
  };

  if (!hasPermission) {
    return (
      <View style={styles.noPermission}>
        <Text style={styles.noPermText}>Camera access is required for monitoring.</Text>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Camera preview */}
      {device ? (
        <Camera
          style={StyleSheet.absoluteFill}
          device={device}
          isActive={isActive}
          frameProcessor={frameProcessor}
          fps={10}
        />
      ) : null}

      {/* Status bar overlay */}
      <View style={styles.statusBar}>
        <View style={styles.statusLeft}>
          <View style={[styles.stateDot, { backgroundColor: state === 'active' ? Colors.success[500] : Colors.warning[500] }]} />
          <Text style={styles.profileName}>{params.profileName}</Text>
        </View>

        <View style={styles.statusCenter}>
          {currentDistanceCm !== null ? (
            <View style={styles.distanceBadge}>
              <Text style={styles.distanceText}>{currentDistanceCm} cm</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.statusRight}>
          <Text style={styles.timer}>{timer}</Text>
          <Pressable onPress={handleStop} style={styles.stopBtn} hitSlop={8}>
            <Text style={styles.stopText}>■</Text>
          </Pressable>
        </View>
      </View>

      {/* Pause overlay */}
      {state === 'paused' && (
        <PauseOverlay
          reason={pauseReason}
          currentDistanceCm={currentDistanceCm}
          thresholdCm={profile.distanceThresholdCm}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  noPermission: {
    flex: 1,
    backgroundColor: Colors.background.primary,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing[6],
    gap: Spacing[4],
  },
  noPermText: { ...Typography.bodyLg, color: Colors.text.secondary, textAlign: 'center' },
  backBtn: { padding: Spacing[3] },
  backBtnText: { ...Typography.body, color: Colors.primary[400] },

  statusBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 52, // safe area top approximation
    paddingBottom: Spacing[3],
    paddingHorizontal: Spacing[4],
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  statusLeft: { flexDirection: 'row', alignItems: 'center', gap: Spacing[2], flex: 1 },
  stateDot: { width: 10, height: 10, borderRadius: 5 },
  profileName: { ...Typography.label, color: '#fff' },
  statusCenter: { flex: 1, alignItems: 'center' },
  distanceBadge: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: Spacing.radius.full,
    paddingVertical: 3,
    paddingHorizontal: Spacing[3],
  },
  distanceText: { ...Typography.labelSm, color: '#fff' },
  statusRight: { flexDirection: 'row', alignItems: 'center', gap: Spacing[3], flex: 1, justifyContent: 'flex-end' },
  timer: { ...Typography.label, color: 'rgba(255,255,255,0.75)' },
  stopBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.danger[600],
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopText: { color: '#fff', fontSize: 14 },
});
