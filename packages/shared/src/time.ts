// Время в Ташкенте: UTC+5 круглый год (перехода на летнее время нет).
// Считаем вручную, чтобы не зависеть от поддержки часовых поясов в Intl на Android.
const OFFSET_MS = 5 * 60 * 60 * 1000;
const pad = (n: number) => String(n).padStart(2, '0');

export type TashkentParts = {
  /** "2026-12-05" */
  date: string;
  /** "18:30" */
  time: string;
  /** 0 = воскресенье … 6 = суббота */
  weekday: number;
  day: number;
  /** 0 = январь */
  month: number;
  year: number;
};

export function tashkentParts(input: string | Date): TashkentParts {
  const shifted = new Date(new Date(input).getTime() + OFFSET_MS);
  return {
    date: `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}`,
    time: `${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}`,
    weekday: shifted.getUTCDay(),
    day: shifted.getUTCDate(),
    month: shifted.getUTCMonth(),
    year: shifted.getUTCFullYear(),
  };
}

/** Дата "YYYY-MM-DD" и время "HH:MM" в Ташкенте → ISO-строка с часовым поясом. */
export function tashkentToIso(date: string, time: string): string {
  return new Date(`${date}T${time}:00+05:00`).toISOString();
}

/** Ближайшие N дней в Ташкенте, начиная с сегодняшнего. */
export function upcomingDates(count: number, now: Date = new Date()): string[] {
  const start = new Date(`${tashkentParts(now).date}T12:00:00+05:00`).getTime();
  return Array.from({ length: count }, (_, i) => tashkentParts(new Date(start + i * 86400000)).date);
}

/** Время окончания "HH:MM" по началу и длительности. */
export function endTime(startsAt: string, durationMin: number): string {
  return tashkentParts(new Date(new Date(startsAt).getTime() + durationMin * 60000)).time;
}
