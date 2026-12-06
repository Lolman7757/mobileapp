import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, StyleSheet, View } from 'react-native';

import { markPushPromptSeen, pushPromptSeen, usePushStatus } from '@/lib/push';

import { Button } from './Button';
import { Text } from './Text';
import { colors, radius, spacing } from './theme';

/**
 * Объяснение перед системным запросом разрешения на уведомления. Показывается один раз,
 * если разрешение еще не спрашивали. Включить позже можно в профиле.
 */
export function PushPrompt() {
  const { t } = useTranslation();
  const { status, enable } = usePushStatus();
  const [dismissed, setDismissed] = useState(pushPromptSeen);
  const visible = status === 'undetermined' && !dismissed;

  function close() {
    markPushPromptSeen();
    setDismissed(true);
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text variant="subtitle">{t('push.promptTitle')}</Text>
          <Text variant="muted">{t('push.promptBody')}</Text>
          <Button
            title={t('push.enable')}
            onPress={async () => {
              close();
              await enable();
            }}
          />
          <Button variant="ghost" title={t('push.later')} onPress={close} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.background,
  },
});
