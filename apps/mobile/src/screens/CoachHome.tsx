import { router, useFocusEffect } from 'expo-router';
import { hasEnded } from '@repo/shared';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { dayLabel, groupByDay } from '@/lib/dates';
import { useSession } from '@/lib/session';
import { useMyPastTrainings, useMyTrainings } from '@/lib/trainings-api';
import { Banner, Button, ChoiceRow, Screen, SupportButton, Text, TrainingCard, colors, spacing } from '@/ui';

export function CoachHome() {
  const { t } = useTranslation();
  const { profile, coachProfile, refreshProfile } = useSession();

  // Тренер может ждать одобрения: обновляем статус при каждом открытии экрана.
  useFocusEffect(
    useCallback(() => {
      if (profile?.role === 'coach' && coachProfile?.status !== 'approved') refreshProfile();
    }, [profile?.role, coachProfile?.status, refreshProfile]),
  );

  if (!profile || !coachProfile) return null;

  return (
    <Screen>
      <Text variant="title">{t('schedule.title')}</Text>
      {coachProfile.status === 'approved' ? (
        <CoachSchedule coachId={profile.id} />
      ) : (
        <CoachStatus status={coachProfile.status} reason={coachProfile.reject_reason} />
      )}
    </Screen>
  );
}

type ScheduleTab = 'upcoming' | 'past';

function CoachSchedule({ coachId }: { coachId: string }) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<ScheduleTab>('upcoming');
  const upcoming = useMyTrainings(coachId);
  const past = useMyPastTrainings(coachId, tab === 'past');
  const query = tab === 'upcoming' ? upcoming : past;
  const { refetch } = query;

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch]),
  );

  // В «Предстоящих» и идущие сейчас, в «Прошедших» только закончившиеся.
  const items = (query.data ?? []).filter((training) =>
    tab === 'upcoming'
      ? !hasEnded(training.starts_at, training.duration_min)
      : hasEnded(training.starts_at, training.duration_min),
  );

  return (
    <View style={styles.list}>
      <ChoiceRow<ScheduleTab>
        options={[
          { value: 'upcoming', label: t('schedule.upcoming') },
          { value: 'past', label: t('schedule.past') },
        ]}
        value={tab}
        onChange={setTab}
      />
      {query.isLoading ? (
        <ActivityIndicator color={colors.primary} />
      ) : !items.length ? (
        <View style={styles.empty}>
          <Text variant="muted">{tab === 'upcoming' ? t('schedule.empty') : t('schedule.emptyPast')}</Text>
          {tab === 'upcoming' ? (
            <Button title={t('schedule.create')} onPress={() => router.navigate('/create')} />
          ) : null}
        </View>
      ) : (
        groupByDay(items).map(([date, group]) => (
          <View key={date} style={styles.group}>
            <Text variant="label">{dayLabel(group[0].starts_at)}</Text>
            {group.map((training) => (
              <TrainingCard
                key={training.id}
                training={training}
                past={tab === 'past'}
                onPress={() => router.push({ pathname: '/training/[id]', params: { id: training.id } })}
              />
            ))}
          </View>
        ))
      )}
    </View>
  );
}

function CoachStatus({ status, reason }: { status: string; reason: string | null }) {
  const { t } = useTranslation();
  if (status === 'rejected') {
    return (
      <Banner tone="danger">
        <Text variant="label">{t('home.coachRejected')}</Text>
        <Text variant="muted">{t('home.coachRejectedHint', { reason: reason ?? '' })}</Text>
        <Button variant="secondary" title={t('profile.editCoach')} onPress={() => router.push('/coach-edit')} />
        <SupportButton />
      </Banner>
    );
  }
  return (
    <Banner tone="warning">
      <Text variant="label">{t('home.coachPending')}</Text>
      <Text variant="muted">{t('home.coachPendingHint')}</Text>
    </Banner>
  );
}

const styles = StyleSheet.create({
  empty: { gap: spacing.md, paddingVertical: spacing.lg },
  list: { gap: spacing.lg },
  group: { gap: spacing.sm },
});
