import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';

import { errorText } from '@/lib/errors';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { pickImage, uploadImage } from '@/lib/upload';
import { Button, CoachForm, Screen, Text, parseCoachForm, toCoachFormValue } from '@/ui';

// Редактирование анкеты тренера. Если анкету отклонили, после сохранения она снова уйдет на проверку (триггер в БД).
export default function CoachEditScreen() {
  const { t } = useTranslation();
  const { session, coachProfile, refreshProfile } = useSession();
  const [form, setForm] = useState(
    toCoachFormValue({
      experienceYears: coachProfile?.experience_years,
      bio: coachProfile?.bio,
      districts: coachProfile?.districts as never,
    }),
  );
  const [certificatePath, setCertificatePath] = useState(coachProfile?.certificate_path ?? null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!session || !coachProfile) return null;
  const userId = session.user.id;

  async function pickCertificate() {
    try {
      const image = await pickImage();
      if (!image) return;
      setCertificatePath(await uploadImage('certificates', userId, image));
    } catch (e) {
      Alert.alert(errorText(e as Error));
    }
  }

  async function save() {
    const parsed = parseCoachForm(form);
    if (!parsed.success) return;
    setLoading(true);
    setError(null);
    const { error: dbError } = await supabase
      .from('coach_profiles')
      .update({
        experience_years: parsed.data.experienceYears,
        bio: parsed.data.bio,
        districts: parsed.data.districts,
        certificate_path: certificatePath,
      })
      .eq('user_id', userId);
    setLoading(false);
    if (dbError) {
      setError(errorText(dbError));
      return;
    }
    await refreshProfile();
    router.back();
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
      <Text variant="title">{t('profile.editCoach')}</Text>
      <CoachForm
        value={form}
        onChange={setForm}
        showErrors
        certificateAttached={certificatePath !== null}
        onPickCertificate={pickCertificate}
      />
    </Screen>
  );
}
