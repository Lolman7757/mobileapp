import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { dateChipLabel } from '@/lib/dates';

import { Text } from './Text';
import { colors, radius, spacing } from './theme';

type Props = {
  label?: string;
  dates: string[];
  value: string | null;
  onChange: (date: string) => void;
  /** Если задано, первым идет чип «все даты» (value = null). */
  allLabel?: string;
  onClear?: () => void;
};

export function DateStrip({ label, dates, value, onChange, allLabel, onClear }: Props) {
  return (
    <View style={styles.wrap}>
      {label ? <Text variant="label">{label}</Text> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {allLabel && onClear ? (
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ selected: value === null }}
            onPress={onClear}
            style={[styles.item, styles.all, value === null && styles.selected]}>
            <Text style={[styles.day, value === null && styles.textSelected]}>{allLabel}</Text>
          </Pressable>
        ) : null}
        {dates.map((date) => {
          const [weekday, day] = dateChipLabel(date);
          const selected = date === value;
          return (
            <Pressable
              key={date}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => onChange(date)}
              style={[styles.item, selected && styles.selected]}>
              <Text style={[styles.weekday, selected && styles.textSelected]}>{weekday}</Text>
              <Text style={[styles.day, selected && styles.textSelected]}>{day}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  row: { gap: spacing.sm },
  item: {
    width: 64,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    gap: 2,
  },
  all: { justifyContent: 'center' },
  selected: { backgroundColor: colors.primary, borderColor: colors.primary },
  weekday: { fontSize: 12, color: colors.textMuted },
  day: { fontSize: 14, fontWeight: '600' },
  textSelected: { color: '#fff' },
});
