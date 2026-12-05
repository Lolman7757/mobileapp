import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator } from 'react-native';

import { useSession } from '@/lib/session';
import { useTraining, useUpdateTraining } from '@/lib/trainings-api';
import { Banner, Button, Screen, Text, TrainingForm, colors } from '@/ui';

export default function EditTrainingScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useSession();
  const { data: training, isLoading } = useTraining(id);
  const update = useUpdateTraining(id);

  return (
    <Screen>
      <Button variant="ghost" title={`‹ ${t('common.back')}`} onPress={() => router.back()} />
      <Text variant="title">{t('form.editTitle')}</Text>
      {isLoading || !training || !profile ? (
        <ActivityIndicator color={colors.primary} />
      ) : (
        <>
          {training.booked_count ? (
            <Banner tone="warning">
              <Text>{t('form.bookedHint', { count: training.booked_count })}</Text>
            </Banner>
          ) : null}
          <TrainingForm
            coachId={profile.id}
            training={training}
            submitLabel={t('form.save')}
            submitting={update.isPending}
            onSubmit={async (input) => {
              await update.mutateAsync(input);
              router.back();
            }}
          />
        </>
      )}
    </Screen>
  );
}
