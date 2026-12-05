import {
  AGE_GROUPS,
  TASHKENT_DISTRICTS,
  TRAINING_LEVELS,
  formatAmount,
  upcomingDates,
  type AgeGroup,
  type TrainingLevel,
} from '@repo/shared';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { emptyFilters, useFeed, type FeedFilters } from '@/lib/bookings-api';
import { dayLabel, groupByDay } from '@/lib/dates';
import { errorText } from '@/lib/errors';
import { currentLocale } from '@/lib/i18n';
import { Button, ChoiceRow, DateStrip, FeedCard, Screen, Text, colors, radius, spacing } from '@/ui';

const ANY = 'any';
const PRICE_LIMITS = [0, 50_000, 100_000, 200_000] as const;

/** Лента тренировок клиента с фильтрами. */
export function ClientFeed() {
  const { t } = useTranslation();
  const [filters, setFilters] = useState<FeedFilters>(emptyFilters);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const feed = useFeed(filters);
  const dates = useMemo(() => upcomingDates(14), []);

  // Обновляем при возврате на вкладку (места могли закончиться), но не при первом показе.
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      feed.refetch();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [feed.refetch]),
  );

  const set = <K extends keyof FeedFilters>(key: K, value: FeedFilters[K]) =>
    setFilters((current) => ({ ...current, [key]: value }));
  const activeCount = [filters.district, filters.level, filters.ageGroup, filters.maxPrice].filter(
    (v) => v !== null,
  ).length;
  const items = feed.data?.pages.flat() ?? [];

  return (
    <Screen refreshing={feed.isRefetching && !feed.isFetchingNextPage} onRefresh={() => feed.refetch()}>
      <Text variant="title">{t('feed.title')}</Text>
      <DateStrip
        dates={dates}
        value={filters.date}
        onChange={(date) => set('date', date)}
        allLabel={t('feed.allDates')}
        onClear={() => set('date', null)}
      />
      <View style={styles.toolbar}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: filtersOpen }}
          onPress={() => setFiltersOpen((v) => !v)}
          style={[styles.filterButton, activeCount > 0 && styles.filterButtonActive]}>
          <Ionicons name="options-outline" size={18} color={activeCount ? '#fff' : colors.text} />
          <Text style={[styles.filterText, activeCount > 0 && styles.filterTextActive]}>
            {activeCount ? t('feed.filtersCount', { count: activeCount }) : t('feed.filters')}
          </Text>
        </Pressable>
        {activeCount ? (
          <Button
            variant="ghost"
            title={t('feed.reset')}
            onPress={() => setFilters((current) => ({ ...emptyFilters, date: current.date }))}
          />
        ) : null}
      </View>
      {filtersOpen ? <FiltersPanel filters={filters} set={set} /> : null}

      {feed.isLoading ? (
        <ActivityIndicator color={colors.primary} />
      ) : feed.error ? (
        <View style={styles.empty}>
          <Text variant="error">{errorText(feed.error)}</Text>
          <Button variant="secondary" title={t('common.retry')} onPress={() => feed.refetch()} />
        </View>
      ) : items.length === 0 ? (
        <View style={styles.empty}>
          <Text variant="label">{t('feed.empty')}</Text>
          <Text variant="muted">{activeCount || filters.date ? t('feed.emptyFiltered') : t('feed.emptyHint')}</Text>
          {activeCount || filters.date ? (
            <Button variant="secondary" title={t('feed.reset')} onPress={() => setFilters(emptyFilters)} />
          ) : null}
        </View>
      ) : (
        <View style={styles.list}>
          {groupByDay(items).map(([date, group]) => (
            <View key={date} style={styles.group}>
              <Text variant="label">{dayLabel(group[0].starts_at)}</Text>
              {group.map((training) => (
                <FeedCard
                  key={training.id}
                  training={training}
                  onPress={() =>
                    router.push({
                      pathname: '/training/[id]',
                      params: { id: training.id },
                    })
                  }
                />
              ))}
            </View>
          ))}
          {feed.hasNextPage ? (
            <Button
              variant="secondary"
              title={t('feed.more')}
              loading={feed.isFetchingNextPage}
              onPress={() => feed.fetchNextPage()}
            />
          ) : null}
        </View>
      )}
    </Screen>
  );
}

type SetFilter = <K extends keyof FeedFilters>(key: K, value: FeedFilters[K]) => void;

function FiltersPanel({ filters, set }: { filters: FeedFilters; set: SetFilter }) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const any = { value: ANY, label: t('feed.any') } as const;

  return (
    <View style={styles.panel}>
      <ChoiceRow
        label={t('venue.district')}
        scroll
        options={[
          any,
          ...TASHKENT_DISTRICTS.map((d) => ({
            value: d.key as string,
            label: d[locale],
          })),
        ]}
        value={filters.district ?? ANY}
        onChange={(v) => set('district', v === ANY ? null : v)}
      />
      <ChoiceRow
        label={t('form.level')}
        options={[
          any,
          ...TRAINING_LEVELS.map((l) => ({
            value: l as string,
            label: t(`training.level.${l}`),
          })),
        ]}
        value={filters.level ?? ANY}
        onChange={(v) => set('level', v === ANY ? null : (v as TrainingLevel))}
      />
      <ChoiceRow
        label={t('form.ageGroup')}
        options={[
          any,
          ...AGE_GROUPS.map((a) => ({
            value: a as string,
            label: t(`training.ageGroup.${a}`),
          })),
        ]}
        value={filters.ageGroup ?? ANY}
        onChange={(v) => set('ageGroup', v === ANY ? null : (v as AgeGroup))}
      />
      <ChoiceRow
        label={t('feed.price')}
        options={[
          { value: -1, label: t('feed.any') },
          ...PRICE_LIMITS.map((limit) => ({
            value: limit,
            label: limit === 0 ? t('common.free') : t('feed.priceUpTo', { amount: formatAmount(limit) }),
          })),
        ]}
        value={filters.maxPrice ?? -1}
        onChange={(v) => set('maxPrice', v === -1 ? null : v)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterButtonActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterText: { fontSize: 14, fontWeight: '600' },
  filterTextActive: { color: '#fff' },
  panel: {
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  empty: { gap: spacing.sm, paddingVertical: spacing.lg },
  list: { gap: spacing.lg },
  group: { gap: spacing.sm },
});
