-- Этап 2: места проведения и тренировки.
-- Создание, правка и отмена тренировок только через RPC. Записи клиентов (bookings) появятся на этапе 3,
-- тогда же в update_training добавятся ограничения на правку тренировок с записями.

-- ─── Типы ───────────────────────────────────────────────────────────────────

create type public.training_type as enum ('group', 'individual');
create type public.training_level as enum ('beginner', 'amateur', 'advanced');
create type public.age_group as enum ('kids', 'adults');
create type public.training_status as enum ('published', 'cancelled', 'completed');

-- ─── Места ──────────────────────────────────────────────────────────────────

create table public.venues (
  id           uuid primary key default gen_random_uuid(),
  coach_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name         text not null check (char_length(btrim(name)) between 2 and 80),
  address      text not null check (char_length(btrim(address)) between 3 and 200),
  district     text not null check (district = any (public.tashkent_districts())),
  lat          double precision check (lat between -90 and 90),
  lng          double precision check (lng between -180 and 180),
  is_archived  boolean not null default false,
  created_at   timestamptz not null default now(),
  check ((lat is null) = (lng is null))
);

comment on table public.venues is 'Сохраненные места тренера (поле, зал). Адреса публичны: их видят все пользователи.';

create index venues_coach_idx on public.venues (coach_id) where not is_archived;

-- ─── Тренировки ─────────────────────────────────────────────────────────────

create table public.trainings (
  id             uuid primary key default gen_random_uuid(),
  coach_id       uuid not null references public.profiles (id) on delete cascade,
  venue_id       uuid not null references public.venues (id),
  title          text not null check (char_length(btrim(title)) between 3 and 80),
  description    text not null default '' check (char_length(description) <= 1000),
  type           public.training_type not null,
  level          public.training_level not null,
  age_group      public.age_group not null,
  age_min        smallint not null check (age_min between 4 and 80),
  age_max        smallint not null check (age_max between 4 and 80),
  starts_at      timestamptz not null,
  duration_min   smallint not null check (duration_min between 30 and 240),
  capacity       smallint not null check (capacity between 1 and 100),
  price_uzs      integer not null check (price_uzs between 0 and 10000000),
  status         public.training_status not null default 'published',
  cancel_reason  text,
  is_hidden      boolean not null default false,
  series_id      uuid,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (age_min <= age_max),
  check (type = 'group' or capacity = 1),
  check (status <> 'cancelled' or cancel_reason is not null)
);

comment on column public.trainings.is_hidden is 'Скрыта админом (модерация). Владелец и админ ее видят, остальные нет.';
comment on column public.trainings.series_id is 'Общий id для тренировок, созданных с повтором по неделям.';

create index trainings_feed_idx on public.trainings (starts_at) where status = 'published' and not is_hidden;
create index trainings_coach_idx on public.trainings (coach_id, starts_at);
create index trainings_series_idx on public.trainings (series_id) where series_id is not null;

create trigger trainings_set_updated_at
  before update on public.trainings
  for each row execute function public.set_updated_at();

-- ─── Права и RLS ────────────────────────────────────────────────────────────

alter table public.venues enable row level security;
alter table public.trainings enable row level security;

revoke all on public.venues, public.trainings from anon, authenticated;
grant select on public.venues, public.trainings to authenticated;
grant insert (name, address, district, lat, lng) on public.venues to authenticated;
grant update (name, address, district, lat, lng, is_archived) on public.venues to authenticated;

create function public.is_coach()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'coach' and not is_blocked
  )
$$;

create policy "venues: читать все"
  on public.venues for select to authenticated
  using (true);

create policy "venues: тренер создает свои"
  on public.venues for insert to authenticated
  with check (coach_id = (select auth.uid()) and (select public.is_coach()));

create policy "venues: тренер меняет свои"
  on public.venues for update to authenticated
  using (coach_id = (select auth.uid()) and (select public.is_coach()))
  with check (coach_id = (select auth.uid()));

create policy "trainings: видимые, свои или админ"
  on public.trainings for select to authenticated
  using (not is_hidden or coach_id = (select auth.uid()) or (select public.is_admin()));

-- ─── RPC ────────────────────────────────────────────────────────────────────

