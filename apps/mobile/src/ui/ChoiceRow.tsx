import { ScrollView, StyleSheet, View } from 'react-native';

import { Chip } from './Chip';
import { Text } from './Text';
import { spacing } from './theme';

type Props<T extends string | number> = {
  label?: string;
  options: readonly { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
  /** Горизонтальная прокрутка вместо переноса строк. */
  scroll?: boolean;
  error?: string | null;
};

/** Выбор одного варианта из нескольких чипов. */
export function ChoiceRow<T extends string | number>({ label, options, value, onChange, scroll, error }: Props<T>) {
  const chips = options.map((o) => (
    <Chip key={String(o.value)} label={o.label} selected={o.value === value} onPress={() => onChange(o.value)} />
  ));
  return (
    <View style={styles.wrap}>
      {label ? <Text variant="label">{label}</Text> : null}
      {scroll ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          {chips}
        </ScrollView>
      ) : (
        <View style={[styles.row, styles.wrapRow]}>{chips}</View>
      )}
      {error ? <Text variant="error">{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  wrapRow: { flexWrap: 'wrap' },
});
