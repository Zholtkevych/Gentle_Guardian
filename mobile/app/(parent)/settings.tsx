/**
 * Settings screen — account info, subscription status,
 * calibration reset, notification preferences, danger zone.
 */
import {
  View, Text, StyleSheet, ScrollView, Pressable,
  Alert, Switch, ActivityIndicator,
} from 'react-native';
import { useState } from 'react';
import { router } from 'expo-router';
import { useAuthStore } from '@/store/authStore';
import { useLogout, useDeleteAccount, useSubscription } from '@/api';
import { Storage, STORAGE_KEYS } from '@/lib/storage';
import { Colors, Spacing, Typography, responsive } from '@/theme';
import { Button } from '@/components/ui';

function SettingsRow({
  label, value, onPress, trailing,
}: {
  label: string;
  value?: string;
  onPress?: () => void;
  trailing?: React.ReactNode;
}) {
  const inner = (
    <View style={rowStyles.row}>
      <View style={rowStyles.info}>
        <Text style={rowStyles.label}>{label}</Text>
        {value ? <Text style={rowStyles.value}>{value}</Text> : null}
      </View>
      {trailing ?? (onPress ? <Text style={rowStyles.chevron}>›</Text> : null)}
    </View>
  );
  if (onPress) return <Pressable onPress={onPress} hitSlop={4}>{inner}</Pressable>;
  return inner;
}

const rowStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing[4],
    paddingHorizontal: Spacing[4],
  },
  info: { flex: 1, gap: 2 },
  label: { ...Typography.body, color: Colors.text.primary },
  value: { ...Typography.bodySm, color: Colors.text.tertiary },
  chevron: { ...Typography.h3, color: Colors.text.tertiary },
});

function SectionHeader({ title }: { title: string }) {
  return <Text style={secStyles.title}>{title}</Text>;
}
const secStyles = StyleSheet.create({
  title: {
    ...Typography.labelSm,
    color: Colors.text.tertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    paddingHorizontal: responsive.screenPadding,
    paddingTop: Spacing[6],
    paddingBottom: Spacing[1],
  },
});

function Separator() {
  return <View style={{ height: 1, backgroundColor: Colors.neutral[800], marginLeft: Spacing[4] }} />;
}

function Card({ children }: { children: React.ReactNode }) {
  return <View style={cardStyles.card}>{children}</View>;
}
const cardStyles = StyleSheet.create({
  card: {
    backgroundColor: Colors.background.secondary,
    borderRadius: Spacing.radius.lg,
    borderWidth: 1,
    borderColor: Colors.neutral[800],
    overflow: 'hidden',
    marginHorizontal: responsive.screenPadding,
  },
});

export default function SettingsScreen() {
  const { email, tier } = useAuthStore();
  const [pushEnabled, setPushEnabled] = useState(true);

  const { data: subscription, isLoading: subLoading } = useSubscription();

  const { mutate: logout, isPending: loggingOut } = useLogout({
    onSuccess: () => {
      // authStore.logout() is called inside useLogout onSuccess
    },
  });

  const { mutate: deleteAccount, isPending: deleting } = useDeleteAccount({
    onSuccess: () => {
      // authStore.logout() called inside hook
    },
  });

  const handleLogout = () => {
    Alert.alert('Sign out?', 'You will need to sign in again to access the app.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', onPress: () => logout() },
    ]);
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete account?',
      'All your data and child profiles will be permanently deleted within 24 hours. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete my account', style: 'destructive', onPress: () => deleteAccount() },
      ],
    );
  };

  const handleRecalibrate = () => {
    Storage.delete(STORAGE_KEYS.CALIBRATION_IPD);
    Storage.delete(STORAGE_KEYS.CALIBRATION_CM);
    router.push('/(onboarding)/calibration');
  };

  const subStatusLabel = subLoading
    ? 'Loading…'
    : !subscription
    ? 'Free plan'
    : `${subscription.tier === 'premium' ? 'Premium' : 'Free'} · ${subscription.status} · expires ${subscription.expires_at?.slice(0, 10)}`;

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={styles.heading}>Settings</Text>
      </View>

      {/* Account */}
      <SectionHeader title="Account" />
      <Card>
        <SettingsRow label="Email" value={email ?? '—'} />
        <Separator />
        <SettingsRow
          label="Plan"
          value={subStatusLabel}
          onPress={tier === 'free' ? () => {/* navigate to paywall */} : undefined}
          trailing={tier === 'free' ? (
            <View style={styles.upgradeBadge}>
              <Text style={styles.upgradeBadgeText}>Upgrade</Text>
            </View>
          ) : null}
        />
      </Card>

      {/* Notifications */}
      <SectionHeader title="Notifications" />
      <Card>
        <SettingsRow
          label="Weekly report notifications"
          trailing={
            <Switch
              value={pushEnabled}
              onValueChange={setPushEnabled}
              trackColor={{ false: Colors.neutral[700], true: Colors.primary[500] }}
              thumbColor="#fff"
            />
          }
        />
      </Card>

      {/* Camera calibration */}
      <SectionHeader title="Camera" />
      <Card>
        <SettingsRow
          label="Recalibrate distance sensor"
          value="Re-run the 30-second setup"
          onPress={handleRecalibrate}
        />
      </Card>

      {/* About */}
      <SectionHeader title="About" />
      <Card>
        <SettingsRow label="Version" value="1.0.0 (build 1)" />
        <Separator />
        <SettingsRow label="Privacy Policy" onPress={() => {}} />
        <Separator />
        <SettingsRow label="Terms of Service" onPress={() => {}} />
      </Card>

      {/* Danger zone */}
      <SectionHeader title="Danger zone" />
      <Card>
        <View style={{ padding: Spacing[4], gap: Spacing[3] }}>
          <Button
            label={loggingOut ? 'Signing out…' : 'Sign out'}
            variant="secondary"
            onPress={handleLogout}
            loading={loggingOut}
            style={styles.fullWidth}
          />
          <Button
            label={deleting ? 'Deleting…' : 'Delete account'}
            variant="danger"
            onPress={handleDeleteAccount}
            loading={deleting}
            style={styles.fullWidth}
          />
        </View>
      </Card>

      <Text style={styles.footer}>
        Camera data never leaves your device. All AI runs on-device.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: Colors.background.primary },
  content: { flexGrow: 1, paddingBottom: Spacing[12] },
  header: {
    paddingTop: 56,
    paddingBottom: Spacing[6],
    paddingHorizontal: responsive.screenPadding,
  },
  heading: { ...Typography.h1, color: Colors.text.primary },
  upgradeBadge: {
    backgroundColor: Colors.premium[700],
    borderRadius: Spacing.radius.full,
    paddingVertical: 3,
    paddingHorizontal: Spacing[3],
  },
  upgradeBadgeText: { ...Typography.caption, color: '#fff', fontWeight: '700' },
  fullWidth: { width: '100%' },
  footer: {
    ...Typography.caption,
    color: Colors.text.tertiary,
    textAlign: 'center',
    paddingHorizontal: responsive.screenPadding,
    paddingTop: Spacing[6],
    lineHeight: 18,
  },
});
