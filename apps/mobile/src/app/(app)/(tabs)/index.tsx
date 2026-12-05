import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { useSession } from '@/lib/session';
import { Banner, Screen, Text } from '@/ui';

export default function HomeScreen() {
  const { t } = useTranslation();
  const { profile, coachProfile, refreshProfile } = useSession();

  // Тренер может ждать одобрения: обновляем статус при каждом открытии экрана.
  useFocusEffect(
    useCallback(() => {
      if (profile?.role === 'coach') refreshProfile();
    }, [profile?.role, refreshProfile]),
  );

  return (
    <Screen>
      <Text variant="title">{t('home.greeting', { name: profile?.first_name ?? '' })}</Text>
      {profile?.role === 'coach' && coachProfile ? (
        <CoachStatus status={coachProfile.status} reason={coachProfile.reject_reason} />
      ) : (
        <Text variant="muted">{t('home.clientSoon')}</Text>
      )}
    </Screen>
  );
}

function CoachStatus({ status, reason }: { status: string; reason: string | null }) {
  const { t } = useTranslation();
  if (status === 'approved') {
    return (
      <Banner tone="info">
        <Text variant="label">{t('home.coachApproved')}</Text>
        <Text variant="muted">{t('home.coachApprovedHint')}</Text>
      </Banner>
    );
  }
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
