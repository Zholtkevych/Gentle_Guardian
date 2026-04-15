import {
  View, Text, StyleSheet, ScrollView,
  KeyboardAvoidingView, Platform, Pressable,
} from 'react-native';
import { useState } from 'react';
import { router } from 'expo-router';
import { Colors, Spacing, Typography, responsive } from '@/theme';
import { Button, TextInput } from '@/components/ui';
import { useRegister } from '@/api';
import { useAuthStore } from '@/store/authStore';

const TIMEZONES = Intl.DateTimeFormat().resolvedOptions().timeZone;
const PLATFORM = Platform.OS === 'ios' ? 'ios' : 'android';

export default function RegisterScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState('');

  const loginStore = useAuthStore((s) => s.login);

  const { mutate, isPending } = useRegister({
    onSuccess: (data) => {
      // Tokens already persisted by the hook; update in-memory store.
      // _layout.tsx observes isAuthenticated and redirects → onboarding.
      loginStore({ userId: data.user_id, email: data.email, tier: data.tier });
    },
    onError: (err) => {
      if (err.code === 'ALREADY_EXISTS') {
        setGeneralError('An account with this email already exists. Try signing in.');
      } else if (err.fieldErrors) {
        setFieldErrors(err.fieldErrors as Record<string, string>);
      } else {
        setGeneralError('Registration failed. Please try again.');
      }
    },
  });

  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    if (!email.trim()) errs.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errs.email = 'Enter a valid email';
    if (password.length < 8) errs.password = 'Password must be at least 8 characters';
    if (password !== confirm) errs.confirm = 'Passwords do not match';
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = () => {
    setGeneralError('');
    if (!validate()) return;
    mutate({ email: email.trim(), password, platform: PLATFORM, timezone: TIMEZONES });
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
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.back}>
          <Text style={styles.backText}>← Back</Text>
        </Pressable>

        <Text style={styles.heading}>Create account</Text>
        <Text style={styles.subheading}>For parents only — no child data ever leaves your device.</Text>

        {generalError ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>{generalError}</Text>
          </View>
        ) : null}

        <View style={styles.form}>
          <TextInput
            label="Email"
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            value={email}
            onChangeText={setEmail}
            error={fieldErrors.email}
          />
          <TextInput
            label="Password"
            placeholder="At least 8 characters"
            secureTextEntry
            secureToggle
            autoComplete="new-password"
            value={password}
            onChangeText={setPassword}
            error={fieldErrors.password}
            hint="8–72 characters"
          />
          <TextInput
            label="Confirm password"
            placeholder="Repeat password"
            secureTextEntry
            secureToggle
            autoComplete="new-password"
            value={confirm}
            onChangeText={setConfirm}
            error={fieldErrors.confirm}
          />
        </View>

        <Button
          label="Create account"
          size="lg"
          loading={isPending}
          onPress={handleSubmit}
          style={styles.submitBtn}
        />

        <Text style={styles.privacy}>
          Your camera is used only on-device. No video, face data, or detection signals are ever stored or transmitted.
        </Text>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Already have an account? </Text>
          <Pressable onPress={() => router.replace('/(auth)/login')} hitSlop={8}>
            <Text style={styles.footerLink}>Sign in</Text>
          </Pressable>
        </View>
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
  back: { marginBottom: Spacing[8] },
  backText: { ...Typography.body, color: Colors.primary[400] },
  heading: { ...Typography.h1, color: Colors.text.primary, marginBottom: Spacing[1] },
  subheading: { ...Typography.bodyLg, color: Colors.text.secondary, marginBottom: Spacing[8] },
  errorBanner: {
    backgroundColor: Colors.danger[900],
    borderRadius: Spacing.radius.md,
    padding: Spacing[3],
    marginBottom: Spacing[4],
    borderLeftWidth: 3,
    borderLeftColor: Colors.danger[500],
  },
  errorBannerText: { ...Typography.body, color: Colors.danger[300] },
  form: { gap: Spacing[5], marginBottom: Spacing[8] },
  submitBtn: { width: '100%', marginBottom: Spacing[4] },
  privacy: {
    ...Typography.caption,
    color: Colors.text.tertiary,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: Spacing[6],
  },
  footer: { flexDirection: 'row', justifyContent: 'center' },
  footerText: { ...Typography.body, color: Colors.text.secondary },
  footerLink: { ...Typography.body, color: Colors.primary[400], fontWeight: '600' },
});
