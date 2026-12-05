import type { PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from './theme';

const tones = {
  info: { backgroundColor: colors.primarySoft },
  warning: { backgroundColor: colors.warningSoft },
  danger: { backgroundColor: colors.dangerSoft },
};

export function Banner({ tone = 'info', children }: PropsWithChildren<{ tone?: keyof typeof tones }>) {
  return <View style={[styles.banner, tones[tone]]}>{children}</View>;
}

const styles = StyleSheet.create({
  banner: { padding: spacing.md, borderRadius: radius.md, gap: spacing.xs },
});
