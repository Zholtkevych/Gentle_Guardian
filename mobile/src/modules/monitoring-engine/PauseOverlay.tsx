/**
 * PauseOverlay
 *
 * Child-facing screen shown when monitoring is in the 'paused' state.
 * Intentionally warm, friendly, and non-scary — no alarms, no red warnings.
 *
 * Distance pause — soft blue, physical repositioning prompt.
 * Eating pause   — amber/warm, gentle "finish your snack" message.
 *
 * The overlay is rendered on top of the camera preview so the parent can
 * still see the child in the background (blurred).
 */

import { View, Text, StyleSheet, Animated } from 'react-native';
import { useEffect, useRef } from 'react';
import { BlurView } from 'expo-blur';
import { Colors, Spacing, Typography, responsive } from '@/theme';
import type { PauseReason } from '@/store/monitoringStore';

interface PauseOverlayProps {
  reason: PauseReason;
  /** Smoothed distance reading — shown as hint when paused for distance. */
  currentDistanceCm: number | null;
  /** Distance threshold from profile settings. */
  thresholdCm: number;
}

const CONTENT: Record<NonNullable<PauseReason>, {
  emoji: string;
  title: string;
  body: string;
  accentColor: string;
  bgColor: string;
}> = {
  distance: {
    emoji: '↔️',
    title: 'Too close!',
    body: 'Move a little further from the screen and your show will start again automatically.',
    accentColor: Colors.primary[400],
    bgColor: Colors.primary[900] + 'CC',
  },
  eating: {
    emoji: '🍎',
    title: 'Finish your snack first!',
    body: 'It's safer to eat without the screen on. Your show will come back when you're done.',
    accentColor: Colors.warning[400],
    bgColor: Colors.warning[900] + 'CC',
  },
};

export function PauseOverlay({ reason, currentDistanceCm, thresholdCm }: PauseOverlayProps) {
  const scaleAnim = useRef(new Animated.Value(0.85)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true, tension: 80, friction: 8 }),
      Animated.timing(opacityAnim, { toValue: 1, duration: 250, useNativeDriver: true }),
    ]).start();
  }, [opacityAnim, scaleAnim]);

  if (!reason) return null;
  const c = CONTENT[reason];

  return (
    <View style={StyleSheet.absoluteFill}>
      {/* Blurred background so parent can still vaguely see child */}
      <BlurView intensity={60} tint="dark" style={StyleSheet.absoluteFill} />

      {/* Tinted overlay */}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: c.bgColor }]} />

      {/* Card */}
      <View style={styles.centreWrapper}>
        <Animated.View
          style={[
            styles.card,
            { borderColor: c.accentColor, maxWidth: responsive.maxContentWidth },
            { transform: [{ scale: scaleAnim }], opacity: opacityAnim },
          ]}
        >
          <Text style={styles.emoji}>{c.emoji}</Text>
          <Text style={[styles.title, { color: c.accentColor }]}>{c.title}</Text>
          <Text style={styles.body}>{c.body}</Text>

          {reason === 'distance' && currentDistanceCm !== null ? (
            <View style={[styles.distBadge, { borderColor: c.accentColor }]}>
              <Text style={[styles.distLabel, { color: c.accentColor }]}>
                {currentDistanceCm} cm away · needs {thresholdCm} cm
              </Text>
            </View>
          ) : null}

          <View style={styles.autoResumeRow}>
            <View style={[styles.dot, { backgroundColor: c.accentColor }]} />
            <Text style={styles.autoResumeText}>
              {reason === 'distance'
                ? 'Video resumes automatically when you move back'
                : 'Video resumes when the snack is finished'}
            </Text>
          </View>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  centreWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: responsive.screenPadding,
  },
  card: {
    width: '100%',
    backgroundColor: 'rgba(10, 12, 20, 0.92)',
    borderRadius: Spacing.radius.xl,
    borderWidth: 1.5,
    padding: Spacing[8],
    alignItems: 'center',
    gap: Spacing[4],
  },
  emoji: { fontSize: responsive.isTablet ? 72 : 56 },
  title: {
    ...Typography.h2,
    textAlign: 'center',
  },
  body: {
    ...Typography.bodyLg,
    color: Colors.text.secondary,
    textAlign: 'center',
    lineHeight: 26,
    maxWidth: 320,
  },
  distBadge: {
    borderWidth: 1,
    borderRadius: Spacing.radius.full,
    paddingVertical: Spacing[1],
    paddingHorizontal: Spacing[4],
  },
  distLabel: { ...Typography.labelSm },
  autoResumeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing[2],
    marginTop: Spacing[2],
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  autoResumeText: { ...Typography.bodySm, color: Colors.text.tertiary, flex: 1 },
});
