import { TASHKENT_DISTRICTS, type Venue } from '@repo/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { errorText } from '@/lib/errors';
import { currentLocale } from '@/lib/i18n';
import { useSession } from '@/lib/session';
import { useArchiveVenue, useCreateVenue, useMyVenues, useUpdateVenue } from '@/lib/trainings-api';
import { Button, Screen, Text, VenueForm, colors, radius, spacing } from '@/ui';

/** «Мои места»: правка, удаление из списка и добавление мест тренировок. */
export default function VenuesScreen() {
  const { t } = useTranslation();
  const { profile } = useSession();
  const coachId = profile?.id ?? '';
  const venues = useMyVenues(coachId);
  const create = useCreateVenue(coachId);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!profile) return null;

  return (
    <Screen
      refreshing={venues.isRefetching}
      onRefresh={venues.refetch}
      footer={<Button variant="ghost" title={t('common.back')} onPress={() => router.back()} />}>
      <Text variant="title">{t('venues.title')}</Text>
      <Text variant="muted">{t('venues.hint')}</Text>
      {venues.isLoading ? (
        <ActivityIndicator color={colors.primary} />
      ) : venues.error ? (
        <Text variant="error">{errorText(venues.error)}</Text>
      ) : venues.data?.length ? (
        venues.data.map((venue) => <VenueRow key={venue.id} venue={venue} coachId={coachId} />)
      ) : (
        <Text variant="muted">{t('venues.empty')}</Text>
      )}
      {adding ? (
        <>
          <VenueForm
            saving={create.isPending}
            onCancel={() => setAdding(false)}
            onSave={async (input) => {
              setError(null);
              try {
                await create.mutateAsync(input);
                setAdding(false);
              } catch (e) {
                setError(errorText(e as Error));
              }
            }}
          />
          {error ? <Text variant="error">{error}</Text> : null}
        </>
      ) : (
        <Button variant="secondary" title={t('venues.add')} onPress={() => setAdding(true)} />
      )}
    </Screen>
  );
}

function VenueRow({ venue, coachId }: { venue: Venue; coachId: string }) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const update = useUpdateVenue(coachId);
  const archive = useArchiveVenue(coachId);
  const [mode, setMode] = useState<'view' | 'edit' | 'archive'>('view');
  const [error, setError] = useState<string | null>(null);
  const district = TASHKENT_DISTRICTS.find((d) => d.key === venue.district)?.[locale] ?? venue.district;

  if (mode === 'edit') {
    return (
      <View style={styles.row}>
        <VenueForm
          initial={venue}
          saving={update.isPending}
          onCancel={() => {
            setError(null);
            setMode('view');
          }}
          onSave={async (input) => {
            setError(null);
            try {
              await update.mutateAsync({ id: venue.id, input });
              setMode('view');
            } catch (e) {
              setError(errorText(e as Error));
            }
          }}
        />
        {error ? <Text variant="error">{error}</Text> : null}
      </View>
    );
  }

  return (
    <View style={[styles.row, styles.card]}>
      <Text variant="label">{venue.name}</Text>
      <Text variant="muted">
        {venue.address} · {district}
      </Text>
      {mode === 'archive' ? (
        <View style={styles.confirm}>
          <Text>{t('venues.archiveQuestion')}</Text>
          {error ? <Text variant="error">{error}</Text> : null}
          <Button
            title={t('venues.archiveConfirm')}
            loading={archive.isPending}
            onPress={async () => {
              setError(null);
              try {
                await archive.mutateAsync(venue.id);
              } catch (e) {
                setError(errorText(e as Error));
              }
            }}
          />
          <Button variant="ghost" title={t('common.back')} onPress={() => setMode('view')} />
        </View>
      ) : (
        <View style={styles.actions}>
          <Button variant="secondary" title={t('venues.edit')} onPress={() => setMode('edit')} />
          <Button variant="ghost" title={t('venues.archive')} onPress={() => setMode('archive')} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: spacing.xs },
  card: {
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  actions: { flexDirection: 'row', gap: spacing.sm, paddingTop: spacing.sm, flexWrap: 'wrap' },
  confirm: { gap: spacing.sm, paddingTop: spacing.sm },
});
