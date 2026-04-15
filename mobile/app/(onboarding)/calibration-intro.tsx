/**
 * Onboarding step 3 — Explains camera calibration and routes to it,
 * or lets the user skip and go straight to the parent portal.
 */
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { Colors, Spacing, Typography, responsive } from '@/theme';
import { Button } from '@/components/ui';
import { StepDots } from '@/components/ui/StepDots';
import { useAuthStore } from '@/store/authStore';
import { Storage, STORAGE_KEYS } from '@/lib/storage';

const STEPS = [
  { emoji: '📍', text: 'Sit your child at their usual watching distance from the screen.' },
  { emoji: '📸', text: 'Point the phone camera at their face and tap Calibrate.' },
  { emoji: '✅', text: 'We measure once — that distance becomes the safe threshold.' },
];

export default function CalibrationIntroScreen() {
  const completeOnboarding = useAuthStore((s) => s.completeOnboarding);

  const handleCalibrate = () => {
    router.push('/(onboarding)/calibration');
  };

  const handleSkip = () => {
    completeOnboarding();
    // _layout.tsx will redirect to (parent)/
  };

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { maxWidth: responsive.maxContentWidth }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <StepDots total={3} current={2} />
        <Text style={styles.heading}>One quick calibration</Text>
        <Text style={styles.subheading}>
          For accurate distance detection, we need a single reference measurement. It takes about 30 seconds.
        </Text>
      </View>

      {/* How it works */}
      <View style={styles.stepList}>
        {STEPS.map((s, i) => (
          <View key={i} style={styles.stepRow}>
            <View style={styles.stepBadge}>
              <Text style={styles.stepEmoji}>{s.emoji}</Text>
            </View>
            <Text style={styles.stepText}>{s.text}</Text>
          </View>
        ))}
      </View>

      {/* Privacy note */}
      <View style={styles.privacyCard}>
        <Text style={styles.privacyTitle}>Your privacy</Text>
        <Text style={styles.privacyBody}>
          Calibration captures a single distance measurement only. No images or face data are stored anywhere.
        </Text>
      </View>

      <View style={styles.actions}>
        <Button
          label="Calibrate now"
          size="lg"
          onPress={handleCalibrate}
          style={styles.primaryBtn}
        />
        <Button
          label="Skip — I'll calibrate later"
          variant="ghost"
          size="md"
          onPress={handleSkip}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    alignSelf: 'center',
    width: '100%',
    paddingHorizontal: responsive.screenPadding,
    paddingTop: Spacing[14],
    paddingBottom: Spacing[10],
    gap: Spacing[8],
  },
  header: { gap: Spacing[4] },
  heading: { ...Typography.h1, color: Colors.text.primary },
  subheading: { ...Typography.bodyLg, color: Colors.text.secondary, lineHeight: 26 },
  stepList: { gap: Spacing[5] },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing[4] },
  stepBadge: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.background.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  stepEmoji: { fontSize: 26 },
  stepText: { ...Typography.bodyLg, color: Colors.text.secondary, flex: 1, lineHeight: 26, paddingTop: Spacing[2] },
  privacyCard: {
    backgroundColor: Colors.success[900] + '44',
    borderRadius: Spacing.radius.md,
    padding: Spacing[4],
    borderLeftWidth: 3,
    borderLeftColor: Colors.success[500],
    gap: Spacing[1],
  },
  privacyTitle: { ...Typography.label, color: Colors.success[400] },
  privacyBody: { ...Typography.bodySm, color: Colors.text.secondary, lineHeight: 20 },
  actions: { gap: Spacing[3], alignItems: 'center' },
  primaryBtn: { width: '100%' },
});
