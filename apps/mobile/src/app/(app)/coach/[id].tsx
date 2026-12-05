import { districtLabel } from '@repo/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useCoachPublic } from '@/lib/bookings-api';
import { dayLabel, groupByDay } from '@/lib/dates';
import { errorText } from '@/lib/errors';
import { currentLocale } from '@/lib/i18n';
import { Avatar, Button, FeedCard, Screen, Text, colors, spacing } from '@/ui';

/** Публичный профиль тренера: о тренере и его ближайшие тренировки. */
export default function CoachPublicScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, isLoading, error, refetch, isRefetching } = useCoachPublic(id);
  const locale = currentLocale();

  return (
    <Screen refreshing={isRefetching} onRefresh={refetch}>
      <Button variant="ghost" title={`‹ ${t('common.back')}`} onPress={() => router.back()} />
      {isLoading ? (
        <ActivityIndicator color={colors.primary} />
      ) : error ? (
        <>
          <Text variant="error">{errorText(error)}</Text>
          <Button variant="secondary" title={t('common.retry')} onPress={() => refetch()} />
        </>
      ) : !data?.profile ? (
        <Text variant="muted">{t('coachPublic.unavailable')}</Text>
      ) : (
        <>
          <View style={styles.header}>
            <Avatar url={data.profile.avatar_url} name={data.profile.first_name} size={80} />
            <View style={styles.headerText}>
              <Text variant="subtitle">
                {data.profile.first_name} {data.profile.last_name}
              </Text>
              <Text variant="muted">
                {t('coachPublic.experience', {
                  count: data.profile.experience_years,
                })}
              </Text>
            </View>
          </View>
          <View style={styles.section}>
            <Text variant="label">{t('coachPublic.districts')}</Text>
            <Text>{data.profile.districts.map((d) => districtLabel(d, locale)).join(', ')}</Text>
          </View>
          {data.profile.bio ? (
            <View style={styles.section}>
              <Text variant="label">{t('coachPublic.about')}</Text>
              <Text>{data.profile.bio}</Text>
            </View>
          ) : null}

          <Text variant="subtitle">{t('coachPublic.upcoming')}</Text>
          {data.trainings.length === 0 ? <Text variant="muted">{t('coachPublic.noTrainings')}</Text> : null}
          {groupByDay(data.trainings).map(([date, items]) => (
            <View key={date} style={styles.section}>
              <Text variant="label">{dayLabel(items[0].starts_at)}</Text>
              {items.map((training) => (
                <FeedCard
                  key={training.id}
                  training={training}
                  showCoach={false}
                  onPress={() =>
                    router.push({
                      pathname: '/training/[id]',
                      params: { id: training.id },
                    })
                  }
                />
              ))}
            </View>
          ))}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  headerText: { flex: 1, gap: spacing.xs },
  section: { gap: spacing.sm },
});
