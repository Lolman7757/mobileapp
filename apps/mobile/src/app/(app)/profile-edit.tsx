import { profileSchema } from '@repo/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';

import { errorText } from '@/lib/errors';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { pickImage, publicAvatarUrl, uploadImage, type PickedImage } from '@/lib/upload';
import { AvatarPicker, Button, Screen, Text, TextField } from '@/ui';

/** Имя, фамилия и фото. Доступно всем ролям. */
export default function ProfileEditScreen() {
  const { t } = useTranslation();
  const { profile, refreshProfile } = useSession();
  const [firstName, setFirstName] = useState(profile?.first_name ?? '');
  const [lastName, setLastName] = useState(profile?.last_name ?? '');
  const [avatar, setAvatar] = useState<PickedImage | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!profile) return null;
  const userId = profile.id;

  const parsed = profileSchema.safeParse({ firstName, lastName });
  const fieldError = (field: 'firstName' | 'lastName') =>
    submitted && !parsed.success && parsed.error.issues.some((i) => i.path[0] === field)
      ? t('onboarding.nameInvalid')
      : null;

  async function choosePhoto() {
    try {
      const image = await pickImage([1, 1]);
      if (image) setAvatar(image);
    } catch {
      Alert.alert(t('errors.photoPermission'));
    }
  }

  async function save() {
    setSubmitted(true);
    if (!parsed.success) return;
    setLoading(true);
    setError(null);
    try {
      const avatarUrl = avatar ? publicAvatarUrl(await uploadImage('avatars', userId, avatar)) : profile!.avatar_url;
      const { error: dbError } = await supabase
        .from('profiles')
        .update({ first_name: parsed.data.firstName, last_name: parsed.data.lastName, avatar_url: avatarUrl })
        .eq('id', userId);
      if (dbError) throw dbError;
      await refreshProfile();
      router.back();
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
          <Button title={t('common.save')} onPress={save} loading={loading} />
          <Button title={t('common.back')} variant="ghost" onPress={() => router.back()} />
        </>
      }>
      <Text variant="title">{t('profile.edit')}</Text>
      <AvatarPicker uri={avatar?.uri ?? profile.avatar_url} label={t('profile.changePhoto')} onPress={choosePhoto} />
      <TextField
        label={t('onboarding.firstName')}
        value={firstName}
        onChangeText={setFirstName}
        autoComplete="given-name"
        maxLength={50}
        error={fieldError('firstName')}
      />
      <TextField
        label={t('onboarding.lastName')}
        value={lastName}
        onChangeText={setLastName}
        autoComplete="family-name"
        maxLength={50}
        error={fieldError('lastName')}
      />
    </Screen>
  );
}
