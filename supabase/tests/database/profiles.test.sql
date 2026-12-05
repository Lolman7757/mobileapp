-- Тесты правил доступа и RPC профилей. Запуск: pnpm db:test
begin;
create extension if not exists pgtap with schema extensions;

select plan(22);

-- Пользователи
insert into auth.users (id, phone, aud, role) values
  ('00000000-0000-0000-0000-00000000000a', '998000000001', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000b', '998000000002', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000c', '998000000003', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000ad', null,           'authenticated', 'authenticated');

-- Админ создается вручную (см. docs/ADMIN.md)
insert into public.profiles (id, role, first_name, last_name)
values ('00000000-0000-0000-0000-0000000000ad', 'admin', 'Admin', 'Root');

create function pg_temp.login(p_uid uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
$$;

-- ── Клиент ──
select pg_temp.login('00000000-0000-0000-0000-00000000000a');

select lives_ok(
  $$ select public.complete_onboarding('client', 'Ali', 'Valiyev', 'uz') $$,
  'клиент проходит онбординг');

select is(
  (select phone from public.profiles where id = auth.uid()), '998000000001',
  'телефон берется из auth.users');

select throws_ok(
  $$ select public.complete_onboarding('client', 'Ali', 'Valiyev') $$,
  '23505', 'already_onboarded', 'повторный онбординг запрещен');

select throws_ok(
  $$ update public.profiles set role = 'admin' where id = auth.uid() $$,
  '42501', null, 'нельзя сменить себе роль');

select throws_ok(
  $$ update public.profiles set is_blocked = false where id = auth.uid() $$,
  '42501', null, 'нельзя менять флаг блокировки');

select lives_ok(
  $$ update public.profiles set first_name = 'Alisher' where id = auth.uid() $$,
  'можно менять имя');

select throws_ok(
  $$ select public.admin_stats() $$,
  '42501', 'forbidden', 'клиент не видит админ-статистику');

-- ── Тренер ──
select pg_temp.login('00000000-0000-0000-0000-00000000000b');

select throws_ok(
  $$ select public.complete_onboarding('admin', 'X', 'Y') $$,
  '22023', 'invalid_role', 'стать админом через онбординг нельзя');

select throws_ok(
  $$ select public.complete_onboarding('coach', 'Bek', 'Karimov') $$,
  '22023', 'coach_fields_required', 'тренеру нужны опыт, описание и районы');

select throws_ok(
  $$ select public.complete_onboarding('coach', 'Bek', 'Karimov', 'ru', null, 5::smallint,
       'Тренер детской команды', array['moscow']) $$,
  '23514', null, 'район вне Ташкента отклоняется');

select throws_ok(
  $$ select public.complete_onboarding('coach', 'Bek', 'Karimov', 'ru', null, 5::smallint,
       'Тренер детской команды', array['chilonzor'], '00000000-0000-0000-0000-00000000000a/c.jpg') $$,
  '22023', 'invalid_certificate_path', 'сертификат только из своей папки');

select lives_ok(
  $$ select public.complete_onboarding('coach', 'Bek', 'Karimov', 'ru', null, 5::smallint,
       'Тренер детской команды', array['chilonzor', 'yunusobod']) $$,
  'тренер проходит онбординг');

select is(
  (select status::text from public.coach_profiles where user_id = auth.uid()), 'pending',
  'новый тренер ждет проверки');

select is(
  (select count(*)::int from public.profiles), 1,
  'тренер видит только свой профиль');

select throws_ok(
  $$ update public.coach_profiles set status = 'approved' where user_id = auth.uid() $$,
  '42501', null, 'тренер не может сам себя одобрить');

-- ── Админ ──
select pg_temp.login('00000000-0000-0000-0000-0000000000ad');

select is(
  (select count(*)::int from public.profiles where id in (
    '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b',
    '00000000-0000-0000-0000-0000000000ad')), 3,
  'админ видит всех');

select throws_ok(
  $$ select public.admin_review_coach('00000000-0000-0000-0000-00000000000b', false) $$,
  '22023', 'reason_required', 'отказ без причины запрещен');

select lives_ok(
  $$ select public.admin_review_coach('00000000-0000-0000-0000-00000000000b', false, 'Нет фото сертификата') $$,
  'админ отклоняет тренера');

select lives_ok(
  $$ select public.admin_set_blocked('00000000-0000-0000-0000-00000000000a', true) $$,
  'админ блокирует клиента');

select ok(
  (public.admin_stats() ->> 'coaches')::int >= 1,
  'статистика считает тренеров');

-- ── Тренер исправляет данные после отказа ──
select pg_temp.login('00000000-0000-0000-0000-00000000000b');
update public.coach_profiles set bio = 'Тренер детской команды, 5 лет опыта' where user_id = auth.uid();

select is(
  (select status::text from public.coach_profiles where user_id = auth.uid()), 'pending',
  'после правок заявка снова на проверке');

-- ── Заблокированный клиент ──
select pg_temp.login('00000000-0000-0000-0000-00000000000a');
update public.profiles set first_name = 'Hacker' where id = auth.uid();

select is(
  (select first_name from public.profiles where id = auth.uid()), 'Alisher',
  'заблокированный пользователь не может менять профиль');

select * from finish();
rollback;
