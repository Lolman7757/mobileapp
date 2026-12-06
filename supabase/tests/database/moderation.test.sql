-- Тесты модерации и защит из ревью: телефон при онбординге, скрытие и блокировка отменяют записи,
-- напоминания, архивное место, адрес места с записями, одно уведомление на отмену серии.
-- Запуск: pnpm db:test
begin;
create extension if not exists pgtap with schema extensions;

select plan(22);

-- Тренер K (одобрен), клиенты M и N, админ, аккаунт без телефона E.
insert into auth.users (id, phone, email, aud, role) values
  ('00000000-0000-0000-0000-000000000501', '998000000051', null, 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-000000000502', '998000000052', null, 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-000000000503', '998000000053', null, 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-000000000504', null, 'admin5@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-000000000505', null, 'spam5@example.com', 'authenticated', 'authenticated');

insert into public.profiles (id, role, first_name, last_name, phone) values
  ('00000000-0000-0000-0000-000000000501', 'coach',  'Karim', 'K', '998000000051'),
  ('00000000-0000-0000-0000-000000000502', 'client', 'Malik', 'M', '998000000052'),
  ('00000000-0000-0000-0000-000000000503', 'client', 'Nodir', 'N', '998000000053'),
  ('00000000-0000-0000-0000-000000000504', 'admin',  'Admin', 'Five', null);

insert into public.coach_profiles (user_id, experience_years, bio, districts, status) values
  ('00000000-0000-0000-0000-000000000501', 5, 'Тренер по технике', array['yunusobod'], 'approved');

insert into public.venues (id, coach_id, name, address, district) values
  ('00000000-0000-0000-0000-0000000005f1', '00000000-0000-0000-0000-000000000501', 'Поле 1', 'ул. Навои, 1', 'yunusobod'),
  ('00000000-0000-0000-0000-0000000005f2', '00000000-0000-0000-0000-000000000501', 'Поле 2', 'ул. Навои, 2', 'yunusobod'),
  ('00000000-0000-0000-0000-0000000005f3', '00000000-0000-0000-0000-000000000501', 'Поле 3', 'ул. Навои, 3', 'yunusobod');

-- A, B — отдельные; S1..S3 — серия; R — через 90 минут (окно напоминания).
insert into public.trainings (id, coach_id, venue_id, title, type, level, age_group, age_min, age_max,
                              starts_at, duration_min, capacity, price_uzs, series_id) values
  ('00000000-0000-0000-0000-0000000005a1', '00000000-0000-0000-0000-000000000501', '00000000-0000-0000-0000-0000000005f1',
   'Тренировка A', 'group', 'beginner', 'adults', 18, 40, now() + interval '2 days', 60, 10, 50000, null),
  ('00000000-0000-0000-0000-0000000005a2', '00000000-0000-0000-0000-000000000501', '00000000-0000-0000-0000-0000000005f2',
   'Тренировка B', 'group', 'beginner', 'adults', 18, 40, now() + interval '3 days', 60, 10, 50000, null),
  ('00000000-0000-0000-0000-0000000005c1', '00000000-0000-0000-0000-000000000501', '00000000-0000-0000-0000-0000000005f3',
   'Серия S', 'group', 'beginner', 'adults', 18, 40, now() + interval '4 days', 60, 10, 0, '00000000-0000-0000-0000-0000000005ee'),
  ('00000000-0000-0000-0000-0000000005c2', '00000000-0000-0000-0000-000000000501', '00000000-0000-0000-0000-0000000005f3',
   'Серия S', 'group', 'beginner', 'adults', 18, 40, now() + interval '11 days', 60, 10, 0, '00000000-0000-0000-0000-0000000005ee'),
  ('00000000-0000-0000-0000-0000000005c3', '00000000-0000-0000-0000-000000000501', '00000000-0000-0000-0000-0000000005f3',
   'Серия S', 'group', 'beginner', 'adults', 18, 40, now() + interval '18 days', 60, 10, 0, '00000000-0000-0000-0000-0000000005ee'),
  ('00000000-0000-0000-0000-0000000005d1', '00000000-0000-0000-0000-000000000501', '00000000-0000-0000-0000-0000000005f1',
   'Скорая R', 'group', 'beginner', 'adults', 18, 40, now() + interval '90 minutes', 60, 10, 0, null);

insert into public.bookings (id, training_id, client_id, created_at) values
  ('00000000-0000-0000-0000-0000000005b1', '00000000-0000-0000-0000-0000000005a1', '00000000-0000-0000-0000-000000000502', now()),
  ('00000000-0000-0000-0000-0000000005b2', '00000000-0000-0000-0000-0000000005a2', '00000000-0000-0000-0000-000000000502', now()),
  ('00000000-0000-0000-0000-0000000005b3', '00000000-0000-0000-0000-0000000005a2', '00000000-0000-0000-0000-000000000503', now()),
  ('00000000-0000-0000-0000-0000000005b4', '00000000-0000-0000-0000-0000000005c1', '00000000-0000-0000-0000-000000000503', now()),
  ('00000000-0000-0000-0000-0000000005b5', '00000000-0000-0000-0000-0000000005c2', '00000000-0000-0000-0000-000000000503', now()),
  ('00000000-0000-0000-0000-0000000005b6', '00000000-0000-0000-0000-0000000005c3', '00000000-0000-0000-0000-000000000503', now()),
  ('00000000-0000-0000-0000-0000000005b7', '00000000-0000-0000-0000-0000000005d1', '00000000-0000-0000-0000-000000000503', now() - interval '1 day');

create function pg_temp.login(p_uid text) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims',
                    json_build_object('sub', '00000000-0000-0000-0000-000000000' || p_uid, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.as_postgres() returns void language sql as $$
  select set_config('role', 'postgres', true), set_config('request.jwt.claims', '', true);
$$;
create function pg_temp.notes(p_uid text, p_kind text) returns int language sql security definer as $$
  select count(*)::int from public.notifications
   where user_id = ('00000000-0000-0000-0000-000000000' || p_uid)::uuid and kind::text = p_kind
$$;
create function pg_temp.status(p_booking text) returns text language sql security definer as $$
  select status::text from public.bookings where id = ('00000000-0000-0000-0000-0000000005' || p_booking)::uuid
$$;

-- ─── Онбординг без телефона ─────────────────────────────────────────────────
select pg_temp.login('505');
select throws_ok($$ select public.complete_onboarding('client', 'Spam', 'Bot') $$,
  '42501', 'phone_required', 'аккаунт без телефона не проходит онбординг');

-- ─── Напоминание: скрытые тренировки пропускаются ───────────────────────────
select pg_temp.as_postgres();
update public.trainings set is_hidden = true where id = '00000000-0000-0000-0000-0000000005d1';
select public.run_minutely_jobs();
select is(pg_temp.notes('503', 'reminder'), 0, 'по скрытой тренировке напоминание не приходит');
update public.trainings set is_hidden = false where id = '00000000-0000-0000-0000-0000000005d1';
select public.run_minutely_jobs();
select is(pg_temp.notes('503', 'reminder'), 1, 'по обычной тренировке напоминание приходит');

-- ─── Архивное место и адрес места с записями ────────────────────────────────
select pg_temp.login('501');
update public.venues set is_archived = true where id = '00000000-0000-0000-0000-0000000005f1';
select lives_ok($$ select public.update_training('00000000-0000-0000-0000-0000000005a1', '00000000-0000-0000-0000-0000000005f1',
  'Тренировка A2', 'group', 'beginner', 'adults', 18::smallint, 40::smallint,
  (select starts_at from public.trainings where id = '00000000-0000-0000-0000-0000000005a1'), 60::smallint,
  10::smallint, 50000, '') $$, 'тренировку на архивном месте можно править, если место не меняется');
select is((select title from public.trainings where id = '00000000-0000-0000-0000-0000000005a1'), 'Тренировка A2', 'название изменилось');
select throws_ok($$ select public.update_training('00000000-0000-0000-0000-0000000005a2', '00000000-0000-0000-0000-0000000005f1',
  'Тренировка B', 'group', 'beginner', 'adults', 18::smallint, 40::smallint,
  (select starts_at from public.trainings where id = '00000000-0000-0000-0000-0000000005a2'), 60::smallint,
  10::smallint, 50000, '') $$, '22023', 'invalid_venue', 'перенести тренировку на архивное место нельзя');

select throws_ok($$ update public.venues set address = 'ул. Другая, 5' where id = '00000000-0000-0000-0000-0000000005f2' $$,
  '22023', 'venue_has_bookings', 'адрес места с записями не меняется');
select lives_ok($$ update public.venues set name = 'Поле 2 (крытое)' where id = '00000000-0000-0000-0000-0000000005f2' $$,
  'название места с записями можно уточнить');
update public.venues set is_archived = false where id = '00000000-0000-0000-0000-0000000005f1';

-- ─── Отмена серии: одно уведомление клиенту ─────────────────────────────────
select is(public.cancel_training('00000000-0000-0000-0000-0000000005c1', 'Ремонт поля', true), 3, 'отменена вся серия');
select is((select count(*)::int from public.bookings where client_id = '00000000-0000-0000-0000-000000000503'
  and status = 'cancelled_by_coach'), 3, 'все записи серии отменены');
select is(pg_temp.notes('503', 'training_cancelled'), 1, 'клиент получил одно уведомление на серию');
select pg_temp.as_postgres();
select is((select data->>'training_id' from public.notifications
            where user_id = '00000000-0000-0000-0000-000000000503' and kind = 'training_cancelled'),
  '00000000-0000-0000-0000-0000000005c1', 'уведомление о ближайшей тренировке серии');

-- ─── Скрытие тренировки админом ─────────────────────────────────────────────
select pg_temp.login('504');
select lives_ok($$ select public.admin_set_training_hidden('00000000-0000-0000-0000-0000000005a1', true) $$, 'админ скрывает тренировку');
select is(pg_temp.status('b1'), 'cancelled_by_admin', 'запись на скрытую тренировку отменена');
select is(pg_temp.notes('502', 'training_cancelled'), 1, 'клиент получил уведомление об отмене');

-- ─── Блокировка клиента ─────────────────────────────────────────────────────
select is(pg_temp.notes('501', 'booking_cancelled'), 0, 'до блокировки тренеру отмен не было');
select lives_ok($$ select public.admin_set_blocked('00000000-0000-0000-0000-000000000502', true) $$, 'админ блокирует клиента M');
select is(pg_temp.status('b2'), 'cancelled_by_admin', 'запись заблокированного клиента отменена');
select is(pg_temp.notes('501', 'booking_cancelled'), 1, 'тренер узнал, что место освободилось');
select is(pg_temp.notes('502', 'training_cancelled'), 1, 'заблокированному клиенту новых уведомлений нет');

-- ─── Блокировка тренера ─────────────────────────────────────────────────────
select lives_ok($$ select public.admin_set_blocked('00000000-0000-0000-0000-000000000501', true) $$, 'админ блокирует тренера');
select is(pg_temp.status('b3'), 'cancelled_by_admin', 'записи к заблокированному тренеру отменены');

select * from finish();
rollback;
