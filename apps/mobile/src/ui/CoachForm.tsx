import { TASHKENT_DISTRICTS, coachSchema, type CoachInput } from '@repo/shared';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { currentLocale } from '@/lib/i18n';

import { Chip } from './Chip';
import { Text } from './Text';
import { TextField } from './TextField';
import { colors, radius, spacing } from './theme';

export type CoachFormValue = {
  experienceYears: string;
  bio: string;
  districts: string[];
};

type Props = {
  value: CoachFormValue;
  onChange: (value: CoachFormValue) => void;
  showErrors: boolean;
  certificateAttached: boolean;
  onPickCertificate: () => void;
};

export function parseCoachForm(value: CoachFormValue) {
  return coachSchema.safeParse({
    experienceYears: value.experienceYears.trim() === '' ? undefined : value.experienceYears,
    bio: value.bio,
    districts: value.districts,
  });
}

export function toCoachFormValue(input?: Partial<CoachInput>): CoachFormValue {
  return {
    experienceYears: input?.experienceYears != null ? String(input.experienceYears) : '',
    bio: input?.bio ?? '',
    districts: input?.districts ?? [],
  };
}

/** Поля анкеты тренера. Используется в онбординге и при редактировании профиля. */
export function CoachForm({ value, onChange, showErrors, certificateAttached, onPickCertificate }: Props) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const parsed = parseCoachForm(value);
  const hasError = (field: keyof CoachInput) =>
    showErrors && !parsed.success && parsed.error.issues.some((i) => i.path[0] === field);

  const toggleDistrict = (key: string) =>
    onChange({
      ...value,
      districts: value.districts.includes(key)
        ? value.districts.filter((d) => d !== key)
        : [...value.districts, key],
    });

  return (
    <View style={styles.form}>
      <TextField
        label={t('onboarding.experience')}
        value={value.experienceYears}
        onChangeText={(text) => onChange({ ...value, experienceYears: text.replace(/\D/g, '').slice(0, 2) })}
        keyboardType="number-pad"
        maxLength={2}
        error={hasError('experienceYears') ? t('onboarding.experienceInvalid') : null}
      />
      <TextField
        label={t('onboarding.bio')}
        value={value.bio}
        onChangeText={(bio) => onChange({ ...value, bio })}
        placeholder={t('onboarding.bioPlaceholder')}
        multiline
        maxLength={1000}
        error={hasError('bio') ? t('onboarding.bioInvalid') : null}
      />
      <View style={styles.section}>
        <Text variant="label">{t('onboarding.districts')}</Text>
        <View style={styles.chips}>
          {TASHKENT_DISTRICTS.map((d) => (
            <Chip
              key={d.key}
              label={d[locale]}
              selected={value.districts.includes(d.key)}
              onPress={() => toggleDistrict(d.key)}
            />
          ))}
        </View>
        {hasError('districts') ? <Text variant="error">{t('onboarding.districtsInvalid')}</Text> : null}
      </View>
      <View style={styles.section}>
        <Text variant="label">
          {t('onboarding.certificate')} ({t('common.optional')})
        </Text>
        <Pressable style={styles.attach} onPress={onPickCertificate} accessibilityRole="button">
          <Ionicons
            name={certificateAttached ? 'checkmark-circle' : 'document-attach-outline'}
            size={22}
            color={colors.primary}
          />
          <Text>{certificateAttached ? t('onboarding.certificateAdded') : t('onboarding.certificateAdd')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
  section: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  attach: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.primary,
  },
});
