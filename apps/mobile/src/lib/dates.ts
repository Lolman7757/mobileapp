import { tashkentParts, upcomingDates } from '@repo/shared';

import i18n from '@/lib/i18n';

const list = (key: string) => i18n.t(key, { returnObjects: true }) as string[];

/** "Сегодня", "Завтра" или "Понедельник, 8 декабря". */
export function dayLabel(input: string | Date): string {
  const p = tashkentParts(input);
  const [today, tomorrow] = upcomingDates(2);
  if (p.date === today) return i18n.t('dates.today');
  if (p.date === tomorrow) return i18n.t('dates.tomorrow');
  const weekday = list('dates.weekdays')[p.weekday];
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}, ${p.day} ${list('dates.months')[p.month]}`;
}

/** Для чипа выбора даты: ["Пн", "8 дек"]. */
export function dateChipLabel(date: string): [string, string] {
  const p = tashkentParts(`${date}T12:00:00+05:00`);
  return [list('dates.weekdaysShort')[p.weekday], `${p.day} ${list('dates.monthsShort')[p.month]}`];
}

/** Группирует по дню в Ташкенте, сохраняя порядок. */
export function groupByDay<T extends { starts_at: string }>(items: readonly T[]): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const date = tashkentParts(item.starts_at).date;
    groups.set(date, [...(groups.get(date) ?? []), item]);
  }
  return [...groups.entries()];
}
