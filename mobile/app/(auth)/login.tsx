import { View, Text, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, Pressable } from 'react-native';
import { useState } from 'react';
import { router } from 'expo-router';
import { Colors, Spacing, Typography, responsive } from '@/theme';
import { Button, TextInput } from '@/components/ui';
import { useLogin } from '@/api';
import { useAuthStore } from '@/store/authStore';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [generalError, setGeneralError] = useState('');

  const loginStore = useAuthStore((s) => s.login);
  const { mutate, isPending } = useLogin({
    onSuccess: (data) => {
      // Tokens already persisted by the hook; update the in-memory store.
      loginStore({ userId: data.user_id, email: data.email, tier: data.tier });
    },
    onError: (err) => {
      if (err.fieldErrors) {
        setFieldErrors(err.fieldErrors as typeof fieldErrors);
      } else {
        setGeneralError(err.message ?? 'Sign in failed. Please try again.');
      }
    },
  });

  const handleSubmit = () => {
    setFieldErrors({});
    setGeneralError('');
    mutate({ email: email.trim(), password });
  };

  const valid = email.trim().length > 0 && password.length >= 8;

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
        {/* Back */}
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.back}>
          <Text style={styles.backText}>← Back</Text>
        </Pressable>

        <Text style={styles.heading}>Welcome back</Text>
        <Text style={styles.subheading}>Sign in to your parent account</Text>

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
            placeholder="Your password"
            secureTextEntry
            secureToggle
            autoComplete="current-password"
            value={password}
            onChangeText={setPassword}
            error={fieldErrors.password}
          />
        </View>

        <Button
          label="Sign in"
          size="lg"
          loading={isPending}
          disabled={!valid}
          onPress={handleSubmit}
          style={styles.submitBtn}
        />

        <View style={styles.footer}>
          <Text style={styles.footerText}>Don't have an account? </Text>
          <Pressable onPress={() => router.replace('/(auth)/register')} hitSlop={8}>
            <Text style={styles.footerLink}>Create one</Text>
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
  submitBtn: { width: '100%' },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: Spacing[6],
  },
  footerText: { ...Typography.body, color: Colors.text.secondary },
  footerLink: { ...Typography.body, color: Colors.primary[400], fontWeight: '600' },
});
