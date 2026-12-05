-- Тесты мест и тренировок. Запуск: pnpm db:test
begin;
create extension if not exists pgtap with schema extensions;

select plan(24);

-- Пользователи: одобренный тренер A, тренер B на проверке, клиент C, админ.
insert into auth.users (id, phone, aud, role) values
  ('00000000-0000-0000-0000-0000000000a1', '998000000011', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b1', '998000000012', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c1', '998000000013', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000ad', null,           'authenticated', 'authenticated');

insert into public.profiles (id, role, first_name, last_name) values
  ('00000000-0000-0000-0000-0000000000a1', 'coach',  'Approved', 'Coach'),
  ('00000000-0000-0000-0000-0000000000b1', 'coach',  'Pending',  'Coach'),
  ('00000000-0000-0000-0000-0000000000c1', 'client', 'Some',     'Client'),
  ('00000000-0000-0000-0000-0000000000ad', 'admin',  'Admin',    'Root');

insert into public.coach_profiles (user_id, experience_years, bio, districts, status) values
  ('00000000-0000-0000-0000-0000000000a1', 5, 'Тренер детской команды', array['chilonzor'], 'approved'),
  ('00000000-0000-0000-0000-0000000000b1', 2, 'Тренер взрослой команды', array['yunusobod'], 'pending');

create function pg_temp.login(p_uid uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
$$;

-- Хелпер: создать тренировку с типовыми параметрами.
create function pg_temp.create(p_venue uuid, p_starts timestamptz, p_repeat smallint default 1,
                               p_type public.training_type default 'group', p_capacity smallint default 12)
returns setof public.trainings language sql as $$
  select * from public.create_training(
    p_venue, 'Тренировка для детей', p_type, 'beginner', 'kids', 8::smallint, 12::smallint,
    p_starts, 90::smallint, p_capacity, 150000, 'Описание', p_repeat)
$$;

-- ── Тренер A: места ──
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');

select lives_ok(
  $$ insert into public.venues (name, address, district) values ('Поле Бунёдкор', 'ул. Бунёдкор, 1', 'chilonzor') $$,
  'тренер создает место');

select is(
  (select coach_id from public.venues where name = 'Поле Бунёдкор'), '00000000-0000-0000-0000-0000000000a1'::uuid,
  'coach_id подставляется автоматически');

select throws_ok(
  $$ insert into public.venues (name, address, district) values ('Поле', 'Адрес', 'moscow') $$,
  '23514', null, 'район вне Ташкента отклоняется');

select throws_ok(
  $$ insert into public.venues (name, address, district, lat) values ('Поле 2', 'Адрес 2', 'chilonzor', 41.3) $$,
  '23514', null, 'координаты только парой');

-- ── Тренер A: тренировки ──
select lives_ok(
  $$ select pg_temp.create((select id from public.venues where coach_id = '00000000-0000-0000-0000-0000000000a1'), now() + interval '1 day') $$,
  'одобренный тренер создает тренировку');

select throws_ok(
  $$ select pg_temp.create((select id from public.venues where coach_id = '00000000-0000-0000-0000-0000000000a1'), now() - interval '1 hour') $$,
  '22023', 'starts_in_past', 'нельзя создать в прошлом');

select throws_ok(
  $$ select pg_temp.create((select id from public.venues where coach_id = '00000000-0000-0000-0000-0000000000a1'), now() + interval '1 day', 1::smallint, 'individual', 5::smallint) $$,
  '23514', null, 'индивидуальная тренировка только на 1 место');

select is(
  (select count(*)::int from pg_temp.create((select id from public.venues where coach_id = '00000000-0000-0000-0000-0000000000a1'), now() + interval '2 days', 4::smallint)),
  4, 'повтор на 4 недели создает 4 тренировки');

select is(
  (select count(distinct series_id)::int from public.trainings where coach_id = '00000000-0000-0000-0000-0000000000a1' and series_id is not null), 1,
  'у серии общий series_id');

select throws_ok(
  $$ select pg_temp.create((select id from public.venues where coach_id = '00000000-0000-0000-0000-0000000000a1'), now() + interval '1 day', 13::smallint) $$,
  '22023', 'invalid_repeat', 'не больше 12 недель');

select throws_ok(
  $$ insert into public.trainings (coach_id, venue_id, title, type, level, age_group, age_min, age_max,
       starts_at, duration_min, capacity, price_uzs)
     values (auth.uid(), (select id from public.venues where coach_id = '00000000-0000-0000-0000-0000000000a1'), 'Обход', 'group', 'beginner', 'kids',
       8, 12, now() + interval '1 day', 60, 10, 0) $$,
  '42501', null, 'прямая вставка в trainings запрещена');

-- Правка
select lives_ok(
  $$ select public.update_training(
       (select id from public.trainings where coach_id = '00000000-0000-0000-0000-0000000000a1' and series_id is null limit 1), (select id from public.venues where coach_id = '00000000-0000-0000-0000-0000000000a1'),
       'Новое название', 'group', 'amateur', 'adults', 18::smallint, 35::smallint,
       now() + interval '3 days', 60::smallint, 20::smallint, 0, '') $$,
  'тренер правит свою тренировку');

select is(
  (select title from public.trainings where coach_id = '00000000-0000-0000-0000-0000000000a1' and series_id is null limit 1), 'Новое название',
  'правка сохраняется');

-- Отмена
select throws_ok(
  $$ select public.cancel_training((select id from public.trainings where coach_id = '00000000-0000-0000-0000-0000000000a1' and series_id is null limit 1), ' ') $$,
  '22023', 'reason_required', 'отмена без причины запрещена');

select is(
  public.cancel_training(
    (select id from public.trainings where coach_id = '00000000-0000-0000-0000-0000000000a1' and series_id is not null order by starts_at offset 1 limit 1),
    'Поле закрыто', true),
  3, 'отмена серии отменяет эту и следующие тренировки');

select is(
  (select count(*)::int from public.trainings where coach_id = '00000000-0000-0000-0000-0000000000a1' and series_id is not null and status = 'published'), 1,
  'более ранняя тренировка серии осталась');

select throws_ok(
  $$ select public.update_training(
       (select id from public.trainings where coach_id = '00000000-0000-0000-0000-0000000000a1' and status = 'cancelled' limit 1), (select id from public.venues where coach_id = '00000000-0000-0000-0000-0000000000a1'),
       'X', 'group', 'amateur', 'adults', 18::smallint, 35::smallint,
       now() + interval '3 days', 60::smallint, 20::smallint, 0, '') $$,
  '22023', 'not_editable', 'отмененную тренировку править нельзя');

-- ── Тренер B на проверке ──
select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
insert into public.venues (name, address, district) values ('Зал', 'ул. Амира Темура, 5', 'yunusobod');

select throws_ok(
  $$ select pg_temp.create((select id from public.venues where coach_id = auth.uid()), now() + interval '1 day') $$,
  '42501', 'coach_not_approved', 'тренер на проверке не публикует тренировки');

select throws_ok(
  $$ select public.cancel_training((select id from public.trainings where coach_id = '00000000-0000-0000-0000-0000000000a1' and status = 'published' limit 1), 'Чужая') $$,
  'P0002', 'not_found', 'чужую тренировку отменить нельзя');

-- Тренер A не может использовать чужое место
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
select throws_ok(
  $$ select pg_temp.create((select id from public.venues where coach_id = '00000000-0000-0000-0000-0000000000b1'), now() + interval '1 day') $$,
  '22023', 'invalid_venue', 'нельзя создать тренировку на чужом месте');

-- ── Клиент ──
select pg_temp.login('00000000-0000-0000-0000-0000000000c1');

select throws_ok(
  $$ insert into public.venues (name, address, district) values ('Мое поле', 'Адрес', 'chilonzor') $$,
  '42501', null, 'клиент не создает места');

select is(
  (select count(*)::int from public.trainings where coach_id = '00000000-0000-0000-0000-0000000000a1' and status = 'published'), 2,
  'клиент видит опубликованные тренировки');

-- ── Админ скрывает тренировку ──
select pg_temp.login('00000000-0000-0000-0000-0000000000ad');
select public.admin_set_training_hidden(
  (select id from public.trainings where coach_id = '00000000-0000-0000-0000-0000000000a1' and status = 'published' and series_id is null), true);

select pg_temp.login('00000000-0000-0000-0000-0000000000c1');
select is(
  (select count(*)::int from public.trainings where coach_id = '00000000-0000-0000-0000-0000000000a1' and status = 'published'), 1,
  'скрытую тренировку клиент не видит');

select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
select is(
  (select count(*)::int from public.trainings where coach_id = '00000000-0000-0000-0000-0000000000a1' and status = 'published'), 2,
  'владелец видит свою скрытую тренировку');

select * from finish();
rollback;
