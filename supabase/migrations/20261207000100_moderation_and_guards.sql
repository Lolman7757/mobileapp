-- Исправления по ревью:
--   * онбординг только для аккаунтов с подтвержденным телефоном;
--   * скрытие тренировки и блокировка пользователя отменяют активные записи (с уведомлением);
--   * напоминания не уходят по скрытым тренировкам и заблокированным пользователям;
--   * архивное место не мешает править тренировку, если место не меняется;
--   * при записях нельзя менять адрес места и поднимать цену;
--   * отмена серии присылает клиенту одно уведомление, а не по одному на тренировку;
--   * контакт поддержки в настройках.

-- ─── Онбординг только с телефоном ───────────────────────────────────────────
-- Регистрация в приложении идет по SMS. Аккаунт без телефона (например, созданный через email)
-- не может стать клиентом или тренером: так нельзя обойти проверку номера.

create or replace function public.complete_onboarding(
  p_role              public.user_role,
  p_first_name        text,
  p_last_name         text,
  p_locale            public.app_locale default 'ru',
  p_avatar_url        text default null,
  p_experience_years  smallint default null,
  p_bio               text default null,
  p_districts         text[] default null,
  p_certificate_path  text default null
)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if p_role not in ('client', 'coach') then
    raise exception 'invalid_role' using errcode = '22023';
  end if;
  if not exists (select 1 from auth.users where id = v_uid and coalesce(phone, '') <> '') then
    raise exception 'phone_required' using errcode = '42501';
  end if;
  if exists (select 1 from public.profiles where id = v_uid) then
    raise exception 'already_onboarded' using errcode = '23505';
  end if;
  if p_certificate_path is not null and split_part(p_certificate_path, '/', 1) <> v_uid::text then
    raise exception 'invalid_certificate_path' using errcode = '22023';
  end if;

  insert into public.profiles (id, role, first_name, last_name, phone, avatar_url, locale)
  select v_uid, p_role, btrim(p_first_name), btrim(p_last_name), u.phone, p_avatar_url, p_locale
  from auth.users u
  where u.id = v_uid
  returning * into v_profile;

  if p_role = 'coach' then
    if p_experience_years is null or p_bio is null or p_districts is null then
      raise exception 'coach_fields_required' using errcode = '22023';
    end if;
    insert into public.coach_profiles (user_id, experience_years, bio, districts, certificate_path)
    values (v_uid, p_experience_years, btrim(p_bio), p_districts, p_certificate_path);
  end if;

  return v_profile;
end;
$$;

-- ─── Модерация отменяет записи ──────────────────────────────────────────────

create or replace function public.admin_set_training_hidden(p_id uuid, p_hidden boolean)
returns public.trainings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.trainings;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.trainings set is_hidden = p_hidden where id = p_id returning * into v_row;
  if v_row is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  -- Скрытая тренировка недоступна клиентам: активные записи на будущее отменяются, клиенты получают push.
  if p_hidden and v_row.starts_at > now() then
    update public.bookings
       set status = 'cancelled_by_admin', cancelled_at = now()
     where training_id = p_id and status = 'booked';
  end if;
  return v_row;
end;
$$;

create or replace function public.admin_set_blocked(p_user_id uuid, p_blocked boolean)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.profiles;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'cannot_block_self' using errcode = '22023';
  end if;
  update public.profiles
     set is_blocked = p_blocked
   where id = p_user_id and role <> 'admin'
  returning * into v_row;
  if v_row is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if p_blocked then
    -- Записи самого пользователя: место освобождается, тренер получает push об отмене.
    -- Записи на тренировки заблокированного тренера: клиенты получают push об отмене.
    update public.bookings b
       set status = 'cancelled_by_admin', cancelled_at = now()
      from public.trainings t
     where t.id = b.training_id
       and b.status = 'booked'
       and t.starts_at > now()
       and (b.client_id = p_user_id or t.coach_id = p_user_id);
  end if;
  return v_row;
end;
$$;

