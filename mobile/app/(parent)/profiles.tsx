/**
 * Child profiles management screen.
 * List, create, edit, delete child profiles.
 */
import {
  View, Text, StyleSheet, ScrollView, Pressable,
  Modal, Alert, ActivityIndicator, Switch, RefreshControl,
} from 'react-native';
import { useState } from 'react';
import {
  useProfiles, useCreateProfile, useUpdateProfile, useDeleteProfile,
} from '@/api';
import { useAuthStore } from '@/store/authStore';
import { Colors, Spacing, Typography, responsive } from '@/theme';
import { Button, TextInput } from '@/components/ui';

type AgeGroup = 'toddler' | 'child' | 'preteen';
type Sensitivity = 'low' | 'medium' | 'high';

interface ProfileForm {
  name: string;
  age_group: AgeGroup;
  distance_threshold_cm: number;
  eating_detection: boolean;
  sensitivity: Sensitivity;
}

const DEFAULT_FORM: ProfileForm = {
  name: '',
  age_group: 'child',
  distance_threshold_cm: 100,
  eating_detection: false,
  sensitivity: 'medium',
};

const AGE_GROUPS: AgeGroup[] = ['toddler', 'child', 'preteen'];
const SENSITIVITIES: Sensitivity[] = ['low', 'medium', 'high'];

