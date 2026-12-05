import { districtLabel, endTime, formatPrice, tashkentParts, type Training } from '@repo/shared';
import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { dayLabel } from '@/lib/dates';
import { currentLocale } from '@/lib/i18n';

import { Text } from './Text';
import { colors, spacing } from './theme';

export type InfoVenue = {
  name: string;
  address: string;
  district: string;
  lat: number | null;
  lng: number | null;
};

export type TrainingInfoData = Pick<
  Training,
  | 'starts_at'
  | 'duration_min'
  | 'series_id'
  | 'type'
  | 'level'
  | 'age_group'
  | 'age_min'
  | 'age_max'
  | 'price_uzs'
  | 'description'
> & { venue: InfoVenue | null };

function mapUrl(venue: InfoVenue): string {
  if (venue.lat !== null && venue.lng !== null) {
    return `https://yandex.uz/maps/?pt=${venue.lng},${venue.lat}&z=17&l=map`;
  }
  return `https://yandex.uz/maps/?text=${encodeURIComponent(`Ташкент, ${venue.address}`)}`;
}

/** Общие строки карточки тренировки: время, место, формат, места, цена, описание. */
export function TrainingInfo({ training, spots }: { training: TrainingInfoData; spots: ReactNode }) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const venue = training.venue;

  return (
    <>
      <InfoRow icon="calendar-outline">
        <Text>{dayLabel(training.starts_at)}</Text>
        <Text variant="muted">
          {tashkentParts(training.starts_at).time}–{endTime(training.starts_at, training.duration_min)} ·{' '}
          {t('training.minutes', { count: training.duration_min })}
        </Text>
        {training.series_id ? <Text variant="muted">{t('training.series')}</Text> : null}
      </InfoRow>
      {venue ? (
        <InfoRow icon="location-outline">
          <Text>{venue.name}</Text>
          <Text variant="muted">
            {venue.address}, {districtLabel(venue.district, locale)}
          </Text>
          <Pressable onPress={() => Linking.openURL(mapUrl(venue))}>
            <Text style={styles.link}>{t('venue.openMap')}</Text>
          </Pressable>
        </InfoRow>
      ) : null}
      <InfoRow icon="football-outline">
        <Text>
          {t(`training.type.${training.type}`)} · {t(`training.level.${training.level}`)}
        </Text>
        <Text variant="muted">
          {t(`training.ageGroup.${training.age_group}`)},{' '}
          {t('training.ages', { min: training.age_min, max: training.age_max })}
        </Text>
      </InfoRow>
      <InfoRow icon="people-outline">{spots}</InfoRow>
      <InfoRow icon="cash-outline">
        <Text>{training.price_uzs ? formatPrice(training.price_uzs, locale) : t('common.free')}</Text>
        <Text variant="muted">{t('booking.payOnSite')}</Text>
      </InfoRow>
      {training.description ? <Text>{training.description}</Text> : null}
    </>
  );
}

export function InfoRow({ icon, children }: { icon: keyof typeof Ionicons.glyphMap; children: ReactNode }) {
  return (
    <View style={styles.row}>
      <Ionicons name={icon} size={22} color={colors.primary} />
      <View style={styles.rowBody}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  rowBody: { flex: 1, gap: 2 },
  link: { color: colors.primary, fontWeight: '600', marginTop: 2 },
});
