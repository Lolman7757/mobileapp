-- Этап 3: записи клиентов на тренировки, лента, профиль тренера.
-- Запись и отмена только через RPC. Защита от перебронирования: блокировка строки тренировки (FOR UPDATE).

-- ─── Настройки ──────────────────────────────────────────────────────────────

create table public.app_settings (
  key    text primary key,
  value  jsonb not null
);

comment on table public.app_settings is 'Настройки бизнес-правил. Меняются вручную в SQL или будущей админкой.';

insert into public.app_settings (key, value) values
  ('client_cancel_hours', '3'::jsonb);

alter table public.app_settings enable row level security;
revoke all on public.app_settings from anon, authenticated;
grant select on public.app_settings to authenticated;
create policy "app_settings: читать все" on public.app_settings for select to authenticated using (true);

create function public.setting_int(p_key text, p_default integer)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select (value #>> '{}')::integer from public.app_settings where key = p_key), p_default)
$$;

-- ─── Записи ─────────────────────────────────────────────────────────────────

create type public.booking_status as enum (
  'booked', 'cancelled_by_client', 'cancelled_by_coach', 'attended', 'no_show'
);

create table public.bookings (
  id            uuid primary key default gen_random_uuid(),
  training_id   uuid not null references public.trainings (id) on delete cascade,
  client_id     uuid not null references public.profiles (id) on delete cascade,
  status        public.booking_status not null default 'booked',
  created_at    timestamptz not null default now(),
  cancelled_at  timestamptz
);

-- Одна активная запись клиента на тренировку. Отмененные записи не мешают записаться снова.
create unique index bookings_active_unique on public.bookings (training_id, client_id) where status = 'booked';
create index bookings_client_idx on public.bookings (client_id, created_at desc);
create index bookings_training_idx on public.bookings (training_id) where status = 'booked';

alter table public.bookings enable row level security;
revoke all on public.bookings from anon, authenticated;
grant select on public.bookings to authenticated;

create policy "bookings: свои, тренера тренировки или админ"
  on public.bookings for select to authenticated
  using (
    client_id = (select auth.uid())
    or (select public.is_admin())
    or exists (select 1 from public.trainings t where t.id = training_id and t.coach_id = (select auth.uid()))
  );

-- Число активных записей. Доступно в select как вычисляемое поле: trainings?select=*,booked_count
create function public.booked_count(t public.trainings)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.bookings b where b.training_id = t.id and b.status = 'booked'
$$;

-- ─── RPC: запись и отмена ───────────────────────────────────────────────────

create function public.book_training(p_training_id uuid)
returns public.bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_training public.trainings;
  v_booking public.bookings;
begin
  if not exists (select 1 from public.profiles where id = v_uid and not is_blocked) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  -- Блокируем тренировку: параллельные записи на нее выполняются по очереди.
  select * into v_training from public.trainings where id = p_training_id for update;

  if v_training is null or v_training.is_hidden then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_training.coach_id = v_uid then
    raise exception 'own_training' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.profiles p join public.coach_profiles c on c.user_id = p.id
    where p.id = v_training.coach_id and not p.is_blocked and c.status = 'approved'
  ) then
    raise exception 'not_bookable' using errcode = '22023';
  end if;
  if v_training.status <> 'published' or v_training.starts_at <= now() then
    raise exception 'not_bookable' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.bookings
    where training_id = p_training_id and client_id = v_uid and status = 'booked'
  ) then
    raise exception 'already_booked' using errcode = '23505';
  end if;
  if public.booked_count(v_training) >= v_training.capacity then
    raise exception 'training_full' using errcode = '22023';
  end if;

  insert into public.bookings (training_id, client_id)
  values (p_training_id, v_uid)
  returning * into v_booking;
  return v_booking;
end;
$$;

create function public.cancel_booking(p_booking_id uuid)
returns public.bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_booking public.bookings;
  v_starts timestamptz;
begin
  select b.* into v_booking from public.bookings b where b.id = p_booking_id and b.client_id = auth.uid() for update;
  if v_booking is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_booking.status <> 'booked' then
    raise exception 'booking_not_active' using errcode = '22023';
  end if;

  select starts_at into v_starts from public.trainings where id = v_booking.training_id;
  if now() > v_starts - make_interval(hours => public.setting_int('client_cancel_hours', 3)) then
    raise exception 'cancel_deadline_passed' using errcode = '22023';
  end if;

  update public.bookings
     set status = 'cancelled_by_client', cancelled_at = now()
   where id = p_booking_id
  returning * into v_booking;
  return v_booking;
end;
$$;

-- ─── Отмена тренировки тренером отменяет записи ─────────────────────────────

create function public.trainings_cancel_bookings()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'cancelled' and old.status <> 'cancelled' then
    update public.bookings
       set status = 'cancelled_by_coach', cancelled_at = now()
     where training_id = new.id and status = 'booked';
  end if;
  return new;
end;
$$;

create trigger trainings_cancel_bookings
  after update of status on public.trainings
  for each row execute function public.trainings_cancel_bookings();

-- ─── Правка тренировки с записями ───────────────────────────────────────────
-- Если на тренировку уже записались, нельзя менять время, длительность и место,
-- и нельзя уменьшить число мест ниже числа записавшихся (docs/SPEC.md, правило 5).

create function public.trainings_guard_booked_changes()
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
  return new;
end;
$$;

