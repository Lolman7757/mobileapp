import { districtLabel, endTime, formatPrice, tashkentParts, type FeedTraining } from '@repo/shared';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { currentLocale } from '@/lib/i18n';

import { Badge } from './Badge';
import { Text } from './Text';
import { colors, radius, spacing } from './theme';

/** Карточка тренировки в ленте клиента и в профиле тренера. */
export function FeedCard({
  training,
  onPress,
  showCoach = true,
}: {
  training: FeedTraining;
  onPress: () => void;
  showCoach?: boolean;
}) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const full = training.spots_left <= 0;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.time}>
        <Text style={styles.timeText}>{tashkentParts(training.starts_at).time}</Text>
        <Text variant="muted">{endTime(training.starts_at, training.duration_min)}</Text>
      </View>
      <View style={styles.body}>
        <Text variant="label" numberOfLines={2}>
          {training.title}
        </Text>
        {showCoach ? (
          <Text variant="muted" numberOfLines={1}>
            {training.coach_first_name} {training.coach_last_name}
          </Text>
        ) : null}
        <Text variant="muted" numberOfLines={1}>
          {training.venue_name} · {districtLabel(training.venue_district, locale)}
        </Text>
        <View style={styles.meta}>
          <Meta
            icon="people-outline"
            text={full ? t('feed.full') : t('feed.spotsLeft', { count: training.spots_left })}
            danger={full}
          />
          <Meta
            icon="cash-outline"
            text={training.price_uzs ? formatPrice(training.price_uzs, locale) : t('common.free')}
          />
          <Meta icon="stats-chart-outline" text={t(`training.level.${training.level}`)} />
        </View>
        {training.my_booking_id ? <Badge tone="success" label={t('booking.booked')} /> : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

function Meta({ icon, text, danger }: { icon: keyof typeof Ionicons.glyphMap; text: string; danger?: boolean }) {
  const color = danger ? colors.danger : colors.textMuted;
  return (
    <View style={styles.metaItem}>
      <Ionicons name={icon} size={14} color={color} />
      <Text variant="muted" style={danger && { color }}>
        {text}
      </Text>
    </View>
  );
}

export const cardStyles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  pressed: { backgroundColor: colors.surface },
});

const styles = StyleSheet.create({
  ...cardStyles,
  time: { alignItems: 'center', width: 52 },
  timeText: { fontSize: 18, fontWeight: '700' },
  body: { flex: 1, gap: 2 },
  meta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: spacing.md,
    rowGap: 2,
    marginTop: spacing.xs,
  },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
