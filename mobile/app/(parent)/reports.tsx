/**
 * Reports screen — weekly and all-time summary per child profile.
 */
import {
  View, Text, StyleSheet, ScrollView, Pressable,
  ActivityIndicator, RefreshControl,
} from 'react-native';
import { useState } from 'react';
import { useProfiles, useWeeklyReport, useAllTimeSummary } from '@/api';
import { useAuthStore } from '@/store/authStore';
import { Colors, Spacing, Typography, responsive } from '@/theme';

function formatSeconds(s: number): string {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function getIsoWeek(offset = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offset * 7);
  const jan4 = new Date(d.getFullYear(), 0, 4);
  const week = Math.ceil(((d.getTime() - jan4.getTime()) / 86400000 + jan4.getDay() + 1) / 7);
  return `${d.getFullYear()}-W${String(week).padStart(2, '0')}`;
}

const TREND_EMOJI: Record<string, string> = { improving: '📈', stable: '➡️', worsening: '📉' };

function ComplianceRing({ score }: { score: number }) {
  const color = score >= 80 ? Colors.success[500] : score >= 60 ? Colors.warning[500] : Colors.danger[500];
  return (
    <View style={[ringStyles.container, { borderColor: color }]}>
      <Text style={[ringStyles.score, { color }]}>{score}</Text>
      <Text style={ringStyles.label}>/ 100</Text>
    </View>
  );
}

const ringStyles = StyleSheet.create({
  container: {
    width: 84,
    height: 84,
    borderRadius: 42,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  score: { ...Typography.h2, lineHeight: 28 },
  label: { ...Typography.caption, color: Colors.text.tertiary },
});

function WeeklyCard({ profileId, tier }: { profileId: string; tier: 'free' | 'premium' }) {
  const [weekOffset, setWeekOffset] = useState(0);
  const week = getIsoWeek(weekOffset);
  const { data, isLoading } = useWeeklyReport(profileId, week);

  const canGoBack = tier === 'premium';

  return (
    <View style={cardStyles.card}>
      <View style={cardStyles.weekNav}>
        <Pressable
          onPress={() => canGoBack && setWeekOffset((o) => o - 1)}
          disabled={!canGoBack}
          hitSlop={8}
        >
          <Text style={[cardStyles.navArrow, !canGoBack && cardStyles.navDisabled]}>‹</Text>
        </Pressable>
        <Text style={cardStyles.weekLabel}>
          {weekOffset === 0 ? 'This week' : weekOffset === -1 ? 'Last week' : week}
        </Text>
        <Pressable
          onPress={() => weekOffset < 0 && setWeekOffset((o) => o + 1)}
          disabled={weekOffset >= 0}
          hitSlop={8}
        >
          <Text style={[cardStyles.navArrow, weekOffset >= 0 && cardStyles.navDisabled]}>›</Text>
        </Pressable>
      </View>

      {isLoading ? (
        <ActivityIndicator color={Colors.primary[400]} />
      ) : !data ? (
        <Text style={cardStyles.noData}>No sessions recorded this week.</Text>
      ) : (
        <>
          <View style={cardStyles.topRow}>
            <ComplianceRing score={data.compliance_score} />
            <View style={cardStyles.summaryStats}>
              <StatRow label="Watch time" value={formatSeconds(data.total_watch_time_s)} />
              <StatRow label="Distance alerts" value={String(data.total_distance_violations)} />
              <StatRow label="Eating alerts" value={String(data.total_eating_violations)} />
              <StatRow label="Trend" value={`${TREND_EMOJI[data.trend] ?? ''} ${data.trend}`} />
            </View>
          </View>

          {/* Daily breakdown */}
          {data.daily_breakdown.length > 0 ? (
            <View style={cardStyles.breakdown}>
              <Text style={cardStyles.breakdownTitle}>Daily breakdown</Text>
              {data.daily_breakdown.map((day) => (
                <View key={day.date} style={cardStyles.dayRow}>
                  <Text style={cardStyles.dayDate}>{day.date}</Text>
                  <Text style={cardStyles.dayViolations}>
                    {day.violations} alert{day.violations !== 1 ? 's' : ''}
                  </Text>
                  <Text style={cardStyles.dayWatch}>{formatSeconds(day.watch_s)}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </>
      )}

      {tier === 'free' && weekOffset < 0 ? (
        <View style={cardStyles.premiumGate}>
          <Text style={cardStyles.premiumText}>Upgrade to Premium to view past weeks.</Text>
        </View>
      ) : null}
    </View>
  );
}

function StatRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={statStyles.row}>
      <Text style={statStyles.label}>{label}</Text>
      <Text style={statStyles.value}>{value}</Text>
    </View>
  );
}

const statStyles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { ...Typography.bodySm, color: Colors.text.tertiary },
  value: { ...Typography.label, color: Colors.text.primary },
});

const cardStyles = StyleSheet.create({
  card: {
    backgroundColor: Colors.background.secondary,
    borderRadius: Spacing.radius.lg,
    padding: Spacing[5],
    gap: Spacing[5],
    borderWidth: 1,
    borderColor: Colors.neutral[800],
  },
  weekNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  weekLabel: { ...Typography.label, color: Colors.text.primary },
  navArrow: { fontSize: 24, color: Colors.primary[400] },
  navDisabled: { color: Colors.neutral[700] },
  noData: { ...Typography.body, color: Colors.text.tertiary, textAlign: 'center', paddingVertical: Spacing[4] },
  topRow: { flexDirection: 'row', gap: Spacing[5], alignItems: 'flex-start' },
  summaryStats: { flex: 1, gap: Spacing[3] },
  breakdown: { gap: Spacing[3], borderTopWidth: 1, borderTopColor: Colors.neutral[800], paddingTop: Spacing[4] },
  breakdownTitle: { ...Typography.labelSm, color: Colors.text.tertiary },
  dayRow: { flexDirection: 'row', justifyContent: 'space-between' },
  dayDate: { ...Typography.bodySm, color: Colors.text.secondary, flex: 1 },
  dayViolations: { ...Typography.bodySm, color: Colors.warning[400], flex: 1, textAlign: 'center' },
  dayWatch: { ...Typography.bodySm, color: Colors.text.tertiary, flex: 1, textAlign: 'right' },
  premiumGate: {
    backgroundColor: Colors.premium[900] + '55',
    borderRadius: Spacing.radius.md,
    padding: Spacing[3],
    borderWidth: 1,
    borderColor: Colors.premium[700],
  },
  premiumText: { ...Typography.bodySm, color: Colors.premium[300], textAlign: 'center' },
});

export default function ReportsScreen() {
  const tier = useAuthStore((s) => s.tier);
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);
  const { data: profiles, isLoading, refetch, isRefetching } = useProfiles();

  const activeId = selectedProfileId ?? profiles?.[0]?.id ?? null;
  const { data: summary } = useAllTimeSummary(activeId ?? '');

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={Colors.primary[400]} />}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={styles.heading}>Reports</Text>
      </View>

      {isLoading ? (
        <ActivityIndicator color={Colors.primary[400]} style={{ marginTop: Spacing[8] }} />
      ) : !profiles || profiles.length === 0 ? (
        <Text style={styles.noProfilesText}>Add a child profile to see reports.</Text>
      ) : (
        <View style={[styles.body, { maxWidth: responsive.maxContentWidth }]}>
          {/* Profile picker */}
          {profiles.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.profilePicker}>
              {profiles.map((p) => (
                <Pressable
                  key={p.id}
                  onPress={() => setSelectedProfileId(p.id)}
                  style={[styles.pickerChip, activeId === p.id && styles.pickerChipActive]}
                >
                  <Text style={[styles.pickerText, activeId === p.id && styles.pickerTextActive]}>
                    {p.name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          ) : null}

          {/* All-time summary */}
          {summary ? (
            <View style={styles.allTimeCard}>
              <Text style={styles.sectionTitle}>All time</Text>
              <View style={styles.allTimeGrid}>
                <AllTimeStat label="Sessions" value={String(summary.total_sessions)} />
                <AllTimeStat label="Watch time" value={formatSeconds(summary.total_watch_time_s)} />
                <AllTimeStat label="Avg compliance" value={`${summary.avg_compliance_score}%`} />
                <AllTimeStat label="Distance alerts" value={String(summary.total_distance_violations)} />
              </View>
            </View>
          ) : null}

          {/* Weekly report */}
          {activeId ? (
            <>
              <Text style={styles.sectionTitle}>Weekly</Text>
              <WeeklyCard profileId={activeId} tier={tier} />
            </>
          ) : null}
        </View>
      )}
    </ScrollView>
  );
}

function AllTimeStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={atStyles.cell}>
      <Text style={atStyles.value}>{value}</Text>
      <Text style={atStyles.label}>{label}</Text>
    </View>
  );
}

