import {
  AGE_GROUPS,
  DURATIONS,
  TRAINING_LEVELS,
  TRAINING_TYPES,
  formatAmount,
  parseAmount,
  tashkentParts,
  trainingSchema,
  upcomingDates,
  type AgeGroup,
  type Training,
  type TrainingInput,
  type TrainingLevel,
  type TrainingType,
} from '@repo/shared';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { errorText } from '@/lib/errors';
import { useCreateVenue, useMyVenues } from '@/lib/trainings-api';

import { Button } from './Button';
import { ChoiceRow } from './ChoiceRow';
import { DateStrip } from './DateStrip';
import { Text } from './Text';
import { TextField } from './TextField';
import { VenueForm } from './VenueForm';
import { spacing } from './theme';

const TIMES = Array.from({ length: 34 }, (_, i) => {
  const minutes = 6 * 60 + i * 30;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${minutes % 60 === 0 ? '00' : '30'}`;
});
const REPEATS = [1, 4, 8, 12] as const;
const DAYS_AHEAD = 30;

type FormState = {
  venueId: string | null;
  title: string;
  description: string;
  type: TrainingType;
  level: TrainingLevel;
  ageGroup: AgeGroup;
  ageMin: string;
  ageMax: string;
  date: string;
  time: string;
  durationMin: number;
  capacity: string;
  price: string;
  repeatWeeks: number;
};

function initialState(training?: Training): FormState {
  if (training) {
    const p = tashkentParts(training.starts_at);
    return {
      venueId: training.venue_id,
      title: training.title,
      description: training.description,
      type: training.type,
      level: training.level,
      ageGroup: training.age_group,
      ageMin: String(training.age_min),
      ageMax: String(training.age_max),
      date: p.date,
      time: p.time,
      durationMin: training.duration_min,
      capacity: String(training.capacity),
      price: training.price_uzs ? formatAmount(training.price_uzs) : '',
      repeatWeeks: 1,
    };
  }
  return {
    venueId: null,
    title: '',
    description: '',
    type: 'group',
    level: 'beginner',
    ageGroup: 'kids',
    ageMin: '8',
    ageMax: '12',
    date: upcomingDates(2)[1],
    time: '18:00',
    durationMin: 90,
    capacity: '12',
    price: '',
    repeatWeeks: 1,
  };
}

type Props = {
  coachId: string;
  training?: Training;
  submitLabel: string;
  submitting: boolean;
  onSubmit: (input: TrainingInput) => Promise<void>;
};

export function TrainingForm({ coachId, training, submitLabel, submitting, onSubmit }: Props) {
  const { t } = useTranslation();
  const [form, setForm] = useState<FormState>(() => initialState(training));
  const [showErrors, setShowErrors] = useState(false);
  const [addingVenue, setAddingVenue] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const venues = useMyVenues(coachId);
  const createVenue = useCreateVenue(coachId);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));

  // Если место еще не выбрано, берем первое сохраненное.
  const venueId = form.venueId ?? venues.data?.[0]?.id ?? null;
  const dates = useMemo(() => {
    const list = upcomingDates(DAYS_AHEAD);
    return list.includes(form.date) ? list : [form.date, ...list];
  }, [form.date]);

  const parsed = trainingSchema.safeParse({
    venueId: venueId ?? '',
    title: form.title,
    description: form.description,
    type: form.type,
    level: form.level,
    ageGroup: form.ageGroup,
    ageMin: Number(form.ageMin),
    ageMax: Number(form.ageMax),
    date: form.date,
    time: form.time,
    durationMin: form.durationMin,
    capacity: form.type === 'individual' ? 1 : Number(form.capacity),
    priceUzs: parseAmount(form.price) ?? 0,
    repeatWeeks: form.repeatWeeks,
  });
  const fieldError = (fields: string[], message: string) =>
    showErrors && !parsed.success && parsed.error.issues.some((i) => fields.includes(String(i.path[0])))
      ? message
      : null;

  async function submit() {
    setShowErrors(true);
    if (!parsed.success) return;
    setError(null);
    try {
      await onSubmit(parsed.data);
    } catch (e) {
      setError(errorText(e as Error));
    }
  }

  return (
    <View style={styles.form}>
      <TextField
        label={t('form.title')}
        placeholder={t('form.titlePlaceholder')}
        value={form.title}
        onChangeText={(v) => set('title', v)}
        maxLength={80}
        error={fieldError(['title'], t('form.titleInvalid'))}
      />

      <ChoiceRow
        label={t('form.venue')}
        options={[
          ...(venues.data ?? []).map((v) => ({ value: v.id, label: v.name })),
          { value: '__new__', label: t('form.venueNew') },
        ]}
        value={addingVenue ? '__new__' : venueId}
        onChange={(value) => {
          if (value === '__new__') setAddingVenue(true);
          else {
            setAddingVenue(false);
            set('venueId', value);
          }
        }}
        error={fieldError(['venueId'], t('form.venueRequired'))}
      />
      {addingVenue ? (
        <VenueForm
          saving={createVenue.isPending}
          onSave={async (input) => {
            const venue = await createVenue.mutateAsync(input);
            set('venueId', venue.id);
            setAddingVenue(false);
          }}
        />
      ) : null}

      <DateStrip label={t('form.date')} dates={dates} value={form.date} onChange={(v) => set('date', v)} />
      <ChoiceRow
        label={t('form.time')}
        scroll
        options={TIMES.map((time) => ({ value: time, label: time }))}
        value={form.time}
        onChange={(v) => set('time', v)}
      />
      <ChoiceRow
        label={t('form.duration')}
        options={DURATIONS.map((d) => ({ value: d as number, label: t('training.minutes', { count: d }) }))}
        value={form.durationMin}
        onChange={(v) => set('durationMin', v)}
      />

      <ChoiceRow
        label={t('form.type')}
        options={TRAINING_TYPES.map((v) => ({ value: v, label: t(`training.type.${v}`) }))}
        value={form.type}
        onChange={(v) => set('type', v)}
      />
      <ChoiceRow
        label={t('form.level')}
        options={TRAINING_LEVELS.map((v) => ({ value: v, label: t(`training.level.${v}`) }))}
        value={form.level}
        onChange={(v) => set('level', v)}
      />
      <ChoiceRow
        label={t('form.ageGroup')}
        options={AGE_GROUPS.map((v) => ({ value: v, label: t(`training.ageGroup.${v}`) }))}
        value={form.ageGroup}
        onChange={(v) => {
          set('ageGroup', v);
          if (v === 'adults' && Number(form.ageMin) < 16) {
            set('ageMin', '18');
            set('ageMax', '40');
          }
        }}
      />
      <View style={styles.row}>
        <View style={styles.cell}>
          <TextField
            label={t('form.ageMin')}
            value={form.ageMin}
            onChangeText={(v) => set('ageMin', v.replace(/\D/g, '').slice(0, 2))}
            keyboardType="number-pad"
          />
        </View>
        <View style={styles.cell}>
          <TextField
            label={t('form.ageMax')}
            value={form.ageMax}
            onChangeText={(v) => set('ageMax', v.replace(/\D/g, '').slice(0, 2))}
            keyboardType="number-pad"
          />
        </View>
      </View>
      {fieldError(['ageMin', 'ageMax'], t('form.agesInvalid')) ? (
        <Text variant="error">{t('form.agesInvalid')}</Text>
      ) : null}

      <TextField
        label={t('form.capacity')}
        value={form.type === 'individual' ? '1' : form.capacity}
        editable={form.type !== 'individual'}
        onChangeText={(v) => set('capacity', v.replace(/\D/g, '').slice(0, 3))}
        keyboardType="number-pad"
        error={fieldError(['capacity'], t('form.capacityInvalid'))}
      />
      <TextField
        label={t('form.price')}
        value={form.price}
        placeholder="0"
        onChangeText={(v) => {
          const amount = parseAmount(v);
          set('price', amount === null ? '' : formatAmount(amount));
        }}
        keyboardType="number-pad"
        error={fieldError(['priceUzs'], t('form.priceInvalid'))}
      />
      <Text variant="muted">{t('form.priceHint')}</Text>

      <TextField
        label={`${t('form.description')} (${t('common.optional')})`}
        placeholder={t('form.descriptionPlaceholder')}
        value={form.description}
        onChangeText={(v) => set('description', v)}
        multiline
        maxLength={1000}
      />

      {training ? null : (
        <ChoiceRow
          label={t('form.repeat')}
          options={REPEATS.map((n) => ({
            value: n as number,
            label: n === 1 ? t('form.repeatOnce') : t('form.repeatWeeks', { count: n }),
          }))}
          value={form.repeatWeeks}
          onChange={(v) => set('repeatWeeks', v)}
        />
      )}

      {showErrors && !parsed.success ? <Text variant="error">{t('form.checkFields')}</Text> : null}
      {error ? <Text variant="error">{error}</Text> : null}
      <Button title={submitLabel} onPress={submit} loading={submitting} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg },
  row: { flexDirection: 'row', gap: spacing.md },
  cell: { flex: 1 },
});
