-- Тесты записей, ленты и профиля тренера. Запуск: pnpm db:test
begin;
create extension if not exists pgtap with schema extensions;

select plan(32);

-- Тренер T (одобрен), клиенты A, B, C, админ.
insert into auth.users (id, phone, aud, role) values
  ('00000000-0000-0000-0000-0000000000e1', '998000000021', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000e2', '998000000022', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000e3', '998000000023', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000e4', '998000000024', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000ad', null,           'authenticated', 'authenticated');

insert into public.profiles (id, role, first_name, last_name, phone) values
  ('00000000-0000-0000-0000-0000000000e1', 'coach',  'Coach', 'T', '998000000021'),
  ('00000000-0000-0000-0000-0000000000e2', 'client', 'Ali',   'A', '998000000022'),
  ('00000000-0000-0000-0000-0000000000e3', 'client', 'Bek',   'B', '998000000023'),
  ('00000000-0000-0000-0000-0000000000e4', 'client', 'Vali',  'C', '998000000024'),
  ('00000000-0000-0000-0000-0000000000ad', 'admin',  'Admin', 'Root', null);

insert into public.coach_profiles (user_id, experience_years, bio, districts, status) values
  ('00000000-0000-0000-0000-0000000000e1', 7, 'Тренер детской команды', array['chilonzor'], 'approved');

insert into public.venues (id, coach_id, name, address, district) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000e1', 'Поле', 'ул. Бунёдкор, 1', 'chilonzor'),
  ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-0000000000e1', 'Зал', 'ул. Навои, 5', 'yunusobod');

-- Тренировки: X — 2 места через 2 дня; Y — через 2 часа (дедлайн отмены прошел); Z — индивидуальная.
insert into public.trainings (id, coach_id, venue_id, title, type, level, age_group, age_min, age_max,
                              starts_at, duration_min, capacity, price_uzs) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000f1',
   'Тренировка X', 'group', 'beginner', 'kids', 8, 12, now() + interval '2 days', 90, 2, 100000),
  ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000f2',
   'Тренировка Y', 'group', 'amateur', 'adults', 18, 40, now() + interval '2 hours', 60, 10, 50000),
  ('00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000f1',
   'Тренировка Z', 'individual', 'advanced', 'adults', 18, 40, now() + interval '3 days', 60, 1, 300000);

