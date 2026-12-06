import { useTranslation } from 'react-i18next';

import { useSession } from '@/lib/session';
import { Button, Screen, SupportButton, Text } from '@/ui';

export default function BlockedScreen() {
  const { t } = useTranslation();
  const { signOut } = useSession();
  return (
    <Screen footer={<Button title={t('profile.signOut')} onPress={signOut} variant="secondary" />}>
      <Text variant="title">{t('blocked.title')}</Text>
      <Text variant="muted">{t('blocked.subtitle')}</Text>
      <SupportButton variant="secondary" />
    </Screen>
  );
}
