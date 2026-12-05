-- Тесты уведомлений, напоминаний, посещаемости и авто-статуса. Запуск: pnpm db:test
begin;
create extension if not exists pgtap with schema extensions;

select plan(40);

-- Тренер K (одобрен), тренер P (на проверке), клиенты M и N, админ.
insert into auth.users (id, phone, aud, role) values
  ('00000000-0000-0000-0000-000000000401', '998000000031', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-000000000402', '998000000032', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-000000000403', '998000000033', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-000000000404', '998000000034', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-000000000405', null,           'authenticated', 'authenticated');

insert into public.profiles (id, role, first_name, last_name, phone, locale) values
  ('00000000-0000-0000-0000-000000000401', 'coach',  'Karim', 'K', '998000000031', 'uz'),
  ('00000000-0000-0000-0000-000000000402', 'client', 'Malik', 'M', '998000000032', 'ru'),
  ('00000000-0000-0000-0000-000000000403', 'client', 'Nodir', 'N', '998000000033', 'ru'),
  ('00000000-0000-0000-0000-000000000404', 'coach',  'Pulat', 'P', '998000000034', 'ru'),
  ('00000000-0000-0000-0000-000000000405', 'admin',  'Admin', 'Two', null, 'ru');

insert into public.coach_profiles (user_id, experience_years, bio, districts, status) values
  ('00000000-0000-0000-0000-000000000401', 5, 'Тренер по технике', array['yunusobod'], 'approved'),
  ('00000000-0000-0000-0000-000000000404', 2, 'Новый тренер с опытом', array['chilonzor'], 'pending');

insert into public.venues (id, coach_id, name, address, district) values
  ('00000000-0000-0000-0000-0000000004f1', '00000000-0000-0000-0000-000000000401', 'Поле K', 'ул. Амира Темура, 1', 'yunusobod');

-- F — через 3 дня; R — через 90 минут (окно напоминания); S — началась 30 минут назад;
-- O — закончилась 3 дня назад (окно отметки закрыто).
insert into public.trainings (id, coach_id, venue_id, title, type, level, age_group, age_min, age_max,
                              starts_at, duration_min, capacity, price_uzs) values
  ('00000000-0000-0000-0000-0000000004a1', '00000000-0000-0000-0000-000000000401', '00000000-0000-0000-0000-0000000004f1',
   'Будущая F', 'group', 'beginner', 'adults', 18, 40, now() + interval '3 days', 60, 10, 50000),
  ('00000000-0000-0000-0000-0000000004a2', '00000000-0000-0000-0000-000000000401', '00000000-0000-0000-0000-0000000004f1',
   'Скорая R', 'group', 'beginner', 'adults', 18, 40, now() + interval '90 minutes', 60, 10, 50000),
  ('00000000-0000-0000-0000-0000000004a3', '00000000-0000-0000-0000-000000000401', '00000000-0000-0000-0000-0000000004f1',
   'Идет S', 'group', 'beginner', 'adults', 18, 40, now() - interval '30 minutes', 60, 10, 50000),
  ('00000000-0000-0000-0000-0000000004a4', '00000000-0000-0000-0000-000000000401', '00000000-0000-0000-0000-0000000004f1',
   'Старая O', 'group', 'beginner', 'adults', 18, 40, now() - interval '3 days', 60, 10, 50000);

-- Записи напрямую (в обход RPC), чтобы задать время создания.
insert into public.bookings (id, training_id, client_id, created_at) values
  ('00000000-0000-0000-0000-0000000004b1', '00000000-0000-0000-0000-0000000004a2', '00000000-0000-0000-0000-000000000402', now() - interval '1 day'),
  ('00000000-0000-0000-0000-0000000004b2', '00000000-0000-0000-0000-0000000004a2', '00000000-0000-0000-0000-000000000403', now()),
  ('00000000-0000-0000-0000-0000000004b3', '00000000-0000-0000-0000-0000000004a3', '00000000-0000-0000-0000-000000000402', now() - interval '1 day'),
  ('00000000-0000-0000-0000-0000000004b4', '00000000-0000-0000-0000-0000000004a4', '00000000-0000-0000-0000-000000000402', now() - interval '4 days');

