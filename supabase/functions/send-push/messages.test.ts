// Запуск: pnpm test:functions (Node) или deno test.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { renderNotification, tashkentDateTime } from './messages.ts';

const data = {
  training_id: 'abc',
  title: 'Техника',
  starts_at: '2026-12-06T13:00:00Z',
  venue: 'Поле',
  client: 'Азиз Юсупов',
  reason: null,
};

test('время в Ташкенте', () => {
  assert.deepEqual(tashkentDateTime('2026-12-06T19:30:00Z'), { date: '07.12', time: '00:30' });
});

test('новая запись тренеру на русском', () => {
  assert.deepEqual(renderNotification('booking_new', data, 'ru'), {
    title: 'Новая запись: Азиз Юсупов',
    body: '«Техника», 06.12 в 18:00.',
    url: '/training/abc',
  });
});

test('отмена тренировки на узбекском с причиной', () => {
  const content = renderNotification('training_cancelled', { ...data, reason: 'Yomg‘ir' }, 'uz');
  assert.equal(content.title, "Mashg'ulot bekor qilindi");
  assert.equal(content.body, '«Техника», 06.12 soat 18:00. Sabab: Yomg‘ir');
});

test('без причины текст не содержит пустого «Причина:»', () => {
  assert.equal(renderNotification('training_cancelled', data, 'ru').body, '«Техника», 06.12 в 18:00.');
});

test('анкета тренера ведет на главный экран, неизвестный язык = русский', () => {
  assert.deepEqual(renderNotification('coach_approved', {}, 'en'), {
    title: 'Анкета одобрена',
    body: 'Теперь вы можете публиковать тренировки.',
    url: '/',
  });
});
