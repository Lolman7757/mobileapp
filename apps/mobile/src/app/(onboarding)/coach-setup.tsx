import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';

import { errorText } from '@/lib/errors';
import { currentLocale } from '@/lib/i18n';
import { useOnboarding } from '@/lib/onboarding';
import { completeOnboarding } from '@/lib/profile-api';
import { useSession } from '@/lib/session';
import { pickImage, type PickedImage } from '@/lib/upload';
import { Button, CoachForm, Screen, Text, parseCoachForm, toCoachFormValue } from '@/ui';

export default function CoachSetupScreen() {
  const { t } = useTranslation();
  const { draft } = useOnboarding();
  const { session, refreshProfile } = useSession();
  const [form, setForm] = useState(toCoachFormValue());
  const [certificate, setCertificate] = useState<PickedImage | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pickCertificate() {
    try {
      const image = await pickImage();
      if (image) setCertificate(image);
    } catch {
      Alert.alert(t('errors.photoPermission'));
    }
  }

  async function submit() {
    setSubmitted(true);
    const parsed = parseCoachForm(form);
    if (!parsed.success || !session) return;
    setLoading(true);
    setError(null);
    try {
      await completeOnboarding({
        userId: session.user.id,
        role: 'coach',
        firstName: draft.firstName.trim(),
        lastName: draft.lastName.trim(),
        locale: currentLocale(),
        avatar: draft.avatar,
        coach: { ...parsed.data, certificate },
      });
      await refreshProfile();
    } catch (e) {
      setError(errorText(e as Error));
      setLoading(false);
    }
  }

  return (
    <Screen
      footer={
        <>
          {error ? <Text variant="error">{error}</Text> : null}
          <Button title={t('onboarding.submit')} onPress={submit} loading={loading} />
          <Button title={t('common.back')} variant="ghost" onPress={() => router.back()} />
        </>
      }>
      <Text variant="muted">{t('onboarding.step', { current: 3, total: 3 })}</Text>
      <Text variant="title">{t('onboarding.coachTitle')}</Text>
      <Text variant="muted">{t('onboarding.coachSubtitle')}</Text>
      <CoachForm
        value={form}
        onChange={setForm}
        showErrors={submitted}
        certificateAttached={certificate !== null}
        onPickCertificate={pickCertificate}
      />
    </Screen>
  );
}
