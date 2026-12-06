import { TASHKENT_DISTRICTS, venueSchema, type Venue, type VenueInput } from '@repo/shared';
import * as Location from 'expo-location';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { currentLocale } from '@/lib/i18n';

import { Button } from './Button';
import { ChoiceRow } from './ChoiceRow';
import { Text } from './Text';
import { TextField } from './TextField';
import { colors, radius, spacing } from './theme';

type Props = {
  onSave: (venue: VenueInput) => Promise<void>;
  saving: boolean;
  /** Правка существующего места. Без него форма добавляет новое. */
  initial?: Venue;
  onCancel?: () => void;
};

/** Добавление или правка места тренировки. */
export function VenueForm({ onSave, saving, initial, onCancel }: Props) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const [name, setName] = useState(initial?.name ?? '');
  const [address, setAddress] = useState(initial?.address ?? '');
  const [district, setDistrict] = useState<string | null>(initial?.district ?? null);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    initial?.lat != null && initial?.lng != null ? { lat: initial.lat, lng: initial.lng } : null,
  );
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function locate() {
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setError(t('venue.locationDenied'));
        return;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setCoords({ lat: position.coords.latitude, lng: position.coords.longitude });
      setError(null);
    } catch {
      setError(t('venue.locationDenied'));
    } finally {
      setLocating(false);
    }
  }

  async function save() {
    const parsed = venueSchema.safeParse({
      name,
      address,
      district: district ?? '',
      lat: coords?.lat ?? null,
      lng: coords?.lng ?? null,
    });
    if (!parsed.success) {
      setError(t('venue.invalid'));
      return;
    }
    setError(null);
    await onSave(parsed.data);
  }

  return (
    <View style={styles.box}>
      <TextField label={t('venue.name')} placeholder={t('venue.namePlaceholder')} value={name} onChangeText={setName} maxLength={80} />
      <TextField
        label={t('venue.address')}
        placeholder={t('venue.addressPlaceholder')}
        value={address}
        onChangeText={setAddress}
        maxLength={200}
      />
      <ChoiceRow
        label={t('venue.district')}
        options={TASHKENT_DISTRICTS.map((d) => ({ value: d.key as string, label: d[locale] }))}
        value={district}
        onChange={setDistrict}
      />
      <Button
        variant="ghost"
        title={coords ? `✓ ${t('venue.locationSet')}` : t('venue.useLocation')}
        onPress={locate}
        loading={locating}
      />
      {error ? <Text variant="error">{error}</Text> : null}
      <Button variant="secondary" title={t('venue.save')} onPress={save} loading={saving} />
      {onCancel ? <Button variant="ghost" title={t('common.back')} onPress={onCancel} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
});
