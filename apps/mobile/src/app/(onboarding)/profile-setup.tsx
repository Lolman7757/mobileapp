import { profileSchema } from '@repo/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';

import { errorText } from '@/lib/errors';
import { currentLocale } from '@/lib/i18n';
import { useOnboarding } from '@/lib/onboarding';
import { completeOnboarding } from '@/lib/profile-api';
import { useSession } from '@/lib/session';
import { pickImage } from '@/lib/upload';
import { AvatarPicker, Button, Screen, Text, TextField } from '@/ui';

export default function ProfileSetupScreen() {
  const { t } = useTranslation();
  const { draft, update } = useOnboarding();
  const { session, refreshProfile } = useSession();
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isCoach = draft.role === 'coach';
  const parsed = profileSchema.safeParse({ firstName: draft.firstName, lastName: draft.lastName });
  const fieldError = (field: 'firstName' | 'lastName') =>
    submitted && !parsed.success && parsed.error.issues.some((i) => i.path[0] === field)
      ? t('onboarding.nameInvalid')
      : null;

  async function choosePhoto() {
    try {
      const image = await pickImage([1, 1]);
      if (image) update({ avatar: image });
    } catch {
      Alert.alert(t('errors.photoPermission'));
    }
  }

  async function next() {
    setSubmitted(true);
    if (!parsed.success || !session || !draft.role) return;
    if (isCoach) {
      router.push('/coach-setup');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await completeOnboarding({
        userId: session.user.id,
        role: 'client',
        firstName: parsed.data.firstName,
        lastName: parsed.data.lastName,
        locale: currentLocale(),
        avatar: draft.avatar,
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
          <Button
            title={isCoach ? t('common.continue') : t('onboarding.finish')}
            onPress={next}
            loading={loading}
          />
          <Button title={t('common.back')} variant="ghost" onPress={() => router.back()} />
        </>
      }>
      <Text variant="muted">{t('onboarding.step', { current: 2, total: isCoach ? 3 : 2 })}</Text>
      <Text variant="title">{t('onboarding.profileTitle')}</Text>
      <AvatarPicker
        uri={draft.avatar?.uri ?? null}
        label={`${t('onboarding.photo')} (${t('common.optional')})`}
        onPress={choosePhoto}
      />
      <TextField
        label={t('onboarding.firstName')}
        value={draft.firstName}
        onChangeText={(firstName) => update({ firstName })}
        autoComplete="given-name"
        textContentType="givenName"
        maxLength={50}
        error={fieldError('firstName')}
      />
      <TextField
        label={t('onboarding.lastName')}
        value={draft.lastName}
        onChangeText={(lastName) => update({ lastName })}
        autoComplete="family-name"
        textContentType="familyName"
        maxLength={50}
        error={fieldError('lastName')}
      />
    </Screen>
  );
}