-- Уведомления о записях. Отмена серии тренером — одно уведомление клиенту на серию.
-- Отмена администрацией: если заблокирован клиент, сообщаем тренеру, иначе клиенту.
create or replace function public.bookings_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_coach uuid;
  v_series uuid;
  v_client text;
  v_client_blocked boolean;
  v_data jsonb;
begin
  select coach_id, series_id into v_coach, v_series from public.trainings where id = new.training_id;
  select trim(first_name || ' ' || last_name), is_blocked into v_client, v_client_blocked
    from public.profiles where id = new.client_id;
  v_data := public.training_notification_data(new.training_id) || jsonb_build_object('client', v_client);

  if tg_op = 'INSERT' and new.status = 'booked' then
    perform public.enqueue_notification(v_coach, 'booking_new', v_data, 'booking_new:' || new.id);
  elsif tg_op = 'UPDATE' and old.status = 'booked' and new.status = 'cancelled_by_client' then
    perform public.enqueue_notification(v_coach, 'booking_cancelled', v_data, 'booking_cancelled:' || new.id);
  elsif tg_op = 'UPDATE' and old.status = 'booked' and new.status = 'cancelled_by_coach' then
    perform public.enqueue_notification(
      new.client_id, 'training_cancelled', v_data,
      case
        -- Одна транзакция отмены серии → одно уведомление клиенту (о ближайшей тренировке серии).
        when v_series is not null then 'training_cancelled:' || v_series || ':' || new.client_id || ':' || txid_current()
        else 'training_cancelled:' || new.id
      end
    );
  elsif tg_op = 'UPDATE' and old.status = 'booked' and new.status = 'cancelled_by_admin' then
    if v_client_blocked then
      perform public.enqueue_notification(v_coach, 'booking_cancelled', v_data, 'booking_cancelled:' || new.id);
    else
      perform public.enqueue_notification(
        new.client_id, 'training_cancelled', v_data - 'reason', 'training_cancelled:' || new.id
      );
    end if;
  end if;
  return new;
end;
$$;

-- Отмена серии: тренировки отменяются по порядку начала, чтобы в единственном уведомлении
-- оказалась ближайшая тренировка.
create or replace function public.cancel_training(p_id uuid, p_reason text, p_whole_series boolean default false)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.trainings;
  v_count integer := 0;
  v_target uuid;
begin
  if coalesce(btrim(p_reason), '') = '' then
    raise exception 'reason_required' using errcode = '22023';
  end if;
  if public.is_blocked() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select * into v_row from public.trainings where id = p_id and coach_id = auth.uid();
  if v_row is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_row.status <> 'published' or v_row.starts_at <= now() then
    raise exception 'not_cancellable' using errcode = '22023';
  end if;

  -- По одной тренировке в порядке начала: первое уведомление серии — о ближайшей.
  for v_target in
    select id from public.trainings
     where coach_id = auth.uid()
       and status = 'published'
       and starts_at > now()
       and (
         id = p_id
         or (p_whole_series and v_row.series_id is not null
             and series_id = v_row.series_id and starts_at >= v_row.starts_at)
       )
     order by starts_at
  loop
    update public.trainings set status = 'cancelled', cancel_reason = btrim(p_reason) where id = v_target;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- ─── Напоминания только по действующим записям ──────────────────────────────

create or replace function public.run_minutely_jobs()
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
  -- Скрытые тренировки и заблокированных пользователей пропускаем.
  insert into public.notifications (user_id, kind, data, dedupe_key)
  select b.client_id, 'reminder', public.training_notification_data(t.id), 'reminder:' || b.id
    from public.bookings b
    join public.trainings t on t.id = b.training_id
    join public.profiles coach on coach.id = t.coach_id
    join public.profiles client on client.id = b.client_id
   where b.status = 'booked'
     and t.status = 'published'
     and not t.is_hidden
     and not coach.is_blocked
     and not client.is_blocked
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

-- ─── Правка тренировки: архивное место, цена ────────────────────────────────