create function pg_temp.login(p_uid uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.as_postgres() returns void language sql as $$
  select set_config('role', 'postgres', true), set_config('request.jwt.claims', '', true);
$$;
-- Уведомления тестовых пользователей (локальная база может содержать другие данные).
create function pg_temp.notes(p_uid text, p_kind text) returns int language sql as $$
  select count(*)::int from public.notifications
   where user_id = ('00000000-0000-0000-0000-000000000' || p_uid)::uuid and kind::text = p_kind
$$;

select is(pg_temp.notes('401', 'booking_new'), 4, 'прямые вставки записей тоже ставят уведомления тренеру');
delete from public.notifications where user_id in (select id from public.profiles where phone like '99800000003%');

-- ── Токены ──
select pg_temp.login('00000000-0000-0000-0000-000000000402');
select lives_ok($$ select public.register_push_token('ExponentPushToken[aaa]', 'android') $$, 'клиент регистрирует устройство');
select throws_ok($$ select public.register_push_token('garbage', 'android') $$, '22023', 'invalid_token', 'неверный токен');
select throws_ok($$ select * from public.push_tokens $$, '42501', null, 'таблица токенов закрыта для клиентов');
select throws_ok($$ select * from public.notifications $$, '42501', null, 'очередь уведомлений закрыта для клиентов');
select throws_ok($$ select * from public.claim_notifications(10) $$, '42501', null, 'клиент не может забрать очередь');

select pg_temp.login('00000000-0000-0000-0000-000000000403');
select lives_ok($$ select public.register_push_token('ExponentPushToken[aaa]', 'ios') $$, 'тот же телефон под другим аккаунтом');
select lives_ok($$ select public.unregister_push_token('ExponentPushToken[aaa]') $$, 'выход из аккаунта');

select pg_temp.login('00000000-0000-0000-0000-000000000402');
select lives_ok($$ select public.register_push_token('ExponentPushToken[aaa]', 'android') $$, 'снова вход клиентом M');
select lives_ok($$ select public.register_push_token('ExpoPushToken[bbb]', 'ios') $$, 'второе устройство M');
select lives_ok($$ select public.unregister_push_token('ExpoPushToken[zzz]') $$, 'чужой или несуществующий токен: без ошибки');

select pg_temp.as_postgres();
select is((select count(*)::int from public.push_tokens where user_id = '00000000-0000-0000-0000-000000000402'), 2,
  'у M два устройства');
select is((select count(*)::int from public.push_tokens where user_id = '00000000-0000-0000-0000-000000000403'), 0,
  'у N устройств нет: токен перешел к M');

-- ── Запись и отмена ──
select pg_temp.login('00000000-0000-0000-0000-000000000403');
select lives_ok($$ select public.book_training('00000000-0000-0000-0000-0000000004a1') $$, 'N записывается на F');
select lives_ok($$ select public.cancel_booking((select id from public.bookings
  where training_id = '00000000-0000-0000-0000-0000000004a1' and client_id = auth.uid() and status = 'booked')) $$,
  'N отменяет запись');
select pg_temp.login('00000000-0000-0000-0000-000000000402');
select lives_ok($$ select public.book_training('00000000-0000-0000-0000-0000000004a1') $$, 'M записывается на F');

select pg_temp.as_postgres();
select is(pg_temp.notes('401', 'booking_new'), 2, 'тренеру пришли 2 уведомления о новой записи');
select is(pg_temp.notes('401', 'booking_cancelled'), 1, 'и одно об отмене');
select is((select data->>'client' from public.notifications
  where user_id = '00000000-0000-0000-0000-000000000401' and kind = 'booking_cancelled'), 'Nodir N',
  'в уведомлении имя клиента');

select pg_temp.login('00000000-0000-0000-0000-000000000401');
select is(public.cancel_training('00000000-0000-0000-0000-0000000004a1', 'Ремонт поля'), 1, 'тренер отменяет F');
select pg_temp.as_postgres();
select is(pg_temp.notes('402', 'training_cancelled'), 1, 'M получает уведомление об отмене');
select is(pg_temp.notes('403', 'training_cancelled'), 0, 'N уже отменил сам и уведомление не получает');
select is((select data->>'reason' from public.notifications
  where user_id = '00000000-0000-0000-0000-000000000402' and kind = 'training_cancelled'), 'Ремонт поля',
  'в уведомлении причина отмены');

-- ── Анкета тренера ──
select pg_temp.login('00000000-0000-0000-0000-000000000405');
select lives_ok($$ select public.admin_review_coach('00000000-0000-0000-0000-000000000404', true) $$, 'админ одобряет P');
select pg_temp.as_postgres();
select is(pg_temp.notes('404', 'coach_approved'), 1, 'P получает уведомление об одобрении');

-- ── Фоновая задача ──
select lives_ok($$ select public.run_minutely_jobs() $$, 'фоновая задача работает и без настроек Vault');
select lives_ok($$ select public.run_minutely_jobs() $$, 'повторный запуск');
select is((select count(*)::int from public.notifications where kind = 'reminder'
  and dedupe_key = 'reminder:00000000-0000-0000-0000-0000000004b1'), 1, 'напоминание M ровно одно');
select is((select count(*)::int from public.notifications where kind = 'reminder'
  and dedupe_key = 'reminder:00000000-0000-0000-0000-0000000004b2'), 0, 'записавшемуся позже чем за 2 часа не напоминаем');
select is((select status::text from public.trainings where id = '00000000-0000-0000-0000-0000000004a4'), 'completed',
  'старая тренировка получила статус completed');
select is((select status::text from public.trainings where id = '00000000-0000-0000-0000-0000000004a3'), 'published',
  'идущая тренировка еще published');

-- ── Посещаемость ──
select pg_temp.login('00000000-0000-0000-0000-000000000401');
select throws_ok($$ select public.mark_attendance('00000000-0000-0000-0000-0000000004b1', true) $$,
  '22023', 'attendance_closed', 'до начала отмечать нельзя');
select is((public.mark_attendance('00000000-0000-0000-0000-0000000004b3', false)).status::text, 'no_show',
  'тренер отмечает неявку');
select is((public.mark_attendance('00000000-0000-0000-0000-0000000004b3', true)).status::text, 'attended',
  'и может исправить на «пришел»');
select throws_ok($$ select public.mark_attendance('00000000-0000-0000-0000-0000000004b4', true) $$,
  '22023', 'attendance_closed', 'через 48 часов после окончания отмечать нельзя');

select pg_temp.login('00000000-0000-0000-0000-000000000402');
select throws_ok($$ select public.mark_attendance('00000000-0000-0000-0000-0000000004b3', true) $$,
  '42501', 'forbidden', 'клиент не отмечает посещаемость');

-- ── Отправка (как Edge Function) ──
select set_config('role', 'service_role', true);
select is((select cardinality(tokens) from public.claim_notifications(500)
  where data->>'training_id' = '00000000-0000-0000-0000-0000000004a1' and kind = 'training_cancelled'),
  2, 'очередь отдает оба токена получателя');
select pg_temp.as_postgres();
select ok((select bool_and(attempts = 1) from public.notifications
  where user_id in (select id from public.profiles where phone like '99800000003%')), 'попытка засчитана');

select set_config('role', 'service_role', true);
select lives_ok($$ select public.complete_notifications(
  (select array_agg(id) from public.notifications where kind = 'training_cancelled'
     and user_id = '00000000-0000-0000-0000-000000000402'),
  '{}'::jsonb, array['ExponentPushToken[aaa]']) $$, 'отметка результата');
select pg_temp.as_postgres();
select is((select count(*)::int from public.push_tokens where user_id = '00000000-0000-0000-0000-000000000402'), 1,
  'недействительный токен удален');

select * from finish();
rollback;
