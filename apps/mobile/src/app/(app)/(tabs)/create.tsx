import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';

import { useSession } from '@/lib/session';
import { useCreateTraining } from '@/lib/trainings-api';
import { Banner, Screen, Text, TrainingForm } from '@/ui';

export default function CreateTrainingScreen() {
  const { t } = useTranslation();
  const { profile, coachProfile } = useSession();
  const create = useCreateTraining();
  // Новый ключ сбрасывает форму после публикации.
  const [formKey, setFormKey] = useState(0);

  if (!profile || coachProfile?.status !== 'approved') {
    return (
      <Screen>
        <Text variant="title">{t('form.createTitle')}</Text>
        <Banner tone="warning">
          <Text>{t('schedule.notApproved')}</Text>
        </Banner>
      </Screen>
    );
  }

  return (
    <Screen>
      <Text variant="title">{t('form.createTitle')}</Text>
      <TrainingForm
        key={formKey}
        coachId={profile.id}
        submitLabel={t('form.publish')}
        submitting={create.isPending}
        onSubmit={async (input) => {
          const created = await create.mutateAsync(input);
          setFormKey((k) => k + 1);
          if (created.length > 1) Alert.alert(t('form.published', { count: created.length }));
          router.navigate('/');
        }}
      />
    </Screen>
  );
}
