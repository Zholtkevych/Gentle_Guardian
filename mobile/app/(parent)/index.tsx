/**
 * Dashboard — parent's home screen.
 * Shows active child profiles with a "Start monitoring" button per card.
 * If no profiles exist, shows an empty state CTA.
 */
import {
  View, Text, StyleSheet, ScrollView, Pressable,
  ActivityIndicator, RefreshControl,
} from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useProfiles, useAllTimeSummary } from '@/api';
import { useAuthStore } from '@/store/authStore';
import { Colors, Spacing, Typography, responsive } from '@/theme';
import { Button } from '@/components/ui';

export default function DashboardScreen() {
  const email = useAuthStore((s) => s.email);
  const firstName = email?.split('@')[0] ?? 'there';

  const { data: profiles, isLoading: profilesLoading, refetch, isRefetching } = useProfiles();

  const startMonitoring = (profile: {
    id: string; name: string; distance_threshold_cm: number;
    eating_detection: boolean; sensitivity: string;
  }) => {
    router.push({
      pathname: '/(monitoring)/session',
      params: {
        profileId: profile.id,
        profileName: profile.name,
        thresholdCm: String(profile.distance_threshold_cm),
        eatingEnabled: String(profile.eating_detection),
        sensitivity: profile.sensitivity,
      },
    });
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={Colors.primary[400]} />}
      showsVerticalScrollIndicator={false}
    >
      {/* Hero greeting */}
      <LinearGradient
        colors={[Colors.primary[900], Colors.background.primary]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={styles.hero}
      >
        <Text style={styles.greeting}>Good to see you, {firstName} 👋</Text>
        <Text style={styles.heroSub}>Who would you like to protect today?</Text>
      </LinearGradient>

      {/* Child profile cards */}
      {profilesLoading ? (
        <ActivityIndicator color={Colors.primary[400]} style={{ marginTop: Spacing[8] }} />
      ) : !profiles || profiles.length === 0 ? (
        <EmptyProfiles />
      ) : (
        <View style={[styles.cardGrid, { maxWidth: responsive.maxContentWidth }]}>
          {profiles.map((p) => (
            <View key={p.id} style={styles.profileCard}>
              <View style={styles.cardTop}>
                <View style={styles.avatarCircle}>
                  <Text style={styles.avatarLetter}>{p.name[0]?.toUpperCase()}</Text>
                </View>
                <View style={styles.cardInfo}>
                  <Text style={styles.cardName}>{p.name}</Text>
                  <Text style={styles.cardMeta}>
                    {p.age_group} · {p.distance_threshold_cm} cm threshold
                    {p.eating_detection ? ' · eating detection on' : ''}
                  </Text>
                </View>
              </View>
              <Button
                label="Start monitoring"
                size="md"
                onPress={() => startMonitoring(p)}
                style={styles.startBtn}
              />
            </View>
          ))}
          <Pressable
            onPress={() => router.push('/(parent)/profiles')}
            style={styles.addCard}
          >
            <Text style={styles.addIcon}>＋</Text>
            <Text style={styles.addLabel}>Add child</Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
  );
}

function EmptyProfiles() {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyEmoji}>👶</Text>
      <Text style={styles.emptyTitle}>No children yet</Text>
      <Text style={styles.emptyBody}>Add your first child profile to start protecting their screen time.</Text>
      <Button
        label="Add child profile"
        onPress={() => router.push('/(parent)/profiles')}
        style={styles.emptyBtn}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: Colors.background.primary },
  content: { flexGrow: 1, paddingBottom: Spacing[10] },
  hero: {
    paddingTop: 56,
    paddingBottom: Spacing[8],
    paddingHorizontal: responsive.screenPadding,
    gap: Spacing[2],
  },
  greeting: { ...Typography.h2, color: Colors.text.primary },
  heroSub: { ...Typography.bodyLg, color: Colors.text.secondary },
  cardGrid: {
    alignSelf: 'center',
    width: '100%',
    paddingHorizontal: responsive.screenPadding,
    marginTop: Spacing[4],
    gap: Spacing[4],
  },
  profileCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: Spacing.radius.lg,
    padding: Spacing[5],
    gap: Spacing[5],
    borderWidth: 1,
    borderColor: Colors.neutral[800],
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: Spacing[4] },
  avatarCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.primary[800],
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: { ...Typography.h3, color: Colors.primary[300] },
  cardInfo: { flex: 1, gap: Spacing[1] },
  cardName: { ...Typography.h4, color: Colors.text.primary },
  cardMeta: { ...Typography.bodySm, color: Colors.text.tertiary },
  startBtn: { width: '100%' },
  addCard: {
    borderRadius: Spacing.radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.neutral[700],
    borderStyle: 'dashed',
    paddingVertical: Spacing[5],
    alignItems: 'center',
    gap: Spacing[2],
  },
  addIcon: { fontSize: 28, color: Colors.text.tertiary },
  addLabel: { ...Typography.body, color: Colors.text.tertiary },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: responsive.screenPadding,
    gap: Spacing[4],
    marginTop: Spacing[12],
  },
  emptyEmoji: { fontSize: 64 },
  emptyTitle: { ...Typography.h2, color: Colors.text.primary, textAlign: 'center' },
  emptyBody: { ...Typography.bodyLg, color: Colors.text.secondary, textAlign: 'center', lineHeight: 26, maxWidth: 320 },
  emptyBtn: { marginTop: Spacing[2], minWidth: 220 },
});
