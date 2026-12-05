-- Профили пользователей, профили тренеров, админ-функции, хранилище файлов.
-- Правило: бизнес-операции идут через RPC (security definer), прямые записи в таблицы
-- разрешены только для безопасных колонок. См. docs/ARCHITECTURE.md.

-- ─── Типы ───────────────────────────────────────────────────────────────────

create type public.user_role as enum ('client', 'coach', 'admin');
create type public.app_locale as enum ('uz', 'ru');
create type public.coach_status as enum ('pending', 'approved', 'rejected');

-- Районы Ташкента. Список дублируется в packages/shared/src/districts.ts.
create function public.tashkent_districts()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array[
    'bektemir', 'chilonzor', 'mirobod', 'mirzo_ulugbek', 'olmazor', 'sergeli',
    'shayxontohur', 'uchtepa', 'yakkasaroy', 'yangihayot', 'yashnobod', 'yunusobod'
  ]::text[]
$$;

-- ─── Таблицы ────────────────────────────────────────────────────────────────

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  role        public.user_role not null,
  first_name  text not null check (char_length(btrim(first_name)) between 1 and 50),
  last_name   text not null check (char_length(btrim(last_name)) between 1 and 50),
  phone       text,
  city        text not null default 'tashkent',
  avatar_url  text,
  locale      public.app_locale not null default 'ru',
  is_blocked  boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.profiles is 'Профиль пользователя. Создается только через complete_onboarding().';

create table public.coach_profiles (
  user_id           uuid primary key references public.profiles (id) on delete cascade,
  experience_years  smallint not null check (experience_years between 0 and 60),
  bio               text not null check (char_length(btrim(bio)) between 10 and 1000),
  certificate_path  text,
  districts         text[] not null check (
                      cardinality(districts) between 1 and 12
                      and districts <@ public.tashkent_districts()
                    ),
  status            public.coach_status not null default 'pending',
  reject_reason     text,
  submitted_at      timestamptz not null default now(),
  reviewed_at       timestamptz,
  reviewed_by       uuid references public.profiles (id) on delete set null
);

comment on column public.coach_profiles.certificate_path is 'Путь к файлу в приватном бакете certificates: <user_id>/<имя>.';

create index coach_profiles_status_idx on public.coach_profiles (status, submitted_at);
create index profiles_role_idx on public.profiles (role, created_at desc);

-- ─── Триггеры ───────────────────────────────────────────────────────────────

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Если отклоненный тренер исправил данные, заявка снова уходит на проверку.
create function public.coach_profiles_resubmit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status = 'rejected'
     and (new.experience_years, new.bio, new.certificate_path, new.districts)
         is distinct from (old.experience_years, old.bio, old.certificate_path, old.districts)
     and new.status = 'rejected' then
    new.status := 'pending';
    new.reject_reason := null;
    new.submitted_at := now();
    new.reviewed_at := null;
    new.reviewed_by := null;
  end if;
  return new;
end;
$$;

create trigger coach_profiles_resubmit
  before update on public.coach_profiles
  for each row execute function public.coach_profiles_resubmit();

-- ─── Вспомогательные функции ────────────────────────────────────────────────

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and not is_blocked
  )
$$;

create function public.is_blocked()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select is_blocked from public.profiles where id = auth.uid()), false)
$$;

-- ─── Права и RLS ────────────────────────────────────────────────────────────

alter table public.profiles enable row level security;
alter table public.coach_profiles enable row level security;

-- Supabase по умолчанию выдает anon/authenticated все права на новые таблицы. Сужаем.
revoke all on public.profiles, public.coach_profiles from anon, authenticated;
grant select on public.profiles, public.coach_profiles to authenticated;
-- Пользователь может менять только безопасные поля. role и is_blocked меняются только через RPC.
grant update (first_name, last_name, avatar_url, locale) on public.profiles to authenticated;
grant update (experience_years, bio, certificate_path, districts) on public.coach_profiles to authenticated;

create policy "profiles: свой или админ"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));

create policy "profiles: обновлять свой"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()) and not (select public.is_blocked()))
  with check (id = (select auth.uid()));

create policy "coach_profiles: свой или админ"
  on public.coach_profiles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

create policy "coach_profiles: обновлять свой"
  on public.coach_profiles for update to authenticated
  using (user_id = (select auth.uid()) and not (select public.is_blocked()))
  with check (user_id = (select auth.uid()));

-- ─── RPC: онбординг ─────────────────────────────────────────────────────────

create function public.complete_onboarding(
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

-- ─── RPC: админ ─────────────────────────────────────────────────────────────

create function public.admin_review_coach(p_user_id uuid, p_approve boolean, p_reason text default null)
returns public.coach_profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.coach_profiles;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not p_approve and coalesce(btrim(p_reason), '') = '' then
    raise exception 'reason_required' using errcode = '22023';
  end if;

  update public.coach_profiles
     set status = case when p_approve then 'approved'::public.coach_status else 'rejected'::public.coach_status end,
         reject_reason = case when p_approve then null else btrim(p_reason) end,
         reviewed_at = now(),
         reviewed_by = auth.uid()
   where user_id = p_user_id
  returning * into v_row;

  if v_row is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  return v_row;
end;
$$;

create function public.admin_set_blocked(p_user_id uuid, p_blocked boolean)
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
  return v_row;
end;
$$;

create function public.admin_stats()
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
    'clients',          (select count(*) from public.profiles where role = 'client'),
    'coaches',          (select count(*) from public.profiles where role = 'coach'),
    'coaches_pending',  (select count(*) from public.coach_profiles where status = 'pending'),
    'coaches_approved', (select count(*) from public.coach_profiles where status = 'approved'),
    'blocked',          (select count(*) from public.profiles where is_blocked),
    'new_users_7d',     (select count(*) from public.profiles where created_at > now() - interval '7 days')
  );
end;
$$;

revoke execute on function
  public.complete_onboarding(public.user_role, text, text, public.app_locale, text, smallint, text, text[], text),
  public.admin_review_coach(uuid, boolean, text),
  public.admin_set_blocked(uuid, boolean),
  public.admin_stats(),
  public.is_admin(),
  public.is_blocked()
from public, anon;

grant execute on function
  public.complete_onboarding(public.user_role, text, text, public.app_locale, text, smallint, text, text[], text),
  public.admin_review_coach(uuid, boolean, text),
  public.admin_set_blocked(uuid, boolean),
  public.admin_stats(),
  public.is_admin(),
  public.is_blocked()
to authenticated;

-- ─── Хранилище ──────────────────────────────────────────────────────────────
-- Файлы кладутся в папку с id пользователя: <user_id>/<файл>.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('certificates', 'certificates', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

create policy "avatars: читать свои"
  on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "avatars: загружать свои"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "avatars: обновлять свои"
  on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "avatars: удалять свои"
  on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "certificates: читать свои или админ"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'certificates'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin()))
  );

create policy "certificates: загружать свои"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'certificates' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "certificates: обновлять свои"
  on storage.objects for update to authenticated
  using (bucket_id = 'certificates' and (storage.foldername(name))[1] = (select auth.uid())::text);
