import assert from 'node:assert/strict';
import { test } from 'node:test';

import { attendanceState, canCancelBooking, cancelDeadline, hasEnded, hasStarted, splitMyBookings } from './booking.ts';

const start = '2026-12-10T13:00:00.000Z'; // 18:00 в Ташкенте

test('cancelDeadline: за N часов до начала', () => {
  assert.equal(cancelDeadline(start, 3).toISOString(), '2026-12-10T10:00:00.000Z');
});

test('canCancelBooking: ровно на границе можно, позже нельзя', () => {
  assert.equal(canCancelBooking(start, 3, new Date('2026-12-10T09:59:00Z')), true);
  assert.equal(canCancelBooking(start, 3, new Date('2026-12-10T10:00:00Z')), true);
  assert.equal(canCancelBooking(start, 3, new Date('2026-12-10T10:00:01Z')), false);
});

test('hasEnded учитывает длительность', () => {
  assert.equal(hasEnded(start, 90, new Date('2026-12-10T14:29:00Z')), false);
  assert.equal(hasEnded(start, 90, new Date('2026-12-10T14:30:00Z')), true);
});

test('splitMyBookings: последняя запись на тренировку, сортировка', () => {
  const now = new Date('2026-12-10T12:00:00Z');
  const rows = [
    { training_id: 'a', booked_at: '2026-12-01T10:00:00Z', starts_at: '2026-12-12T13:00:00Z', duration_min: 60, id: 1 },
    { training_id: 'a', booked_at: '2026-12-02T10:00:00Z', starts_at: '2026-12-12T13:00:00Z', duration_min: 60, id: 2 },
    { training_id: 'b', booked_at: '2026-12-01T10:00:00Z', starts_at: '2026-12-11T13:00:00Z', duration_min: 60, id: 3 },
    { training_id: 'c', booked_at: '2026-12-01T10:00:00Z', starts_at: '2026-12-08T13:00:00Z', duration_min: 60, id: 4 },
    { training_id: 'd', booked_at: '2026-12-01T10:00:00Z', starts_at: '2026-12-09T13:00:00Z', duration_min: 60, id: 5 },
    // Идет прямо сейчас: еще предстоящая.
    { training_id: 'e', booked_at: '2026-12-01T10:00:00Z', starts_at: '2026-12-10T11:30:00Z', duration_min: 60, id: 6 },
  ];
  const { upcoming, past } = splitMyBookings(rows, now);
  assert.deepEqual(
    upcoming.map((r) => r.id),
    [6, 3, 2],
  );
  assert.deepEqual(
    past.map((r) => r.id),
    [5, 4],
  );
});

test('attendanceState: до начала, 48 часов после окончания, потом закрыто', () => {
  assert.equal(attendanceState(start, 60, new Date('2026-12-10T12:59:00Z')), 'before');
  assert.equal(attendanceState(start, 60, new Date('2026-12-10T13:00:00Z')), 'open');
  assert.equal(attendanceState(start, 60, new Date('2026-12-12T14:00:00Z')), 'open');
  assert.equal(attendanceState(start, 60, new Date('2026-12-12T14:00:01Z')), 'closed');
});

test('hasStarted: с момента начала', () => {
  assert.equal(hasStarted(start, new Date('2026-12-10T12:59:59Z')), false);
  assert.equal(hasStarted(start, new Date('2026-12-10T13:00:00Z')), true);
});