const atStyles = StyleSheet.create({
  cell: { flex: 1, alignItems: 'center', gap: Spacing[1] },
  value: { ...Typography.h3, color: Colors.text.primary },
  label: { ...Typography.caption, color: Colors.text.tertiary, textAlign: 'center' },
});

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: Colors.background.primary },
  content: { flexGrow: 1, paddingBottom: Spacing[10] },
  header: {
    paddingTop: 56,
    paddingBottom: Spacing[6],
    paddingHorizontal: responsive.screenPadding,
  },
  heading: { ...Typography.h1, color: Colors.text.primary },
  noProfilesText: {
    ...Typography.bodyLg,
    color: Colors.text.tertiary,
    textAlign: 'center',
    marginTop: Spacing[12],
    paddingHorizontal: responsive.screenPadding,
  },
  body: {
    alignSelf: 'center',
    width: '100%',
    paddingHorizontal: responsive.screenPadding,
    gap: Spacing[5],
  },
  profilePicker: { gap: Spacing[3], paddingBottom: Spacing[2] },
  pickerChip: {
    paddingVertical: Spacing[2],
    paddingHorizontal: Spacing[4],
    borderRadius: Spacing.radius.full,
    borderWidth: 1.5,
    borderColor: Colors.neutral[700],
    backgroundColor: Colors.background.secondary,
  },
  pickerChipActive: { borderColor: Colors.primary[500], backgroundColor: Colors.primary[900] + '80' },
  pickerText: { ...Typography.label, color: Colors.text.secondary },
  pickerTextActive: { color: Colors.primary[300] },
  sectionTitle: { ...Typography.h4, color: Colors.text.primary },
  allTimeCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: Spacing.radius.lg,
    padding: Spacing[5],
    gap: Spacing[4],
    borderWidth: 1,
    borderColor: Colors.neutral[800],
  },
  allTimeGrid: { flexDirection: 'row', justifyContent: 'space-between' },
});
