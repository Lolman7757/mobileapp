import { test } from 'node:test';
import assert from 'node:assert/strict';
import { endTime, tashkentParts, tashkentToIso, upcomingDates } from './time.ts';
import { formatAmount, formatPrice, parseAmount } from './money.ts';
import { trainingSchema } from './training.ts';

test('время Ташкента = UTC+5', () => {
  const p = tashkentParts('2026-12-05T20:30:00Z');
  assert.equal(p.date, '2026-12-06');
  assert.equal(p.time, '01:30');
  assert.equal(p.weekday, 0);
});

test('tashkentToIso и обратно', () => {
  const iso = tashkentToIso('2026-12-10', '18:00');
  assert.equal(iso, '2026-12-10T13:00:00.000Z');
  assert.equal(tashkentParts(iso).time, '18:00');
  assert.equal(endTime(iso, 90), '19:30');
});

test('upcomingDates начинается с сегодняшнего дня в Ташкенте', () => {
  const dates = upcomingDates(3, new Date('2026-12-05T21:00:00Z'));
  assert.deepEqual(dates, ['2026-12-06', '2026-12-07', '2026-12-08']);
});

test('деньги', () => {
  assert.equal(formatAmount(150000), '150 000');
  assert.equal(formatPrice(1500000, 'ru'), '1 500 000 сум');
  assert.equal(formatPrice(50000, 'uz'), "50 000 so'm");
  assert.equal(parseAmount('150 000'), 150000);
  assert.equal(parseAmount(''), null);
});

test('валидация тренировки', () => {
  const base = {
    venueId: '00000000-0000-4000-8000-000000000000', title: 'Тренировка', description: '',
    type: 'group', level: 'beginner', ageGroup: 'kids', ageMin: 8, ageMax: 12,
    date: '2026-12-10', time: '18:00', durationMin: 90, capacity: 12, priceUzs: 0, repeatWeeks: 1,
  } as const;
  assert.ok(trainingSchema.safeParse(base).success);
  assert.ok(!trainingSchema.safeParse({ ...base, ageMin: 14 }).success);
  assert.ok(!trainingSchema.safeParse({ ...base, type: 'individual' }).success);
  assert.ok(trainingSchema.safeParse({ ...base, type: 'individual', capacity: 1 }).success);
});
