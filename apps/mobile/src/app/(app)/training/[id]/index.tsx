import { districtLabel, endTime, formatPrice, tashkentParts } from '@repo/shared';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from 'react-native';

import { dayLabel } from '@/lib/dates';
import { errorText } from '@/lib/errors';
import { currentLocale } from '@/lib/i18n';
import { useCancelTraining, useTraining, type TrainingWithVenue } from '@/lib/trainings-api';
import { Banner, Button, Chip, Screen, Text, TextField, colors, radius, spacing } from '@/ui';

export default function TrainingDetailScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: training, isLoading } = useTraining(id);

  return (
    <Screen>
      <Button variant="ghost" title={`‹ ${t('common.back')}`} onPress={() => router.back()} />
      {isLoading || !training ? <ActivityIndicator color={colors.primary} /> : <Detail training={training} />}
    </Screen>
  );
}

function mapUrl(training: TrainingWithVenue): string | null {
  const venue = training.venue;
  if (!venue) return null;
  if (venue.lat !== null && venue.lng !== null) {
    return `https://yandex.uz/maps/?pt=${venue.lng},${venue.lat}&z=17&l=map`;
  }
  return `https://yandex.uz/maps/?text=${encodeURIComponent(`Ташкент, ${venue.address}`)}`;
}

function Detail({ training }: { training: TrainingWithVenue }) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const editable = training.status === 'published' && new Date(training.starts_at) > new Date();
  const url = mapUrl(training);

  return (
    <View style={styles.wrap}>
      <Text variant="title">{training.title}</Text>
      {training.status === 'cancelled' ? (
        <Banner tone="danger">
          <Text variant="label">{t('training.status.cancelled')}</Text>
          <Text variant="muted">{t('detail.cancelledReason', { reason: training.cancel_reason ?? '' })}</Text>
        </Banner>
      ) : null}
      {training.is_hidden ? (
        <Banner tone="warning">
          <Text>{t('training.hidden')}</Text>
        </Banner>
      ) : null}

      <Row icon="calendar-outline">
        <Text>{dayLabel(training.starts_at)}</Text>
        <Text variant="muted">
          {tashkentParts(training.starts_at).time}–{endTime(training.starts_at, training.duration_min)} ·{' '}
          {t('training.minutes', { count: training.duration_min })}
        </Text>
        {training.series_id ? <Text variant="muted">{t('training.series')}</Text> : null}
      </Row>
      {training.venue ? (
        <Row icon="location-outline">
          <Text>{training.venue.name}</Text>
          <Text variant="muted">
            {training.venue.address}, {districtLabel(training.venue.district, locale)}
          </Text>
          {url ? (
            <Pressable onPress={() => Linking.openURL(url)}>
              <Text style={styles.link}>{t('venue.openMap')}</Text>
            </Pressable>
          ) : null}
        </Row>
      ) : null}
      <Row icon="football-outline">
        <Text>
          {t(`training.type.${training.type}`)} · {t(`training.level.${training.level}`)}
        </Text>
        <Text variant="muted">
          {t(`training.ageGroup.${training.age_group}`)}, {t('training.ages', { min: training.age_min, max: training.age_max })}
        </Text>
      </Row>
      <Row icon="people-outline">
        <Text>{t('training.spots', { count: training.capacity })}</Text>
      </Row>
      <Row icon="cash-outline">
        <Text>{training.price_uzs ? formatPrice(training.price_uzs, locale) : t('common.free')}</Text>
      </Row>
      {training.description ? <Text>{training.description}</Text> : null}

      <Text variant="muted">{t('detail.attendeesSoon')}</Text>

      {editable ? (
        <>
          <Button
            variant="secondary"
            title={t('detail.edit')}
            onPress={() => router.push({ pathname: '/training/[id]/edit', params: { id: training.id } })}
          />
          <CancelBlock training={training} />
        </>
      ) : null}
    </View>
  );
}

function CancelBlock({ training }: { training: TrainingWithVenue }) {
  const { t } = useTranslation();
  const cancel = useCancelTraining(training.id);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [wholeSeries, setWholeSeries] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return <Button variant="ghost" title={t('detail.cancel')} onPress={() => setOpen(true)} />;

  async function confirm() {
    setError(null);
    try {
      await cancel.mutateAsync({ reason: reason.trim(), wholeSeries });
      router.back();
    } catch (e) {
      setError(errorText(e as Error));
    }
  }

  return (
    <View style={styles.cancelBox}>
      <TextField label={t('detail.cancelReason')} value={reason} onChangeText={setReason} maxLength={200} autoFocus />
      {training.series_id ? (
        <View style={styles.chips}>
          <Chip label={t('detail.cancelSeries')} selected={wholeSeries} onPress={() => setWholeSeries((v) => !v)} />
        </View>
      ) : null}
      {error ? <Text variant="error">{error}</Text> : null}
      <Button title={t('detail.cancelConfirm')} onPress={confirm} loading={cancel.isPending} disabled={!reason.trim()} />
      <Button variant="ghost" title={t('common.back')} onPress={() => setOpen(false)} />
    </View>
  );
}

function Row({ icon, children }: { icon: keyof typeof Ionicons.glyphMap; children: React.ReactNode }) {
  return (
    <View style={styles.row}>
      <Ionicons name={icon} size={22} color={colors.primary} />
      <View style={styles.rowBody}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  rowBody: { flex: 1, gap: 2 },
  link: { color: colors.primary, fontWeight: '600', marginTop: 2 },
  cancelBox: { gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.dangerSoft },
  chips: { flexDirection: 'row' },
});
