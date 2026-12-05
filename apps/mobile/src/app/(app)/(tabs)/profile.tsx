import { formatPhone, type AppLocale } from '@repo/shared';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { setLocale } from '@/lib/i18n';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { Button, LanguageSwitch, Screen, Text, colors, spacing } from '@/ui';

export default function ProfileScreen() {
  const { t } = useTranslation();
  const { profile, signOut } = useSession();
  if (!profile) return null;

  async function changeLanguage(locale: AppLocale) {
    await setLocale(locale);
    await supabase.from('profiles').update({ locale }).eq('id', profile!.id);
  }

  return (
    <Screen footer={<Button title={t('profile.signOut')} variant="secondary" onPress={signOut} />}>
      <Text variant="title">{t('profile.title')}</Text>
      <View style={styles.header}>
        {profile.avatar_url ? (
          <Image source={{ uri: profile.avatar_url }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.avatarEmpty]}>
            <Text variant="subtitle">{profile.first_name.charAt(0)}</Text>
          </View>
        )}
        <View style={styles.headerText}>
          <Text variant="subtitle">
            {profile.first_name} {profile.last_name}
          </Text>
          <Text variant="muted">{t(`profile.roles.${profile.role}`)}</Text>
        </View>
      </View>
      <Row label={t('profile.phone')} value={formatPhone(profile.phone)} />
      <View style={styles.row}>
        <Text variant="label">{t('profile.language')}</Text>
        <LanguageSwitch onChange={changeLanguage} />
      </View>
      {profile.role === 'coach' ? (
        <Button title={t('profile.editCoach')} variant="secondary" onPress={() => router.push('/coach-edit')} />
      ) : null}
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text variant="label">{label}</Text>
      <Text>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  headerText: { flex: 1, gap: 2 },
  avatar: { width: 64, height: 64, borderRadius: 32 },
  avatarEmpty: { backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  row: { gap: spacing.xs, paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
});
