import { canCancelBooking, formatPrice, hasEnded, hasStarted, tashkentParts, type FeedTraining } from '@repo/shared';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { useBookTraining, useCancelBooking, useCancelHours, useFeedTraining } from '@/lib/bookings-api';
import { dayLabel } from '@/lib/dates';
import { errorText } from '@/lib/errors';
import { currentLocale } from '@/lib/i18n';
import { Avatar, Banner, Button, Screen, Text, TrainingInfo, colors, radius, spacing } from '@/ui';

/** Карточка тренировки глазами клиента: информация, тренер, запись и отмена. */
export function ClientTrainingDetail({ id }: { id: string }) {
  const { t } = useTranslation();
  const { data: training, isLoading, error, refetch, isRefetching } = useFeedTraining(id);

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
      ) : !training ? (
        <Text variant="muted">{t('booking.unavailable')}</Text>
      ) : (
        <Detail training={training} />
      )}
    </Screen>
  );
}

function Detail({ training }: { training: FeedTraining }) {
  const { t } = useTranslation();
  const ended = hasEnded(training.starts_at, training.duration_min);
  // Записаться или отменить запись после начала нельзя, поэтому кнопки прячем.
  const started = hasStarted(training.starts_at);
  const cancelled = training.status === 'cancelled';

  return (
    <View style={styles.wrap}>
      <Text variant="title">{training.title}</Text>
      {cancelled ? (
        <Banner tone="danger">
          <Text variant="label">{t('booking.cancelledByCoach')}</Text>
          {training.cancel_reason ? (
            <Text variant="muted">{t('detail.cancelledReason', { reason: training.cancel_reason })}</Text>
          ) : null}
        </Banner>
      ) : ended ? (
        <Banner>
          <Text>{t('booking.finished')}</Text>
        </Banner>
      ) : started ? (
        <Banner>
          <Text>{training.my_booking_id ? t('booking.startedBooked') : t('booking.started')}</Text>
        </Banner>
      ) : null}

      <Pressable
        accessibilityRole="button"
        onPress={() =>
          router.push({
            pathname: '/coach/[id]',
            params: { id: training.coach_id },
          })
        }
        style={({ pressed }) => [styles.coach, pressed && styles.pressed]}>
        <Avatar url={training.coach_avatar_url} name={training.coach_first_name} size={44} />
        <View style={styles.coachBody}>
          <Text variant="label">
            {training.coach_first_name} {training.coach_last_name}
          </Text>
          <Text variant="muted">{t('booking.coachProfile')}</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </Pressable>

      <TrainingInfo
        training={{
          ...training,
          venue: {
            name: training.venue_name,
            address: training.venue_address,
            district: training.venue_district,
            lat: training.venue_lat,
            lng: training.venue_lng,
          },
        }}
        spots={
          training.spots_left > 0 ? (
            <Text>
              {t('booking.spotsOf', {
                left: training.spots_left,
                capacity: training.capacity,
              })}
            </Text>
          ) : (
            <Text style={styles.full}>{t('feed.full')}</Text>
          )
        }
      />

      {!cancelled && !started ? <BookingActions training={training} /> : null}
    </View>
  );
}

function BookingActions({ training }: { training: FeedTraining }) {
  const { t } = useTranslation();
  const cancelHours = useCancelHours();
  const book = useBookTraining();
  const cancel = useCancelBooking();
  const [confirming, setConfirming] = useState<'book' | 'cancel' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [justBooked, setJustBooked] = useState(false);

  async function run(action: () => Promise<unknown>, after?: () => void) {
    setError(null);
    try {
      await action();
      after?.();
    } catch (e) {
      setError(errorText(e as Error));
    } finally {
      setConfirming(null);
    }
  }

  const errorLine = error ? <Text variant="error">{error}</Text> : null;
  const deadlineHint = t('booking.cancelRule', { hours: cancelHours });

  if (training.my_booking_id) {
    const bookingId = training.my_booking_id;
    const cancellable = canCancelBooking(training.starts_at, cancelHours);
    return (
      <View style={styles.actions}>
        <Banner>
          <Text variant="label">{justBooked ? t('booking.success') : t('booking.booked')}</Text>
          <Text variant="muted">{t('booking.bookedHint')}</Text>
        </Banner>
        {errorLine}
        {!cancellable ? (
          <Text variant="muted">{t('booking.cancelClosed', { hours: cancelHours })}</Text>
        ) : confirming === 'cancel' ? (
          <View style={styles.confirmBox}>
            <Text variant="label">{t('booking.cancelQuestion')}</Text>
            <Button
              title={t('booking.cancelConfirm')}
              loading={cancel.isPending}
              onPress={() =>
                run(
                  () => cancel.mutateAsync(bookingId),
                  () => setJustBooked(false),
                )
              }
            />
            <Button variant="ghost" title={t('common.back')} onPress={() => setConfirming(null)} />
          </View>
        ) : (
          <>
            <Button variant="secondary" title={t('booking.cancel')} onPress={() => setConfirming('cancel')} />
            <Text variant="muted">{deadlineHint}</Text>
          </>
        )}
      </View>
    );
  }

  if (training.spots_left <= 0) {
    return (
      <View style={styles.actions}>
        {errorLine}
        <Button title={t('feed.full')} disabled onPress={() => {}} />
      </View>
    );
  }

  if (confirming === 'book') {
    const locale = currentLocale();
    return (
      <View style={[styles.confirmBox, styles.confirmBook]}>
        <Text variant="label">{t('booking.confirmTitle')}</Text>
        <Text>
          {dayLabel(training.starts_at)}, {tashkentParts(training.starts_at).time} · {training.venue_name}
        </Text>
        <Text>
          {training.price_uzs
            ? t('booking.confirmPrice', {
                price: formatPrice(training.price_uzs, locale),
              })
            : t('common.free')}
        </Text>
        <Text variant="muted">{deadlineHint}</Text>
        {errorLine}
        <Button
          title={t('booking.confirm')}
          loading={book.isPending}
          onPress={() =>
            run(
              () => book.mutateAsync(training.id),
              () => setJustBooked(true),
            )
          }
        />
        <Button variant="ghost" title={t('common.back')} onPress={() => setConfirming(null)} />
      </View>
    );
  }

  return (
    <View style={styles.actions}>
      {errorLine}
      <Button title={t('booking.book')} onPress={() => setConfirming('book')} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  coach: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  coachBody: { flex: 1, gap: 2 },
  pressed: { opacity: 0.8 },
  full: { color: colors.danger, fontWeight: '600' },
  actions: { gap: spacing.sm, paddingTop: spacing.sm },
  confirmBox: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  confirmBook: { backgroundColor: colors.primarySoft },
});
