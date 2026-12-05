import { Platform, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { Text } from './Text';
import { colors, font, radius, spacing } from './theme';

type Props = TextInputProps & { label?: string; error?: string | null; prefix?: string };

export function TextField({ label, error, prefix, style, multiline, ...rest }: Props) {
  return (
    <View style={styles.wrap}>
      {label ? <Text variant="label">{label}</Text> : null}
      <View style={[styles.box, multiline && styles.multiline, error ? styles.boxError : null]}>
        {prefix ? <Text style={styles.prefix}>{prefix}</Text> : null}
        <TextInput
          placeholderTextColor={colors.textMuted}
          style={[styles.input, multiline && styles.inputMultiline, style]}
          multiline={multiline}
          {...rest}
        />
      </View>
      {error ? <Text variant="error">{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    minHeight: 52,
  },
  multiline: { alignItems: 'flex-start', paddingVertical: spacing.sm },
  boxError: { borderColor: colors.danger },
  prefix: { marginRight: spacing.sm, fontWeight: '600' },
  input: {
    flex: 1,
    fontSize: font.body,
    color: colors.text,
    paddingVertical: spacing.sm,
    // В веб-превью убираем рамку фокуса браузера: фокус уже виден по рамке поля.
    ...(Platform.OS === 'web' ? { outlineStyle: 'none' as never } : null),
  },
  inputMultiline: { minHeight: 100, textAlignVertical: 'top' },
});