create trigger trainings_guard_booked_changes
  before update of starts_at, duration_min, venue_id, capacity on public.trainings
  for each row
  when (new.status = 'published')
  execute function public.trainings_guard_booked_changes();

-- ─── Лента и карточка тренировки ────────────────────────────────────────────
-- Возвращают только то, что можно показать любому пользователю: без телефонов.

create function public.list_trainings(
  p_id          uuid default null,
  p_coach_id    uuid default null,
  p_date        date default null,
  p_district    text default null,
  p_level       public.training_level default null,
  p_age_group   public.age_group default null,
  p_max_price   integer default null,
  p_limit       integer default 50,
  p_offset      integer default 0
)
returns table (
  id                uuid,
  coach_id          uuid,
  title             text,
  description       text,
  type              public.training_type,
  level             public.training_level,
  age_group         public.age_group,
  age_min           smallint,
  age_max           smallint,
  starts_at         timestamptz,
  duration_min      smallint,
  capacity          smallint,
  price_uzs         integer,
  status            public.training_status,
  cancel_reason     text,
  series_id         uuid,
  spots_left        integer,
  my_booking_id     uuid,
  coach_first_name  text,
  coach_last_name   text,
  coach_avatar_url  text,
  venue_name        text,
  venue_address     text,
  venue_district    text,
  venue_lat         double precision,
  venue_lng         double precision
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    t.id, t.coach_id, t.title, t.description, t.type, t.level, t.age_group, t.age_min, t.age_max,
    t.starts_at, t.duration_min, t.capacity, t.price_uzs, t.status, t.cancel_reason, t.series_id,
    greatest(t.capacity - public.booked_count(t), 0),
    (select b.id from public.bookings b
      where b.training_id = t.id and b.client_id = auth.uid() and b.status = 'booked'),
    p.first_name, p.last_name, p.avatar_url,
    v.name, v.address, v.district, v.lat, v.lng
  from public.trainings t
  join public.profiles p on p.id = t.coach_id
  join public.coach_profiles c on c.user_id = t.coach_id
  join public.venues v on v.id = t.venue_id
  where auth.uid() is not null
    and not t.is_hidden
    and not p.is_blocked
    and c.status = 'approved'
    and (
      -- Карточка открывается и для отмененной/прошедшей тренировки (например, из «Моих записей»).
      (p_id is not null and t.id = p_id)
      or (p_id is null and t.status = 'published' and t.starts_at > now())
    )
    and (p_coach_id is null or t.coach_id = p_coach_id)
    and (p_date is null or (t.starts_at at time zone 'Asia/Tashkent')::date = p_date)
    and (p_district is null or v.district = p_district)
    and (p_level is null or t.level = p_level)
    and (p_age_group is null or t.age_group = p_age_group)
    and (p_max_price is null or t.price_uzs <= p_max_price)
  order by t.starts_at
  limit least(greatest(p_limit, 1), 100)
  offset greatest(p_offset, 0)
$$;

create function public.coach_public_profile(p_coach_id uuid)
returns table (
  id                uuid,
  first_name        text,
  last_name         text,
  avatar_url        text,
  experience_years  smallint,
  bio               text,
  districts         text[]
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.first_name, p.last_name, p.avatar_url, c.experience_years, c.bio, c.districts
  from public.profiles p
  join public.coach_profiles c on c.user_id = p.id
  where p.id = p_coach_id and c.status = 'approved' and not p.is_blocked and auth.uid() is not null
$$;

-- Записи текущего пользователя с данными тренировки.
create function public.my_bookings()
returns table (
  booking_id        uuid,
  booking_status    public.booking_status,
  booked_at         timestamptz,
  training_id       uuid,
  title             text,
  starts_at         timestamptz,
  duration_min      smallint,
  price_uzs         integer,
  training_status   public.training_status,
  cancel_reason     text,
  coach_first_name  text,
  coach_last_name   text,
  venue_name        text,
  venue_address     text,
  venue_district    text
)
language sql
stable
security definer
set search_path = ''
as $$
  select b.id, b.status, b.created_at, t.id, t.title, t.starts_at, t.duration_min, t.price_uzs,
         t.status, t.cancel_reason, p.first_name, p.last_name, v.name, v.address, v.district
  from public.bookings b
  join public.trainings t on t.id = b.training_id
  join public.profiles p on p.id = t.coach_id
  join public.venues v on v.id = t.venue_id
  where b.client_id = auth.uid()
  order by t.starts_at desc
  limit 200
$$;

-- Записавшиеся на тренировку. Телефоны видит только тренер этой тренировки и админ.
create function public.training_attendees(p_training_id uuid)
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
  order by (b.status = 'booked') desc, b.created_at;
end;
$$;

-- Статистика админки: добавляем записи.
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
                               and cancelled_at > now() - interval '7 days')
  );
end;
$$;

revoke execute on function
  public.setting_int(text, integer),
  public.booked_count(public.trainings),
  public.book_training(uuid),
  public.cancel_booking(uuid),
  public.list_trainings(uuid, uuid, date, text, public.training_level, public.age_group, integer, integer, integer),
  public.coach_public_profile(uuid),
  public.my_bookings(),
  public.training_attendees(uuid)
from public, anon;

grant execute on function
  public.booked_count(public.trainings),
  public.book_training(uuid),
  public.cancel_booking(uuid),
  public.list_trainings(uuid, uuid, date, text, public.training_level, public.age_group, integer, integer, integer),
  public.coach_public_profile(uuid),
  public.my_bookings(),
  public.training_attendees(uuid)
to authenticated;
