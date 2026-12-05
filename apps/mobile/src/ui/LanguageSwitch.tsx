import type { AppLocale } from '@repo/shared';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Chip } from './Chip';
import { spacing } from './theme';

const LANGUAGES: { value: AppLocale; label: string }[] = [
  { value: 'uz', label: "O'zbekcha" },
  { value: 'ru', label: 'Русский' },
];

export function LanguageSwitch({ onChange }: { onChange: (locale: AppLocale) => void }) {
  const { i18n } = useTranslation();
  return (
    <View style={styles.row}>
      {LANGUAGES.map((lang) => (
        <Chip
          key={lang.value}
          label={lang.label}
          selected={i18n.language === lang.value}
          onPress={() => onChange(lang.value)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: spacing.sm } });
