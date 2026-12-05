import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatNational, formatPhone, isValidUzPhone, nationalDigits, toE164 } from './phone.ts';

test('nationalDigits убирает код страны и мусор', () => {
  assert.equal(nationalDigits('+998 (90) 123-45-67'), '901234567');
  assert.equal(nationalDigits('901234567'), '901234567');
  assert.equal(nationalDigits('998901234567'), '901234567');
  assert.equal(nationalDigits('90123456789'), '901234567');
});

test('валидация', () => {
  assert.ok(isValidUzPhone('90 123 45 67'));
  assert.ok(!isValidUzPhone('90 123 45'));
});

test('форматирование', () => {
  assert.equal(toE164('90 123 45 67'), '+998901234567');
  assert.equal(formatNational('9012345'), '90 123 45');
  assert.equal(formatPhone('998901234567'), '+998 90 123 45 67');
  assert.equal(formatPhone(null), '');
});
