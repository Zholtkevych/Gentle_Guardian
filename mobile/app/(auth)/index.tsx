import { View, Text, StyleSheet, ImageBackground } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Colors, Spacing, Typography, responsive } from '@/theme';
import { Button } from '@/components/ui';

export default function WelcomeScreen() {
  return (
    <View style={styles.container}>
      {/* Hero gradient */}
      <LinearGradient
        colors={[Colors.primary[900], Colors.background.primary]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 0.55 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Logo / illustration area */}
      <View style={styles.heroArea}>
        <View style={styles.logoRing}>
          <Text style={styles.logoEmoji}>👁️</Text>
        </View>
        <Text style={styles.appName}>Gentle Guardian</Text>
        <Text style={styles.tagline}>
          Protecting little eyes,{'\n'}one screen at a time.
        </Text>
      </View>

      {/* CTA card */}
      <View style={[styles.card, { maxWidth: responsive.maxContentWidth }]}>
        <Button
          label="Create an account"
          size="lg"
          style={styles.btnPrimary}
          onPress={() => router.push('/(auth)/register')}
        />
        <Button
          label="Sign in"
          variant="secondary"
          size="lg"
          style={styles.btnSecondary}
          onPress={() => router.push('/(auth)/login')}
        />
        <Text style={styles.legal}>
          By continuing you agree to our{' '}
          <Text style={styles.legalLink}>Terms of Service</Text>
          {' '}and{' '}
          <Text style={styles.legalLink}>Privacy Policy</Text>.
          {'\n'}We never store or transmit camera data from your device.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background.primary,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: Spacing[10],
  },
  heroArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: Spacing[16],
    gap: Spacing[4],
  },
  logoRing: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: Colors.primary[800],
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.primary[500],
    marginBottom: Spacing[2],
  },
  logoEmoji: { fontSize: 52 },
  appName: {
    ...Typography.display,
    color: Colors.text.primary,
    textAlign: 'center',
  },
  tagline: {
    ...Typography.bodyLg,
    color: Colors.text.secondary,
    textAlign: 'center',
    lineHeight: 28,
  },
  card: {
    width: '100%',
    paddingHorizontal: responsive.screenPadding,
    gap: Spacing[3],
    alignSelf: 'center',
  },
  btnPrimary: { width: '100%' },
  btnSecondary: { width: '100%' },
  legal: {
    ...Typography.caption,
    color: Colors.text.tertiary,
    textAlign: 'center',
    paddingTop: Spacing[2],
    lineHeight: 18,
  },
  legalLink: { color: Colors.primary[400] },
});
