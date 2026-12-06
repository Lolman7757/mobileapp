import type { Database } from './database.types.ts';

type PublicSchema = Database['public'];
type Rpc<N extends keyof PublicSchema['Functions']> = PublicSchema['Functions'][N]['Returns'] extends (infer R)[]
  ? R
  : never;

// Генератор типов Supabase помечает все колонки RPC как NOT NULL. Уточняем те, что бывают null.
type Nullable<T, K extends keyof T> = Omit<T, K> & { [P in K]: T[P] | null };

export type BookingStatus = PublicSchema['Enums']['booking_status'];
export type Booking = PublicSchema['Tables']['bookings']['Row'];

/** Строка ленты: тренировка + тренер + место + свободные места + моя запись. */
export type FeedTraining = Nullable<
  Rpc<'list_trainings'>,
  'my_booking_id' | 'series_id' | 'cancel_reason' | 'coach_avatar_url' | 'venue_lat' | 'venue_lng'
>;
export type MyBooking = Nullable<Rpc<'my_bookings'>, 'cancel_reason'>;
export type Attendee = Nullable<Rpc<'training_attendees'>, 'avatar_url'>;
export type CoachPublicProfile = Nullable<Rpc<'coach_public_profile'>, 'avatar_url'>;

/** Значение по умолчанию для app_settings.client_cancel_hours. */
export const DEFAULT_CANCEL_HOURS = 3;

/** Последний момент, когда клиент может отменить запись сам. */
export function cancelDeadline(startsAt: string, cancelHours: number): Date {
  return new Date(new Date(startsAt).getTime() - cancelHours * 3600_000);
}

export function canCancelBooking(startsAt: string, cancelHours: number, now: Date = new Date()): boolean {
  return now.getTime() <= cancelDeadline(startsAt, cancelHours).getTime();
}

/** Тренировка уже началась (по времени, без учета статуса). */
export function hasStarted(startsAt: string, now: Date = new Date()): boolean {
  return new Date(startsAt).getTime() <= now.getTime();
}

/** Тренировка закончилась (по времени, без учета статуса). */
export function hasEnded(startsAt: string, durationMin: number, now: Date = new Date()): boolean {
  return new Date(startsAt).getTime() + durationMin * 60_000 <= now.getTime();
}

/**
 * «Мои записи»: по каждой тренировке оставляем последнюю запись
 * (после отмены и повторной записи важна только свежая) и делим на предстоящие и прошедшие.
 */
export function splitMyBookings<T extends Pick<MyBooking, 'training_id' | 'booked_at' | 'starts_at' | 'duration_min'>>(
  rows: readonly T[],
  now: Date = new Date(),
): { upcoming: T[]; past: T[] } {
  const latest = new Map<string, T>();
  for (const row of rows) {
    const current = latest.get(row.training_id);
    if (!current || row.booked_at > current.booked_at) latest.set(row.training_id, row);
  }
  const all = [...latest.values()];
  const byStart = (a: T, b: T) => a.starts_at.localeCompare(b.starts_at);
  return {
    upcoming: all.filter((r) => !hasEnded(r.starts_at, r.duration_min, now)).sort(byStart),
    past: all
      .filter((r) => hasEnded(r.starts_at, r.duration_min, now))
      .sort((a, b) => byStart(b, a)),
  };
}

/** Сколько часов после окончания тренер может отмечать посещаемость (как в mark_attendance). */
export const ATTENDANCE_HOURS = 48;

/** Можно ли сейчас отмечать «пришел / не пришел»: с начала тренировки до 48 часов после окончания. */
export function attendanceState(
  startsAt: string,
  durationMin: number,
  now: Date = new Date(),
): 'before' | 'open' | 'closed' {
  const start = new Date(startsAt).getTime();
  if (now.getTime() < start) return 'before';
  const closesAt = start + (durationMin + ATTENDANCE_HOURS * 60) * 60_000;
  return now.getTime() <= closesAt ? 'open' : 'closed';
}