create function pg_temp.login(p_uid uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
$$;

-- Локальная база может содержать другие данные: ленту считаем только по тестовому тренеру.
create function pg_temp.coach() returns uuid language sql as $$ select '00000000-0000-0000-0000-0000000000e1'::uuid $$;

-- ── Клиент A ──
select pg_temp.login('00000000-0000-0000-0000-0000000000e2');

select is((select count(*)::int from public.list_trainings() where coach_id = pg_temp.coach()), 3, 'лента показывает 3 тренировки');
select is((select count(*)::int from public.list_trainings(p_district => 'yunusobod') where coach_id = pg_temp.coach()), 1, 'фильтр по району');
select is((select count(*)::int from public.list_trainings(p_max_price => 100000) where coach_id = pg_temp.coach()), 2, 'фильтр по цене');
select is((select count(*)::int from public.list_trainings(p_level => 'advanced') where coach_id = pg_temp.coach()), 1, 'фильтр по уровню');
select is((select spots_left from public.list_trainings(p_id => '00000000-0000-0000-0000-0000000000a1')), 2, 'свободно 2 места');

select lives_ok($$ select public.book_training('00000000-0000-0000-0000-0000000000a1') $$, 'клиент записывается');
select throws_ok($$ select public.book_training('00000000-0000-0000-0000-0000000000a1') $$,
  '23505', 'already_booked', 'повторная запись запрещена');
select isnt((select my_booking_id from public.list_trainings(p_id => '00000000-0000-0000-0000-0000000000a1')), null,
  'лента знает о моей записи');
select is((select spots_left from public.list_trainings(p_id => '00000000-0000-0000-0000-0000000000a1')), 1, 'осталось 1 место');
select throws_ok($$ insert into public.bookings (training_id, client_id)
  values ('00000000-0000-0000-0000-0000000000a1', auth.uid()) $$, '42501', null, 'прямая вставка записи запрещена');

select lives_ok($$ select public.book_training('00000000-0000-0000-0000-0000000000a2') $$, 'запись на тренировку через 2 часа');
select throws_ok($$ select public.cancel_booking((select id from public.bookings
  where training_id = '00000000-0000-0000-0000-0000000000a2' and client_id = auth.uid())) $$,
  '22023', 'cancel_deadline_passed', 'отмена позже чем за 3 часа запрещена');

select is((select count(*)::int from public.my_bookings()), 2, 'мои записи');
select throws_ok($$ select public.training_attendees('00000000-0000-0000-0000-0000000000a1') $$,
  '42501', 'forbidden', 'клиент не видит список записавшихся');

-- ── Клиент B занимает последнее место ──
select pg_temp.login('00000000-0000-0000-0000-0000000000e3');
select lives_ok($$ select public.book_training('00000000-0000-0000-0000-0000000000a1') $$, 'B занимает последнее место');
select is((select count(*)::int from public.bookings), 1, 'B видит только свои записи');

-- ── Клиент C: мест нет ──
select pg_temp.login('00000000-0000-0000-0000-0000000000e4');
select throws_ok($$ select public.book_training('00000000-0000-0000-0000-0000000000a1') $$,
  '22023', 'training_full', 'на заполненную тренировку не записаться');

-- ── A отменяет, C записывается ──
select pg_temp.login('00000000-0000-0000-0000-0000000000e2');
select lives_ok($$ select public.cancel_booking((select id from public.bookings
  where training_id = '00000000-0000-0000-0000-0000000000a1' and client_id = auth.uid() and status = 'booked')) $$,
  'A отменяет запись заранее');
select throws_ok($$ select public.cancel_booking((select id from public.bookings
  where training_id = '00000000-0000-0000-0000-0000000000a1' and client_id = auth.uid())) $$,
  '22023', 'booking_not_active', 'повторная отмена той же записи');
select pg_temp.login('00000000-0000-0000-0000-0000000000e4');
select lives_ok($$ select public.book_training('00000000-0000-0000-0000-0000000000a1') $$, 'C записывается на освободившееся место');

-- ── Тренер ──
select pg_temp.login('00000000-0000-0000-0000-0000000000e1');
select throws_ok($$ select public.book_training('00000000-0000-0000-0000-0000000000a3') $$,
  '22023', 'own_training', 'тренер не записывается на свою тренировку');
select is((select count(*)::int from public.training_attendees('00000000-0000-0000-0000-0000000000a1')
  where status = 'booked' and phone is not null), 2, 'тренер видит записавшихся с телефонами');
select is((select booked_count from public.trainings t, lateral (select public.booked_count(t)) as c(booked_count)
  where t.id = '00000000-0000-0000-0000-0000000000a1'), 2, 'booked_count считает активные записи');

select throws_ok($$ select public.update_training('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000f1',
  'Тренировка X', 'group', 'beginner', 'kids', 8::smallint, 12::smallint, now() + interval '5 days', 90::smallint,
  2::smallint, 100000, '') $$, '22023', 'has_bookings', 'с записями нельзя менять время');
select throws_ok($$ select public.update_training('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000f1',
  'Тренировка X', 'group', 'beginner', 'kids', 8::smallint, 12::smallint,
  (select starts_at from public.trainings where id = '00000000-0000-0000-0000-0000000000a1'), 90::smallint,
  1::smallint, 100000, '') $$, '22023', 'capacity_below_booked', 'нельзя сделать мест меньше, чем записалось');
select lives_ok($$ select public.update_training('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000f1',
  'Тренировка X+', 'group', 'beginner', 'kids', 8::smallint, 12::smallint,
  (select starts_at from public.trainings where id = '00000000-0000-0000-0000-0000000000a1'), 90::smallint,
  5::smallint, 80000, 'Новое описание') $$, 'с записями можно менять название, снижать цену и добавлять места');
select throws_ok($$ select public.update_training('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000f1',
  'Тренировка X+', 'group', 'beginner', 'kids', 8::smallint, 12::smallint,
  (select starts_at from public.trainings where id = '00000000-0000-0000-0000-0000000000a1'), 90::smallint,
  5::smallint, 90000, 'Новое описание') $$, '22023', 'price_increase', 'с записями нельзя поднять цену');

select is(public.cancel_training('00000000-0000-0000-0000-0000000000a1', 'Дождь'), 1, 'тренер отменяет тренировку');
select is((select count(*)::int from public.bookings where training_id = '00000000-0000-0000-0000-0000000000a1'
  and status = 'cancelled_by_coach'), 2, 'записи переходят в cancelled_by_coach');

-- ── После отмены ──
select pg_temp.login('00000000-0000-0000-0000-0000000000e3');
select is((select count(*)::int from public.list_trainings() where coach_id = pg_temp.coach()), 2, 'отмененной тренировки нет в ленте');
select is((select status::text from public.list_trainings(p_id => '00000000-0000-0000-0000-0000000000a1')), 'cancelled',
  'карточка отмененной тренировки открывается по ссылке');
select is((select count(*)::int from public.coach_public_profile('00000000-0000-0000-0000-0000000000e1')), 1,
  'профиль тренера доступен клиенту');

select * from finish();
rollback;
