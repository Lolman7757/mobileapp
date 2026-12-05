-- Этап 4: push-уведомления, напоминания, посещаемость, авто-статус «прошла».
--
-- Как устроено:
--   1. Триггеры и фоновая задача кладут уведомления в очередь public.notifications.
--   2. pg_cron раз в минуту вызывает public.run_minutely_jobs(): напоминания за 2 часа,
--      статус completed, и если очередь не пуста — вызов Edge Function send-push через pg_net.
--   3. send-push забирает очередь (claim_notifications), отправляет в Expo Push API
--      и отмечает результат (complete_notifications).
-- Адрес проекта и секрет для вызова функции лежат в Vault (см. docs/SETUP.md).
-- Пока их нет (локально без настройки, в CI), уведомления копятся в очереди и не отправляются.

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- ─── Токены устройств ───────────────────────────────────────────────────────

create table public.push_tokens (
  token       text primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  platform    text not null check (platform in ('ios', 'android')),
  updated_at  timestamptz not null default now()
);

create index push_tokens_user_idx on public.push_tokens (user_id);

alter table public.push_tokens enable row level security;
revoke all on public.push_tokens from anon, authenticated;
-- Политик нет: таблица доступна только через RPC ниже и сервисной роли.

-- Устройство привязывается к текущему пользователю. Если на телефоне сменили аккаунт,
-- токен переходит к новому пользователю.
create function public.register_push_token(p_token text, p_platform text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (select 1 from public.profiles where id = auth.uid()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_token !~ '^Expo(nent)?PushToken\[.+\]$' or p_platform not in ('ios', 'android') then
    raise exception 'invalid_token' using errcode = '22023';
  end if;
  insert into public.push_tokens (token, user_id, platform)
  values (p_token, auth.uid(), p_platform)
  on conflict (token) do update
    set user_id = excluded.user_id, platform = excluded.platform, updated_at = now();
end;
$$;

-- При выходе из аккаунта устройство перестает получать уведомления.
create function public.unregister_push_token(p_token text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.push_tokens where token = p_token and user_id = auth.uid();
$$;

-- ─── Очередь уведомлений ────────────────────────────────────────────────────

create type public.notification_kind as enum (
  'booking_new',         -- тренеру: новая запись
  'booking_cancelled',   -- тренеру: клиент отменил запись
  'training_cancelled',  -- клиенту: тренер отменил тренировку
  'reminder',            -- клиенту: тренировка через 2 часа
  'coach_approved',      -- тренеру: анкета одобрена
  'coach_rejected'       -- тренеру: анкета отклонена
);

create table public.notifications (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  kind        public.notification_kind not null,
  data        jsonb not null default '{}'::jsonb,
  -- Защита от дублей (например, одно напоминание на запись).
  dedupe_key  text unique,
  created_at  timestamptz not null default now(),
  sent_at     timestamptz,
  attempts    smallint not null default 0,
  last_error  text
);

comment on table public.notifications is 'Очередь push-уведомлений. Тексты собирает Edge Function send-push на языке получателя.';

create index notifications_pending_idx on public.notifications (id) where sent_at is null;

alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;

create function public.enqueue_notification(
  p_user_id uuid, p_kind public.notification_kind, p_data jsonb, p_dedupe_key text default null
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, kind, data, dedupe_key)
  values (p_user_id, p_kind, p_data, p_dedupe_key)
  on conflict (dedupe_key) do nothing;
$$;

-- Данные тренировки для текста уведомления.
create function public.training_notification_data(p_training_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'training_id', t.id,
    'title', t.title,
    'starts_at', t.starts_at,
    'venue', v.name,
    'reason', t.cancel_reason
  )
  from public.trainings t
  join public.venues v on v.id = t.venue_id
  where t.id = p_training_id
$$;

-- Записи: тренеру о новой записи и об отмене клиентом, клиенту об отмене тренировки.
create function public.bookings_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_coach uuid;
  v_client text;
  v_data jsonb;
begin
  select coach_id into v_coach from public.trainings where id = new.training_id;
  select trim(first_name || ' ' || last_name) into v_client from public.profiles where id = new.client_id;
  v_data := public.training_notification_data(new.training_id) || jsonb_build_object('client', v_client);

  if tg_op = 'INSERT' and new.status = 'booked' then
    perform public.enqueue_notification(v_coach, 'booking_new', v_data, 'booking_new:' || new.id);
  elsif tg_op = 'UPDATE' and old.status = 'booked' and new.status = 'cancelled_by_client' then
    perform public.enqueue_notification(v_coach, 'booking_cancelled', v_data, 'booking_cancelled:' || new.id);
  elsif tg_op = 'UPDATE' and old.status = 'booked' and new.status = 'cancelled_by_coach' then
    perform public.enqueue_notification(new.client_id, 'training_cancelled', v_data, 'training_cancelled:' || new.id);
  end if;
  return new;
end;
$$;

create trigger bookings_notify
  after insert or update of status on public.bookings
  for each row execute function public.bookings_notify();

-- Анкета тренера: одобрена или отклонена.
create function public.coach_profiles_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'approved' then
      perform public.enqueue_notification(new.user_id, 'coach_approved', '{}'::jsonb);
    elsif new.status = 'rejected' then
      perform public.enqueue_notification(new.user_id, 'coach_rejected', jsonb_build_object('reason', new.reject_reason));
    end if;
  end if;
  return new;
end;
$$;

create trigger coach_profiles_notify
  after update of status on public.coach_profiles
  for each row execute function public.coach_profiles_notify();

-- ─── Посещаемость ───────────────────────────────────────────────────────────

-- Тренер отмечает «пришел / не пришел» с начала тренировки и до 48 часов после окончания.
create function public.mark_attendance(p_booking_id uuid, p_attended boolean)
returns public.bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_booking public.bookings;
  v_training public.trainings;
begin
  select b.* into v_booking from public.bookings b where b.id = p_booking_id for update;
  if v_booking is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  select t.* into v_training from public.trainings t where t.id = v_booking.training_id;
  if v_training.coach_id <> auth.uid() and not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_booking.status not in ('booked', 'attended', 'no_show') or v_training.status = 'cancelled' then
    raise exception 'booking_not_active' using errcode = '22023';
  end if;
  if now() < v_training.starts_at
     or now() > v_training.starts_at + make_interval(mins => v_training.duration_min + 48 * 60) then
    raise exception 'attendance_closed' using errcode = '22023';
  end if;

  update public.bookings
     set status = case when p_attended then 'attended' else 'no_show' end::public.booking_status
   where id = p_booking_id
  returning * into v_booking;
  return v_booking;
end;
$$;

-- Список записавшихся: порядок не меняется после отметки (раньше отмеченные уезжали вниз).
create or replace function public.training_attendees(p_training_id uuid)
returns table (
  booking_id   uuid,
  status       public.booking_status,
  booked_at    timestamptz,
  client_id    uuid,
  first_name   text,
  last_name    text,
  phone        text,
  avatar_url   text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.trainings where id = p_training_id and coach_id = auth.uid())
     and not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
  select b.id, b.status, b.created_at, p.id, p.first_name, p.last_name, p.phone, p.avatar_url
  from public.bookings b
  join public.profiles p on p.id = b.client_id
  where b.training_id = p_training_id
  order by (b.status in ('booked', 'attended', 'no_show')) desc, b.created_at, b.id;
end;
$$;

-- ─── Фоновые задачи ─────────────────────────────────────────────────────────

-- Забирает порцию неотправленных уведомлений вместе с языком и токенами получателя.
-- Вызывается только Edge Function send-push (сервисная роль).
create function public.claim_notifications(p_limit integer default 100)
returns table (id bigint, kind public.notification_kind, data jsonb, locale public.app_locale, tokens text[])
language sql
security definer
set search_path = ''
as $$
  with picked as (
    select n.id
      from public.notifications n
     where n.sent_at is null
       and n.attempts < 5
       and n.created_at > now() - interval '1 day'
     order by n.id
     limit least(greatest(p_limit, 1), 500)
     for update skip locked
  ),
  claimed as (
    update public.notifications n
       set attempts = n.attempts + 1
      from picked
     where n.id = picked.id
    returning n.id, n.kind, n.data, n.user_id
  )
  select c.id, c.kind, c.data, p.locale,
         coalesce((select array_agg(pt.token order by pt.updated_at desc)
                     from public.push_tokens pt where pt.user_id = c.user_id), '{}')
    from claimed c
    join public.profiles p on p.id = c.user_id
   order by c.id
$$;

-- Итог отправки: какие уведомления ушли, какие нет (с ошибкой), какие токены больше не действуют.
create function public.complete_notifications(p_sent bigint[], p_failed jsonb, p_dead_tokens text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.notifications set sent_at = now(), last_error = null where id = any (coalesce(p_sent, '{}'));
  update public.notifications n
     set last_error = f.value
    from jsonb_each_text(coalesce(p_failed, '{}'::jsonb)) f
   where n.id = f.key::bigint;
  delete from public.push_tokens where token = any (coalesce(p_dead_tokens, '{}'));
end;
$$;

create function public.run_minutely_jobs()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  -- Напоминание за 2 часа. Тем, кто записался позже чем за 2 часа до начала, не шлем.
  insert into public.notifications (user_id, kind, data, dedupe_key)
  select b.client_id, 'reminder', public.training_notification_data(t.id), 'reminder:' || b.id
    from public.bookings b
    join public.trainings t on t.id = b.training_id
   where b.status = 'booked'
     and t.status = 'published'
     and t.starts_at > now()
     and t.starts_at <= now() + interval '2 hours'
     and b.created_at <= t.starts_at - interval '2 hours'
  on conflict (dedupe_key) do nothing;

  -- Через 2 часа после окончания тренировка считается прошедшей.
  update public.trainings
     set status = 'completed'
   where status = 'published'
     and starts_at + make_interval(mins => duration_min + 120) < now();

  -- Отправка: будим Edge Function, если есть что отправлять и настроен адрес.
  if exists (select 1 from public.notifications where sent_at is null and attempts < 5
               and created_at > now() - interval '1 day') then
    select decrypted_secret into v_url from vault.decrypted_secrets where name = 'project_url';
    select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'push_cron_secret';
    if v_url is not null and v_secret is not null then
      perform net.http_post(
        url := v_url || '/functions/v1/send-push',
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', v_secret),
        body := '{}'::jsonb,
        timeout_milliseconds := 30000
      );
    end if;
  end if;
end;
$$;

select cron.schedule('mashq-minutely', '* * * * *', 'select public.run_minutely_jobs()');

-- ─── Статистика ─────────────────────────────────────────────────────────────

create or replace function public.admin_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'clients',             (select count(*) from public.profiles where role = 'client'),
    'coaches',             (select count(*) from public.profiles where role = 'coach'),
    'coaches_pending',     (select count(*) from public.coach_profiles where status = 'pending'),
    'coaches_approved',    (select count(*) from public.coach_profiles where status = 'approved'),
    'blocked',             (select count(*) from public.profiles where is_blocked),
    'new_users_7d',        (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'trainings_upcoming',  (select count(*) from public.trainings where status = 'published' and starts_at > now()),
    'trainings_hidden',    (select count(*) from public.trainings where is_hidden and starts_at > now()),
    'bookings_upcoming',   (select count(*) from public.bookings b join public.trainings t on t.id = b.training_id
                             where b.status = 'booked' and t.starts_at > now()),
    'bookings_7d',         (select count(*) from public.bookings where created_at > now() - interval '7 days'),
    'cancellations_7d',    (select count(*) from public.bookings
                             where status in ('cancelled_by_client', 'cancelled_by_coach')
                               and cancelled_at > now() - interval '7 days'),
    'attended_7d',         (select count(*) from public.bookings b join public.trainings t on t.id = b.training_id
                             where b.status = 'attended' and t.starts_at > now() - interval '7 days'),
    'no_shows_7d',         (select count(*) from public.bookings b join public.trainings t on t.id = b.training_id
                             where b.status = 'no_show' and t.starts_at > now() - interval '7 days'),
    'push_devices',        (select count(*) from public.push_tokens),
    'push_failed_24h',     (select count(*) from public.notifications
                             where sent_at is null and attempts >= 1 and created_at > now() - interval '1 day')
  );
end;
$$;

-- ─── Права ──────────────────────────────────────────────────────────────────

revoke execute on function
  public.register_push_token(text, text),
  public.unregister_push_token(text),
  public.mark_attendance(uuid, boolean),
  public.enqueue_notification(uuid, public.notification_kind, jsonb, text),
  public.training_notification_data(uuid),
  public.claim_notifications(integer),
  public.complete_notifications(bigint[], jsonb, text[]),
  public.run_minutely_jobs()
from public, anon, authenticated;

grant execute on function
  public.register_push_token(text, text),
  public.unregister_push_token(text),
  public.mark_attendance(uuid, boolean)
to authenticated;

grant execute on function
  public.claim_notifications(integer),
  public.complete_notifications(bigint[], jsonb, text[])
to service_role;
