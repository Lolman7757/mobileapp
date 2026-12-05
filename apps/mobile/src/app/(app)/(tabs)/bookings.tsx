import { splitMyBookings } from '@repo/shared';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useMyBookings } from '@/lib/bookings-api';
import { errorText } from '@/lib/errors';
import { BookingCard, Button, ChoiceRow, Screen, Text, colors, spacing } from '@/ui';

type Tab = 'upcoming' | 'past';

/** «Мои записи»: предстоящие и прошедшие. */
export default function MyBookingsScreen() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>('upcoming');
  const { data, isLoading, error, refetch, isRefetching } = useMyBookings();

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch]),
  );

  const { upcoming, past } = useMemo(() => splitMyBookings(data ?? []), [data]);
  const items = tab === 'upcoming' ? upcoming : past;

  return (
    <Screen refreshing={isRefetching} onRefresh={refetch}>
      <Text variant="title">{t('myBookings.title')}</Text>
      <ChoiceRow<Tab>
        options={[
          { value: 'upcoming', label: t('myBookings.upcoming') },
          { value: 'past', label: t('myBookings.past') },
        ]}
        value={tab}
        onChange={setTab}
      />
      {isLoading ? (
        <ActivityIndicator color={colors.primary} />
      ) : error ? (
        <View style={styles.empty}>
          <Text variant="error">{errorText(error)}</Text>
          <Button variant="secondary" title={t('common.retry')} onPress={() => refetch()} />
        </View>
      ) : items.length === 0 ? (
        <View style={styles.empty}>
          <Text variant="muted">{tab === 'upcoming' ? t('myBookings.emptyUpcoming') : t('myBookings.emptyPast')}</Text>
          {tab === 'upcoming' ? <Button title={t('myBookings.find')} onPress={() => router.navigate('/')} /> : null}
        </View>
      ) : (
        <View style={styles.list}>
          {items.map((booking) => (
            <BookingCard
              key={booking.booking_id}
              booking={booking}
              onPress={() =>
                router.push({
                  pathname: '/training/[id]',
                  params: { id: booking.training_id },
                })
              }
            />
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  empty: { gap: spacing.md, paddingVertical: spacing.lg },
  list: { gap: spacing.sm },
});