export default function ProfilesScreen() {
  const tier = useAuthStore((s) => s.tier);
  const [modalVisible, setModalVisible] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<ProfileForm>(DEFAULT_FORM);
  const [formError, setFormError] = useState('');

  const { data: profiles, isLoading, refetch, isRefetching } = useProfiles();
  const { mutate: createProfile, isPending: creating } = useCreateProfile({
    onSuccess: () => closeModal(),
    onError: (err) => setFormError(err.message ?? 'Failed to create profile'),
  });
  const { mutate: updateProfile, isPending: updating } = useUpdateProfile({
    onSuccess: () => closeModal(),
    onError: (err) => setFormError(err.message ?? 'Failed to update profile'),
  });
  const { mutate: deleteProfile } = useDeleteProfile();

  const openCreate = () => {
    setEditId(null);
    setForm(DEFAULT_FORM);
    setFormError('');
    setModalVisible(true);
  };

  const openEdit = (p: NonNullable<typeof profiles>[0]) => {
    setEditId(p.id);
    setForm({
      name: p.name,
      age_group: p.age_group as AgeGroup,
      distance_threshold_cm: p.distance_threshold_cm,
      eating_detection: p.eating_detection,
      sensitivity: p.sensitivity as Sensitivity,
    });
    setFormError('');
    setModalVisible(true);
  };

  const closeModal = () => {
    setModalVisible(false);
    setEditId(null);
  };

  const handleSave = () => {
    if (!form.name.trim()) { setFormError('Name is required'); return; }
    if (editId) {
      updateProfile({ id: editId, data: form });
    } else {
      createProfile(form);
    }
  };

  const handleDelete = (id: string, name: string) => {
    Alert.alert(
      `Delete ${name}?`,
      'All session history for this profile will also be deleted.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => deleteProfile(id) },
      ],
    );
  };

  const canAddMore = !profiles || profiles.length < (tier === 'premium' ? 5 : 1);

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={Colors.primary[400]} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.heading}>Children</Text>
          <Text style={styles.subheading}>
            {tier === 'free' ? 'Free plan: 1 profile' : 'Premium: up to 5 profiles'}
          </Text>
        </View>

        {isLoading ? (
          <ActivityIndicator color={Colors.primary[400]} style={{ marginTop: Spacing[8] }} />
        ) : (
          <View style={[styles.list, { maxWidth: responsive.maxContentWidth }]}>
            {profiles?.map((p) => (
              <View key={p.id} style={styles.profileRow}>
                <View style={styles.profileAvatar}>
                  <Text style={styles.avatarLetter}>{p.name[0]?.toUpperCase()}</Text>
                </View>
                <View style={styles.profileInfo}>
                  <Text style={styles.profileName}>{p.name}</Text>
                  <Text style={styles.profileMeta}>
                    {p.age_group} · {p.distance_threshold_cm} cm · {p.sensitivity}
                    {p.eating_detection ? ' · eating 🍎' : ''}
                  </Text>
                </View>
                <View style={styles.rowActions}>
                  <Pressable onPress={() => openEdit(p)} hitSlop={8} style={styles.editBtn}>
                    <Text style={styles.editText}>Edit</Text>
                  </Pressable>
                  <Pressable onPress={() => handleDelete(p.id, p.name)} hitSlop={8}>
                    <Text style={styles.deleteText}>Delete</Text>
                  </Pressable>
                </View>
              </View>
            ))}

            {canAddMore ? (
              <Button
                label="+ Add child profile"
                variant="secondary"
                onPress={openCreate}
                style={styles.addBtn}
              />
            ) : (
              <View style={styles.limitCard}>
                <Text style={styles.limitText}>
                  {tier === 'free'
                    ? 'Upgrade to Premium to add up to 5 child profiles.'
                    : "You've reached the maximum of 5 profiles."}
                </Text>
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {/* Create / Edit modal */}
      <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet">
        <ScrollView
          contentContainerStyle={[styles.modalContent, { maxWidth: responsive.maxContentWidth }]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{editId ? 'Edit profile' : 'Add child'}</Text>
            <Pressable onPress={closeModal} hitSlop={12}>
              <Text style={styles.modalClose}>✕</Text>
            </Pressable>
          </View>

          {formError ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{formError}</Text>
            </View>
          ) : null}

          <View style={styles.formSection}>
            <TextInput
              label="Name"
              placeholder="e.g. Sofia"
              value={form.name}
              onChangeText={(t) => setForm((f) => ({ ...f, name: t }))}
              autoCapitalize="words"
              maxLength={50}
            />
          </View>

          {/* Age group */}
          <View style={styles.formSection}>
            <Text style={styles.fieldLabel}>Age group</Text>
            <View style={styles.chipRow}>
              {AGE_GROUPS.map((ag) => (
                <Pressable
                  key={ag}
                  onPress={() => setForm((f) => ({ ...f, age_group: ag }))}
                  style={[styles.chip, form.age_group === ag && styles.chipActive]}
                >
                  <Text style={[styles.chipText, form.age_group === ag && styles.chipTextActive]}>
                    {ag.charAt(0).toUpperCase() + ag.slice(1)}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          {/* Distance threshold */}
          <View style={styles.formSection}>
            <Text style={styles.fieldLabel}>Distance threshold: {form.distance_threshold_cm} cm</Text>
            <View style={styles.stepperRow}>
              {[60, 70, 80, 90, 100, 110, 120, 130, 140, 150].map((v) => (
                <Pressable
                  key={v}
                  onPress={() => setForm((f) => ({ ...f, distance_threshold_cm: v }))}
                  style={[styles.stepChip, form.distance_threshold_cm === v && styles.chipActive]}
                >
                  <Text style={[styles.stepChipText, form.distance_threshold_cm === v && styles.chipTextActive]}>
                    {v}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          {/* Sensitivity */}
          <View style={styles.formSection}>
            <Text style={styles.fieldLabel}>Sensitivity</Text>
            <View style={styles.chipRow}>
              {SENSITIVITIES.map((s) => (
                <Pressable
                  key={s}
                  onPress={() => setForm((f) => ({ ...f, sensitivity: s }))}
                  style={[styles.chip, form.sensitivity === s && styles.chipActive]}
                >
                  <Text style={[styles.chipText, form.sensitivity === s && styles.chipTextActive]}>
                    {s.charAt(0).toUpperCase() + s.slice(1)}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          {/* Eating detection */}
          <View style={styles.formSection}>
            <View style={styles.toggleRow}>
              <View style={styles.toggleInfo}>
                <Text style={styles.toggleLabel}>Eating detection</Text>
                <Text style={styles.toggleHint}>
                  {tier === 'free' ? 'Premium feature' : 'Pause video when eating'}
                </Text>
              </View>
              <Switch
                value={form.eating_detection}
                onValueChange={(v) => {
                  if (tier === 'free') return;
                  setForm((f) => ({ ...f, eating_detection: v }));
                }}
                disabled={tier === 'free'}
                trackColor={{ false: Colors.neutral[700], true: Colors.warning[500] }}
                thumbColor="#fff"
              />
            </View>
          </View>

          <Button
            label={editId ? 'Save changes' : 'Create profile'}
            size="lg"
            loading={creating || updating}
            onPress={handleSave}
            style={styles.saveBtn}
          />
        </ScrollView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background.primary },
  content: { flexGrow: 1, paddingBottom: Spacing[10] },
  header: {
    paddingTop: 56,
    paddingBottom: Spacing[6],
    paddingHorizontal: responsive.screenPadding,
    gap: Spacing[1],
  },
  heading: { ...Typography.h1, color: Colors.text.primary },
  subheading: { ...Typography.body, color: Colors.text.secondary },
  list: {
    alignSelf: 'center',
    width: '100%',
    paddingHorizontal: responsive.screenPadding,
    gap: Spacing[4],
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.secondary,
    borderRadius: Spacing.radius.lg,
    padding: Spacing[4],
    gap: Spacing[3],
    borderWidth: 1,
    borderColor: Colors.neutral[800],
  },
  profileAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primary[800],
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: { ...Typography.h4, color: Colors.primary[300] },
  profileInfo: { flex: 1, gap: Spacing[1] },
  profileName: { ...Typography.label, color: Colors.text.primary },
  profileMeta: { ...Typography.caption, color: Colors.text.tertiary },
  rowActions: { flexDirection: 'row', gap: Spacing[4] },
  editBtn: {},
  editText: { ...Typography.body, color: Colors.primary[400] },
  deleteText: { ...Typography.body, color: Colors.danger[400] },
  addBtn: { width: '100%' },
  limitCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: Spacing.radius.md,
    padding: Spacing[4],
  },
  limitText: { ...Typography.body, color: Colors.text.tertiary, textAlign: 'center' },
  // Modal
  modalContent: {
    flexGrow: 1,
    alignSelf: 'center',
    width: '100%',
    paddingHorizontal: responsive.screenPadding,
    paddingTop: Spacing[8],
    paddingBottom: Spacing[12],
    gap: Spacing[6],
  },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalTitle: { ...Typography.h2, color: Colors.text.primary },
  modalClose: { ...Typography.h3, color: Colors.text.secondary },
  errorBanner: {
    backgroundColor: Colors.danger[900],
    borderRadius: Spacing.radius.md,
    padding: Spacing[3],
    borderLeftWidth: 3,
    borderLeftColor: Colors.danger[500],
  },
  errorText: { ...Typography.body, color: Colors.danger[300] },
  formSection: { gap: Spacing[3] },
  fieldLabel: { ...Typography.labelSm, color: Colors.text.secondary },
  chipRow: { flexDirection: 'row', gap: Spacing[3] },
  chip: {
    flex: 1,
    paddingVertical: Spacing[2],
    borderRadius: Spacing.radius.md,
    borderWidth: 1.5,
    borderColor: Colors.neutral[700],
    alignItems: 'center',
    backgroundColor: Colors.background.secondary,
  },
  chipActive: { borderColor: Colors.primary[500], backgroundColor: Colors.primary[900] + '80' },
  chipText: { ...Typography.label, color: Colors.text.secondary },
  chipTextActive: { color: Colors.primary[300] },
  stepperRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing[2] },
  stepChip: {
    paddingVertical: Spacing[1],
    paddingHorizontal: Spacing[3],
    borderRadius: Spacing.radius.sm,
    borderWidth: 1,
    borderColor: Colors.neutral[700],
    backgroundColor: Colors.background.secondary,
  },
  stepChipText: { ...Typography.labelSm, color: Colors.text.secondary },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing[4] },
  toggleInfo: { flex: 1 },
  toggleLabel: { ...Typography.label, color: Colors.text.primary },
  toggleHint: { ...Typography.caption, color: Colors.text.tertiary },
  saveBtn: { width: '100%' },
});
