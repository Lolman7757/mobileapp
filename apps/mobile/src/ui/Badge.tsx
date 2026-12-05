import { StyleSheet, Text, View } from 'react-native';

import { colors, font, radius, spacing } from './theme';

const tones = {
  success: { backgroundColor: colors.primarySoft, color: colors.primary },
  danger: { backgroundColor: colors.dangerSoft, color: colors.danger },
  warning: { backgroundColor: colors.warningSoft, color: colors.warning },
  muted: { backgroundColor: colors.surface, color: colors.textMuted },
};

export type BadgeTone = keyof typeof tones;

export function Badge({ label, tone = 'muted' }: { label: string; tone?: BadgeTone }) {
  const { backgroundColor, color } = tones[tone];
  return (
    <View style={[styles.badge, { backgroundColor }]}>
      <Text style={[styles.text, { color }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  text: { fontSize: font.small - 2, fontWeight: '600' },
});
