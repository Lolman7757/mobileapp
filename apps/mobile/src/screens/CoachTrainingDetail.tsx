import { formatPhone, type Attendee } from '@repo/shared';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from 'react-native';

import { useAttendees } from '@/lib/bookings-api';
import { errorText } from '@/lib/errors';
import { useCancelTraining, type TrainingWithVenue } from '@/lib/trainings-api';
import { Avatar, Banner, Button, Chip, Screen, Text, TextField, TrainingInfo, colors, radius, spacing } from '@/ui';

type Props = {
  training: TrainingWithVenue;
  refetch: () => void;
  refreshing: boolean;
};

/** Своя тренировка тренера: записавшиеся, правка, отмена. */
export function CoachTrainingDetail({ training, refetch, refreshing }: Props) {
  const { t } = useTranslation();
  const attendees = useAttendees(training.id);
  const editable = training.status === 'published' && new Date(training.starts_at) > new Date();
  const booked = training.booked_count ?? 0;

  return (
    <Screen
      refreshing={refreshing || attendees.isRefetching}
      onRefresh={() => {
        refetch();
        attendees.refetch();
      }}>
      <Button variant="ghost" title={`‹ ${t('common.back')}`} onPress={() => router.back()} />
      <View style={styles.wrap}>
        <Text variant="title">{training.title}</Text>
        {training.status === 'cancelled' ? (
          <Banner tone="danger">
            <Text variant="label">{t('training.status.cancelled')}</Text>
            <Text variant="muted">
              {t('detail.cancelledReason', {
                reason: training.cancel_reason ?? '',
              })}
            </Text>
          </Banner>
        ) : null}
        {training.is_hidden ? (
          <Banner tone="warning">
            <Text>{t('training.hidden')}</Text>
          </Banner>
        ) : null}

        <TrainingInfo
          training={training}
          spots={<Text>{t('training.booked', { booked, capacity: training.capacity })}</Text>}
        />

        <AttendeeList query={attendees} />

        {editable ? (
          <>
            <Button
              variant="secondary"
              title={t('detail.edit')}
              onPress={() =>
                router.push({
                  pathname: '/training/[id]/edit',
                  params: { id: training.id },
                })
              }
            />
            <CancelBlock training={training} />
          </>
        ) : null}
      </View>
    </Screen>
  );
}

function AttendeeList({ query }: { query: ReturnType<typeof useAttendees> }) {
  const { t } = useTranslation();
  if (query.isLoading) return <ActivityIndicator color={colors.primary} />;
  if (query.error) return <Text variant="error">{errorText(query.error)}</Text>;

  const rows = query.data ?? [];
  const active = rows.filter((a) => a.status === 'booked' || a.status === 'attended' || a.status === 'no_show');
  const cancelled = rows.filter((a) => a.status === 'cancelled_by_client').length;

  return (
    <View style={styles.attendees}>
      <Text variant="label">{t('attendees.title', { count: active.length })}</Text>
      {active.length === 0 ? <Text variant="muted">{t('attendees.empty')}</Text> : null}
      {active.map((a) => (
        <AttendeeRow key={a.booking_id} attendee={a} />
      ))}
      {cancelled ? <Text variant="muted">{t('attendees.cancelled', { count: cancelled })}</Text> : null}
      {active.length ? <Text variant="muted">{t('attendees.callHint')}</Text> : null}
    </View>
  );
}

function AttendeeRow({ attendee }: { attendee: Attendee }) {
  const name = `${attendee.first_name} ${attendee.last_name}`.trim();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => Linking.openURL(`tel:+${attendee.phone}`)}
      style={({ pressed }) => [styles.attendee, pressed && styles.pressed]}>
      <Avatar url={attendee.avatar_url} name={attendee.first_name} size={40} />
      <View style={styles.attendeeBody}>
        <Text variant="label">{name}</Text>
        <Text variant="muted">{formatPhone(attendee.phone)}</Text>
      </View>
      <Ionicons name="call-outline" size={20} color={colors.primary} />
    </Pressable>
  );
}

function CancelBlock({ training }: { training: TrainingWithVenue }) {
  const { t } = useTranslation();
  const cancel = useCancelTraining(training.id);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [wholeSeries, setWholeSeries] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return <Button variant="ghost" title={t('detail.cancel')} onPress={() => setOpen(true)} />;

  async function confirm() {
    setError(null);
    try {
      await cancel.mutateAsync({ reason: reason.trim(), wholeSeries });
      router.back();
    } catch (e) {
      setError(errorText(e as Error));
    }
  }

  return (
    <View style={styles.cancelBox}>
      {training.booked_count ? (
        <Text variant="label">{t('detail.cancelWarning', { count: training.booked_count })}</Text>
      ) : null}
      <TextField label={t('detail.cancelReason')} value={reason} onChangeText={setReason} maxLength={200} autoFocus />
      {training.series_id ? (
        <View style={styles.chips}>
          <Chip label={t('detail.cancelSeries')} selected={wholeSeries} onPress={() => setWholeSeries((v) => !v)} />
        </View>
      ) : null}
      {error ? <Text variant="error">{error}</Text> : null}
      <Button
        title={t('detail.cancelConfirm')}
        onPress={confirm}
        loading={cancel.isPending}
        disabled={!reason.trim()}
      />
      <Button variant="ghost" title={t('common.back')} onPress={() => setOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  attendees: { gap: spacing.sm, paddingTop: spacing.sm },
  attendee: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  attendeeBody: { flex: 1, gap: 2 },
  pressed: { backgroundColor: colors.surface },
  cancelBox: {
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.dangerSoft,
  },
  chips: { flexDirection: 'row' },
});
