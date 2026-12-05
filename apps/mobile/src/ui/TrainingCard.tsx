import { attendanceState, endTime, formatPrice, tashkentParts } from '@repo/shared';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { currentLocale } from '@/lib/i18n';
import type { TrainingWithVenue } from '@/lib/trainings-api';

import { Badge } from './Badge';
import { Text } from './Text';
import { colors, radius, spacing } from './theme';

type Props = {
  training: TrainingWithVenue;
  onPress: () => void;
  /** Прошедшая: вместо мест показываем, сколько записей еще не отмечено. */
  past?: boolean;
};

export function TrainingCard({ training, onPress, past = false }: Props) {
  const { t } = useTranslation();
  const cancelled = training.status === 'cancelled';
  // После тренировки booked_count = записи без отметки «пришел / не пришел».
  const unmarked =
    past && !cancelled && attendanceState(training.starts_at, training.duration_min) === 'open'
      ? (training.booked_count ?? 0)
      : 0;
  const start = tashkentParts(training.starts_at).time;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.card, cancelled && styles.cancelled, pressed && styles.pressed]}>
      <View style={styles.time}>
        <Text style={styles.timeText}>{start}</Text>
        <Text variant="muted">{endTime(training.starts_at, training.duration_min)}</Text>
      </View>
      <View style={styles.body}>
        <Text variant="label" style={cancelled && styles.strike} numberOfLines={2}>
          {training.title}
        </Text>
        <Text variant="muted" numberOfLines={1}>
          {training.venue?.name ?? ''}
        </Text>
        <View style={styles.meta}>
          {past ? null : (
            <Meta
              icon="people-outline"
              text={
                training.booked_count == null
                  ? t('training.spots', { count: training.capacity })
                  : t('training.booked', { booked: training.booked_count, capacity: training.capacity })
              }
            />
          )}
          <Meta
            icon="cash-outline"
            text={training.price_uzs ? formatPrice(training.price_uzs, currentLocale()) : t('common.free')}
          />
          {training.series_id ? <Meta icon="repeat-outline" text="" /> : null}
        </View>
        {cancelled ? <Text variant="error">{t('training.status.cancelled')}</Text> : null}
        {unmarked ? <Badge tone="warning" label={t('schedule.unmarked', { count: unmarked })} /> : null}
        {training.is_hidden ? <Text variant="error">{t('training.hidden')}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

function Meta({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  return (
    <View style={styles.metaItem}>
      <Ionicons name={icon} size={14} color={colors.textMuted} />
      {text ? <Text variant="muted">{text}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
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
  cancelled: { opacity: 0.6 },
  pressed: { backgroundColor: colors.surface },
  time: { alignItems: 'center', width: 52 },
  timeText: { fontSize: 18, fontWeight: '700' },
  body: { flex: 1, gap: 2 },
  strike: { textDecorationLine: 'line-through' },
  meta: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xs },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
