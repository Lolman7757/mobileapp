import { StyleSheet, Text as RNText, type TextProps } from 'react-native';

import { colors, font } from './theme';

type Variant = 'title' | 'subtitle' | 'body' | 'muted' | 'error' | 'label';

export function Text({ variant = 'body', style, ...rest }: TextProps & { variant?: Variant }) {
  return <RNText style={[styles.base, styles[variant], style]} {...rest} />;
}

const styles = StyleSheet.create({
  base: { color: colors.text, fontSize: font.body },
  title: { fontSize: font.title, fontWeight: '700' },
  subtitle: { fontSize: font.subtitle, fontWeight: '600' },
  body: {},
  muted: { color: colors.textMuted, fontSize: font.small },
  error: { color: colors.danger, fontSize: font.small },
  label: { fontSize: font.small, fontWeight: '600' },
});
