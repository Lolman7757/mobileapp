import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { useOnboarding } from '@/lib/onboarding';
import { useSession } from '@/lib/session';
import { Button, OptionCard, Screen, Text, spacing } from '@/ui';

export default function RoleScreen() {
  const { t } = useTranslation();
  const { draft, update } = useOnboarding();
  const { signOut } = useSession();
  const total = draft.role === 'coach' ? 3 : 2;

  return (
    <Screen
      footer={
        <>
          <Button
            title={t('common.continue')}
            onPress={() => router.push('/profile-setup')}
            disabled={!draft.role}
          />
          <Button title={t('common.back')} variant="ghost" onPress={signOut} />
        </>
      }>
      <Text variant="muted">{t('onboarding.step', { current: 1, total })}</Text>
      <Text variant="title">{t('onboarding.roleTitle')}</Text>
      <View style={styles.options}>
        <OptionCard
          icon="person-outline"
          title={t('onboarding.roleClient')}
          description={t('onboarding.roleClientHint')}
          selected={draft.role === 'client'}
          onPress={() => update({ role: 'client' })}
        />
        <OptionCard
          icon="clipboard-outline"
          title={t('onboarding.roleCoach')}
          description={t('onboarding.roleCoachHint')}
          selected={draft.role === 'coach'}
          onPress={() => update({ role: 'coach' })}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ options: { gap: spacing.md } });
