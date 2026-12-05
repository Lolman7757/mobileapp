import { tashkentParts } from '@repo/shared';
import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { dayLabel } from '@/lib/dates';
import { useSession } from '@/lib/session';
import { useMyTrainings, type TrainingWithVenue } from '@/lib/trainings-api';
import { Banner, Button, Screen, Text, TrainingCard, colors, spacing } from '@/ui';

export default function HomeScreen() {
  const { t } = useTranslation();
  const { profile, coachProfile, refreshProfile } = useSession();

  // Тренер может ждать одобрения: обновляем статус при каждом открытии экрана.
  useFocusEffect(
    useCallback(() => {
      if (profile?.role === 'coach' && coachProfile?.status !== 'approved') refreshProfile();
    }, [profile?.role, coachProfile?.status, refreshProfile]),
  );

  if (profile?.role !== 'coach' || !coachProfile) {
    return (
      <Screen>
        <Text variant="title">{t('home.greeting', { name: profile?.first_name ?? '' })}</Text>
        <Text variant="muted">{t('home.clientSoon')}</Text>
      </Screen>
    );
  }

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

function CoachSchedule({ coachId }: { coachId: string }) {
  const { t } = useTranslation();
  const { data, isLoading, refetch } = useMyTrainings(coachId);

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch]),
  );

  if (isLoading) return <ActivityIndicator color={colors.primary} />;
  if (!data?.length) {
    return (
      <View style={styles.empty}>
        <Text variant="muted">{t('schedule.empty')}</Text>
        <Button title={t('schedule.create')} onPress={() => router.navigate('/create')} />
      </View>
    );
  }

  // Группируем по дню (время Ташкента).
  const groups = new Map<string, TrainingWithVenue[]>();
  for (const training of data) {
    const date = tashkentParts(training.starts_at).date;
    groups.set(date, [...(groups.get(date) ?? []), training]);
  }

  return (
    <View style={styles.list}>
      {[...groups.entries()].map(([date, items]) => (
        <View key={date} style={styles.group}>
          <Text variant="label">
            {dayLabel(items[0].starts_at)}
          </Text>
          {items.map((training) => (
            <TrainingCard
              key={training.id}
              training={training}
              onPress={() => router.push({ pathname: '/training/[id]', params: { id: training.id } })}
            />
          ))}
        </View>
      ))}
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
