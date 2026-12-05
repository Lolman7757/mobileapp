import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { setLocale } from '@/lib/i18n';
import { Button, LanguageSwitch, Screen, Text, colors, spacing } from '@/ui';

export default function WelcomeScreen() {
  const { t } = useTranslation();
  return (
    <Screen footer={<Button title={t('welcome.start')} onPress={() => router.push('/phone')} />}>
      <View style={styles.hero}>
        <View style={styles.logo}>
          <Ionicons name="football" size={56} color="#fff" />
        </View>
        <Text variant="title" style={styles.center}>
          Mashq
        </Text>
        <Text variant="subtitle" style={styles.center}>
          {t('welcome.title')}
        </Text>
        <Text variant="muted" style={styles.center}>
          {t('welcome.subtitle')}
        </Text>
      </View>
      <View style={styles.lang}>
        <Text variant="label">{t('welcome.language')}</Text>
        <LanguageSwitch onChange={setLocale} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  logo: {
    width: 96,
    height: 96,
    borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { textAlign: 'center' },
  lang: { gap: spacing.sm, alignItems: 'center' },
});
