/**
 * Onboarding step 2 — Create the first child profile.
 * On success → calibration intro.
 */
import {
  View, Text, StyleSheet, ScrollView,
  KeyboardAvoidingView, Platform, Pressable,
} from 'react-native';
import { useState } from 'react';
import { router } from 'expo-router';
import { Colors, Spacing, Typography, responsive } from '@/theme';
import { Button, TextInput } from '@/components/ui';
import { StepDots } from '@/components/ui/StepDots';
import { useCreateProfile } from '@/api';

type AgeGroup = 'toddler' | 'child' | 'preteen';
const AGE_OPTIONS: { value: AgeGroup; label: string; hint: string }[] = [
  { value: 'toddler', label: 'Toddler', hint: '1–3 yrs' },
  { value: 'child', label: 'Child', hint: '4–10 yrs' },
  { value: 'preteen', label: 'Pre-teen', hint: '11–12 yrs' },
];

export default function CreateProfileScreen() {
  const [name, setName] = useState('');
  const [ageGroup, setAgeGroup] = useState<AgeGroup>('child');
  const [nameError, setNameError] = useState('');

  const { mutate, isPending } = useCreateProfile({
    onSuccess: () => {
      router.push('/(onboarding)/calibration-intro');
    },
    onError: (err) => {
      setNameError(err.message ?? 'Could not create profile. Please try again.');
    },
  });

  const handleSubmit = () => {
    const trimmed = name.trim();
    if (!trimmed) { setNameError("Child's name is required"); return; }
    if (trimmed.length > 50) { setNameError('Name must be 50 characters or less'); return; }
    setNameError('');
    mutate({
      name: trimmed,
      age_group: ageGroup,
      distance_threshold_cm: ageGroup === 'toddler' ? 80 : 100,
      eating_detection: false,
      sensitivity: 'medium',
    });
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={[styles.container, { maxWidth: responsive.maxContentWidth }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <StepDots total={3} current={1} />
          <Text style={styles.heading}>Add your child</Text>
          <Text style={styles.subheading}>
            This creates a monitoring profile. You can add more children later.
          </Text>
        </View>

        <View style={styles.form}>
          <TextInput
            label="Child's name"
            placeholder="e.g. Sofia"
            value={name}
            onChangeText={(t) => { setName(t); setNameError(''); }}
            autoCapitalize="words"
            maxLength={50}
            error={nameError}
          />

          {/* Age group selector */}
          <View style={styles.ageSection}>
            <Text style={styles.ageLabel}>Age group</Text>
            <View style={styles.ageRow}>
              {AGE_OPTIONS.map((opt) => (
                <Pressable
                  key={opt.value}
                  onPress={() => setAgeGroup(opt.value)}
                  style={[
                    styles.ageCard,
                    ageGroup === opt.value && styles.ageCardActive,
                  ]}
                >
                  <Text style={[styles.ageCardLabel, ageGroup === opt.value && styles.ageCardLabelActive]}>
                    {opt.label}
                  </Text>
                  <Text style={[styles.ageCardHint, ageGroup === opt.value && styles.ageCardHintActive]}>
                    {opt.hint}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.infoCard}>
            <Text style={styles.infoText}>
              Distance thresholds are preset based on age group. You can adjust them anytime in profile settings.
            </Text>
          </View>
        </View>

        <Button
          label="Continue"
          size="lg"
          loading={isPending}
          onPress={handleSubmit}
          style={styles.submitBtn}
        />

        <Pressable onPress={() => router.push('/(onboarding)/calibration-intro')} hitSlop={8} style={styles.skip}>
          <Text style={styles.skipText}>Skip for now</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: Colors.background.primary },
  container: {
    flexGrow: 1,
    alignSelf: 'center',
    width: '100%',
    paddingHorizontal: responsive.screenPadding,
    paddingTop: Spacing[14],
    paddingBottom: Spacing[10],
  },
  header: { gap: Spacing[4], marginBottom: Spacing[8] },
  heading: { ...Typography.h1, color: Colors.text.primary },
  subheading: { ...Typography.bodyLg, color: Colors.text.secondary, lineHeight: 26 },
  form: { gap: Spacing[6], marginBottom: Spacing[8] },
  ageSection: { gap: Spacing[2] },
  ageLabel: { ...Typography.labelSm, color: Colors.text.secondary },
  ageRow: { flexDirection: 'row', gap: Spacing[3] },
  ageCard: {
    flex: 1,
    borderRadius: Spacing.radius.md,
    borderWidth: 1.5,
    borderColor: Colors.neutral[700],
    backgroundColor: Colors.background.secondary,
    paddingVertical: Spacing[3],
    alignItems: 'center',
    gap: Spacing[1],
  },
  ageCardActive: {
    borderColor: Colors.primary[500],
    backgroundColor: Colors.primary[900] + '80',
  },
  ageCardLabel: { ...Typography.label, color: Colors.text.secondary },
  ageCardLabelActive: { color: Colors.primary[300] },
  ageCardHint: { ...Typography.caption, color: Colors.text.tertiary },
  ageCardHintActive: { color: Colors.primary[400] },
  infoCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: Spacing.radius.md,
    padding: Spacing[4],
    borderLeftWidth: 3,
    borderLeftColor: Colors.primary[600],
  },
  infoText: { ...Typography.bodySm, color: Colors.text.secondary, lineHeight: 20 },
  submitBtn: { width: '100%', marginBottom: Spacing[4] },
  skip: { alignItems: 'center', paddingVertical: Spacing[2] },
  skipText: { ...Typography.body, color: Colors.text.tertiary },
});
