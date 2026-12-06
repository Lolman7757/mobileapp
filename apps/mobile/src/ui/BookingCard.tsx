import { endTime, hasEnded, tashkentParts, type MyBooking } from '@repo/shared';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { dayLabel } from '@/lib/dates';

import { Badge, type BadgeTone } from './Badge';
import { cardStyles } from './FeedCard';
import { Text } from './Text';
import { colors, spacing } from './theme';

/** Статус записи для клиента. Отмена тренировки тренером важнее статуса записи. */
function bookingBadge(booking: MyBooking): { key: string; tone: BadgeTone } {
  if (booking.booking_status === 'cancelled_by_coach' || booking.training_status === 'cancelled') {
    return { key: 'booking.status.cancelledByCoach', tone: 'danger' };
  }
  switch (booking.booking_status) {
    case 'cancelled_by_admin':
      return { key: 'booking.status.cancelledByAdmin', tone: 'danger' };
    case 'cancelled_by_client':
      return { key: 'booking.status.cancelledByClient', tone: 'muted' };
    case 'attended':
      return { key: 'booking.status.attended', tone: 'success' };
    case 'no_show':
      return { key: 'booking.status.noShow', tone: 'warning' };
    default:
      return hasEnded(booking.starts_at, booking.duration_min)
        ? { key: 'booking.status.finished', tone: 'muted' }
        : { key: 'booking.booked', tone: 'success' };
  }
}

export function BookingCard({ booking, onPress }: { booking: MyBooking; onPress: () => void }) {
  const { t } = useTranslation();
  const badge = bookingBadge(booking);
  const inactive = badge.tone === 'danger' || booking.booking_status === 'cancelled_by_client';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [cardStyles.card, inactive && styles.inactive, pressed && cardStyles.pressed]}>
      <View style={styles.body}>
        <Text variant="muted">
          {dayLabel(booking.starts_at)}, {tashkentParts(booking.starts_at).time}–
          {endTime(booking.starts_at, booking.duration_min)}
        </Text>
        <Text variant="label" numberOfLines={2}>
          {booking.title}
        </Text>
        <Text variant="muted" numberOfLines={1}>
          {booking.coach_first_name} {booking.coach_last_name} · {booking.venue_name}
        </Text>
        <Badge tone={badge.tone} label={t(badge.key)} />
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, gap: spacing.xs },
  inactive: { opacity: 0.7 },
});