-- Проверяет, что вызывающий — одобренный незаблокированный тренер.
create function public.assert_approved_coach()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.profiles p
    join public.coach_profiles c on c.user_id = p.id
    where p.id = auth.uid() and p.role = 'coach' and not p.is_blocked and c.status = 'approved'
  ) then
    raise exception 'coach_not_approved' using errcode = '42501';
  end if;
end;
$$;

create function public.assert_own_venue(p_venue_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.venues
    where id = p_venue_id and coach_id = auth.uid() and not is_archived
  ) then
    raise exception 'invalid_venue' using errcode = '22023';
  end if;
end;
$$;

-- Создает тренировку. p_repeat_weeks > 1 создает серию: та же тренировка каждую неделю.
create function public.create_training(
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
  p_description   text default '',
  p_repeat_weeks  smallint default 1
)
returns setof public.trainings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_series uuid;
begin
  perform public.assert_approved_coach();
  perform public.assert_own_venue(p_venue_id);
  if p_starts_at <= now() then
    raise exception 'starts_in_past' using errcode = '22023';
  end if;
  if p_repeat_weeks not between 1 and 12 then
    raise exception 'invalid_repeat' using errcode = '22023';
  end if;
  if p_repeat_weeks > 1 then
    v_series := gen_random_uuid();
  end if;

  return query
  insert into public.trainings (
    coach_id, venue_id, title, description, type, level, age_group, age_min, age_max,
    starts_at, duration_min, capacity, price_uzs, series_id
  )
  select
    auth.uid(), p_venue_id, btrim(p_title), btrim(coalesce(p_description, '')), p_type, p_level,
    p_age_group, p_age_min, p_age_max,
    p_starts_at + make_interval(weeks => w), p_duration_min, p_capacity, p_price_uzs, v_series
  from generate_series(0, p_repeat_weeks - 1) as w
  returning *;
end;
$$;

-- Правка одной тренировки. Можно только свою, опубликованную и еще не начавшуюся.
create function public.update_training(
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
  perform public.assert_own_venue(p_venue_id);

  select * into v_row from public.trainings where id = p_id and coach_id = auth.uid() for update;
  if v_row is null then
    raise exception 'not_found' using errcode = 'P0002';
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

-- Отмена тренировки. p_whole_series отменяет и все следующие тренировки этой серии.
-- Возвращает число отмененных тренировок.
create function public.cancel_training(p_id uuid, p_reason text, p_whole_series boolean default false)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.trainings;
  v_count integer;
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

  update public.trainings
     set status = 'cancelled', cancel_reason = btrim(p_reason)
   where coach_id = auth.uid()
     and status = 'published'
     and starts_at > now()
     and (
       id = p_id
       or (p_whole_series and v_row.series_id is not null
           and series_id = v_row.series_id and starts_at >= v_row.starts_at)
     );
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

create function public.admin_set_training_hidden(p_id uuid, p_hidden boolean)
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
  return v_row;
end;
$$;

-- Статистика админки: добавляем тренировки.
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
    'trainings_hidden',    (select count(*) from public.trainings where is_hidden and starts_at > now())
  );
end;
$$;

revoke execute on function
  public.is_coach(),
  public.assert_approved_coach(),
  public.assert_own_venue(uuid),
  public.create_training(uuid, text, public.training_type, public.training_level, public.age_group, smallint, smallint, timestamptz, smallint, smallint, integer, text, smallint),
  public.update_training(uuid, uuid, text, public.training_type, public.training_level, public.age_group, smallint, smallint, timestamptz, smallint, smallint, integer, text),
  public.cancel_training(uuid, text, boolean),
  public.admin_set_training_hidden(uuid, boolean)
from public, anon;

grant execute on function
  public.is_coach(),
  public.create_training(uuid, text, public.training_type, public.training_level, public.age_group, smallint, smallint, timestamptz, smallint, smallint, integer, text, smallint),
  public.update_training(uuid, uuid, text, public.training_type, public.training_level, public.age_group, smallint, smallint, timestamptz, smallint, smallint, integer, text),
  public.cancel_training(uuid, text, boolean),
  public.admin_set_training_hidden(uuid, boolean)
to authenticated;
