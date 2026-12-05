import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { Text } from './Text';
import { colors } from './theme';

type Props = { url: string | null | undefined; name: string; size?: number };

/** Фото профиля или первая буква имени. */
export function Avatar({ url, name, size = 48 }: Props) {
  const shape = { width: size, height: size, borderRadius: size / 2 };
  if (url) return <Image source={{ uri: url }} style={[styles.base, shape]} />;
  return (
    <View style={[styles.base, styles.empty, shape]}>
      <Text style={[styles.letter, { fontSize: size * 0.4 }]}>{name.charAt(0).toUpperCase()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { backgroundColor: colors.surface },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  letter: { fontWeight: '700', color: colors.primary },
});