create or replace function public.update_training(
  p_id            uuid,
  p_venue_id      uuid,
  p_title         text,
  p_type          public.training_type,
  p_level         public.training_level,
  p_age_group     public.age_group,
  p_age_min       smallint,
  p_age_max       smallint,
  p_starts_at     timestamptz,
  p_duration_min  smallint,
  p_capacity      smallint,
  p_price_uzs     integer,
  p_description   text default ''
)
returns public.trainings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.trainings;
begin
  perform public.assert_approved_coach();

  select * into v_row from public.trainings where id = p_id and coach_id = auth.uid() for update;
  if v_row is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  -- Новое место должно быть своим и не в архиве. Прежнее место оставить можно, даже если оно в архиве.
  if p_venue_id is distinct from v_row.venue_id then
    perform public.assert_own_venue(p_venue_id);
  end if;
  if v_row.status <> 'published' or v_row.starts_at <= now() then
    raise exception 'not_editable' using errcode = '22023';
  end if;
  if p_starts_at <= now() then
    raise exception 'starts_in_past' using errcode = '22023';
  end if;

  update public.trainings
     set venue_id = p_venue_id,
         title = btrim(p_title),
         description = btrim(coalesce(p_description, '')),
         type = p_type,
         level = p_level,
         age_group = p_age_group,
         age_min = p_age_min,
         age_max = p_age_max,
         starts_at = p_starts_at,
         duration_min = p_duration_min,
         capacity = p_capacity,
         price_uzs = p_price_uzs
   where id = p_id
  returning * into v_row;
  return v_row;
end;
$$;

-- С записями нельзя поднять цену: клиент записывался на другие условия. Снизить можно.
create or replace function public.trainings_guard_booked_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_booked integer;
begin
  v_booked := public.booked_count(new);
  if v_booked = 0 then
    return new;
  end if;
  if new.starts_at is distinct from old.starts_at
     or new.duration_min is distinct from old.duration_min
     or new.venue_id is distinct from old.venue_id then
    raise exception 'has_bookings' using errcode = '22023';
  end if;
  if new.capacity < v_booked then
    raise exception 'capacity_below_booked' using errcode = '22023';
  end if;
  if new.price_uzs > old.price_uzs then
    raise exception 'price_increase' using errcode = '22023';
  end if;
  return new;
end;
$$;

drop trigger trainings_guard_booked_changes on public.trainings;
create trigger trainings_guard_booked_changes
  before update of starts_at, duration_min, venue_id, capacity, price_uzs on public.trainings
  for each row
  when (new.status = 'published')
  execute function public.trainings_guard_booked_changes();

-- ─── Место с записями: адрес не меняется ────────────────────────────────────
-- Иначе тренер обходит правило «с записями место не меняется», поменяв адрес самого места.
-- Название можно уточнить (опечатка), архивировать можно: тренировки остаются на месте.

create function public.venues_guard_booked_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (new.address, new.district, new.lat, new.lng) is distinct from (old.address, old.district, old.lat, old.lng)
     and exists (
       select 1 from public.trainings t
        where t.venue_id = new.id
          and t.status = 'published'
          and t.starts_at > now()
          and public.booked_count(t) > 0
     ) then
    raise exception 'venue_has_bookings' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger venues_guard_booked_changes
  before update of address, district, lat, lng on public.venues
  for each row execute function public.venues_guard_booked_changes();

revoke execute on function public.venues_guard_booked_changes() from public, anon, authenticated;

-- ─── Статистика: отмены администрацией тоже отмены ──────────────────────────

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
                             where status in ('cancelled_by_client', 'cancelled_by_coach', 'cancelled_by_admin')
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

-- ─── Контакт поддержки ──────────────────────────────────────────────────────
-- Telegram-имя без @. Пустая строка — кнопка поддержки в приложении не показывается.

insert into public.app_settings (key, value) values ('support_telegram', '""'::jsonb)
on conflict (key) do nothing;
