-- Kiin v2 Multi-facultad (Incremento v1)
-- Postgres almacena únicamente metadatos, permisos y auditoría.
-- El contenido completo de cada oferta vive en offer.json inmutable en Supabase Storage.

create table if not exists public.faculties (
  id text primary key,
  name text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.faculties enable row level security;

create table if not exists public.faculty_members (
  faculty_id text not null references public.faculties(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('admin', 'editor')),
  created_at timestamptz not null default now(),
  primary key (faculty_id, user_id)
);

create index if not exists faculty_members_user_id_idx
  on public.faculty_members (user_id);

alter table public.faculty_members enable row level security;

create table if not exists public.periods (
  code text primary key,
  label text not null,
  kind text not null check (kind in ('semester', 'summer')),
  starts_at date,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.periods enable row level security;

create table if not exists public.offers (
  id uuid primary key default gen_random_uuid(),
  faculty_id text not null references public.faculties(id),
  period_code text not null references public.periods(code),
  seq integer not null check (seq > 0),
  version_id text not null,
  offer_date date not null default current_date,
  status text not null check (status in ('imported', 'published', 'current', 'superseded', 'archived')),
  is_current boolean not null default false,
  schema_version text not null default '1',
  checksum text not null,
  provenance jsonb not null default '{}'::jsonb,
  parent_offer_id uuid references public.offers(id),
  storage_key text not null,
  course_count integer not null default 0 check (course_count >= 0),
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (faculty_id, period_code, seq),
  unique (faculty_id, period_code, version_id)
);

create unique index if not exists offers_one_current_per_faculty_period
  on public.offers (faculty_id, period_code)
  where is_current = true;

create index if not exists offers_manifest_idx
  on public.offers (faculty_id, period_code, status)
  where status in ('published', 'current', 'superseded');

create index if not exists offers_parent_offer_id_idx
  on public.offers (parent_offer_id);

alter table public.offers enable row level security;

create table if not exists public.audit_events (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references public.offers(id) on delete cascade,
  actor_id uuid references auth.users(id),
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_events_offer_id_created_at_idx
  on public.audit_events (offer_id, created_at desc);

alter table public.audit_events enable row level security;

-- =========================================================================
-- Políticas RLS (sin auth.role(); usando TO anon/authenticated y (select auth.uid()))
-- =========================================================================

-- faculties: lectura pública
create policy "faculties_public_read"
  on public.faculties for select
  to anon, authenticated
  using (true);

-- periods: lectura pública
create policy "periods_public_read"
  on public.periods for select
  to anon, authenticated
  using (true);

-- faculty_members: cada usuario consulta sus propias membresías
create policy "faculty_members_read_own"
  on public.faculty_members for select
  to authenticated
  using (user_id = (select auth.uid()));

-- offers: público lee solo versiones publicadas/current/superseded
create policy "offers_public_read_published"
  on public.offers for select
  to anon, authenticated
  using (status in ('published', 'current', 'superseded'));

-- offers: miembros de la facultad leen todas las ofertas de su facultad (incluye imported/archived)
create policy "offers_member_read_all"
  on public.offers for select
  to authenticated
  using (
    exists (
      select 1
      from public.faculty_members fm
      where fm.faculty_id = offers.faculty_id
        and fm.user_id = (select auth.uid())
    )
  );

-- offers: miembros de la facultad insertan nuevas ofertas
create policy "offers_member_insert"
  on public.offers for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.faculty_members fm
      where fm.faculty_id = offers.faculty_id
        and fm.user_id = (select auth.uid())
    )
  );

-- offers: miembros de la facultad actualizan ofertas de su facultad
create policy "offers_member_update"
  on public.offers for update
  to authenticated
  using (
    exists (
      select 1
      from public.faculty_members fm
      where fm.faculty_id = offers.faculty_id
        and fm.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.faculty_members fm
      where fm.faculty_id = offers.faculty_id
        and fm.user_id = (select auth.uid())
    )
  );

-- audit_events: miembros de la facultad leen y registran auditoría de sus ofertas
create policy "audit_events_member_read"
  on public.audit_events for select
  to authenticated
  using (
    exists (
      select 1
      from public.offers o
      join public.faculty_members fm on fm.faculty_id = o.faculty_id
      where o.id = audit_events.offer_id
        and fm.user_id = (select auth.uid())
    )
  );

create policy "audit_events_member_insert"
  on public.audit_events for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.offers o
      join public.faculty_members fm on fm.faculty_id = o.faculty_id
      where o.id = audit_events.offer_id
        and fm.user_id = (select auth.uid())
    )
  );

-- =========================================================================
-- RPCs transaccionales (SECURITY DEFINER con search_path fijo y validación de auth.uid())
-- =========================================================================

create or replace function public.reserve_offer_seq(
  p_faculty_id text,
  p_period_code text
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_next_seq integer;
begin
  if v_uid is null or not exists (
    select 1
    from public.faculty_members fm
    where fm.faculty_id = p_faculty_id
      and fm.user_id = v_uid
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtext(p_faculty_id || '::' || p_period_code));

  select coalesce(max(o.seq), 0) + 1
    into v_next_seq
  from public.offers o
  where o.faculty_id = p_faculty_id
    and o.period_code = p_period_code;

  return v_next_seq;
end;
$$;

create or replace function public.publish_offer(p_offer_id uuid)
returns public.offers
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_offer public.offers;
begin
  select * into v_offer from public.offers where id = p_offer_id for update;
  if not found then
    raise exception 'offer not found' using errcode = 'P0002';
  end if;

  if v_uid is null or not exists (
    select 1
    from public.faculty_members fm
    where fm.faculty_id = v_offer.faculty_id
      and fm.user_id = v_uid
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if v_offer.status <> 'imported' then
    raise exception 'only imported offers can be published' using errcode = '22023';
  end if;

  update public.offers
     set status = 'published',
         updated_at = now()
   where id = p_offer_id
   returning * into v_offer;

  insert into public.audit_events (offer_id, actor_id, action, details)
  values (p_offer_id, v_uid, 'publish', jsonb_build_object('status', 'published'));

  return v_offer;
end;
$$;

create or replace function public.set_current_offer(p_offer_id uuid)
returns public.offers
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_offer public.offers;
  v_previous_id uuid;
  v_is_rollback boolean := false;
begin
  select * into v_offer from public.offers where id = p_offer_id for update;
  if not found then
    raise exception 'offer not found' using errcode = 'P0002';
  end if;

  if v_uid is null or not exists (
    select 1
    from public.faculty_members fm
    where fm.faculty_id = v_offer.faculty_id
      and fm.user_id = v_uid
      and fm.role = 'admin'
  ) then
    raise exception 'forbidden: admin role required' using errcode = '42501';
  end if;

  if v_offer.status not in ('published', 'superseded', 'current') then
    raise exception 'offer must be published or superseded to become current' using errcode = '22023';
  end if;

  v_is_rollback := (v_offer.status = 'superseded');

  select id into v_previous_id
    from public.offers
   where faculty_id = v_offer.faculty_id
     and period_code = v_offer.period_code
     and is_current = true
     and id <> p_offer_id
   for update;

  if v_previous_id is not null then
    update public.offers
       set is_current = false,
           status = 'superseded',
           updated_at = now()
     where id = v_previous_id;
  end if;

  update public.offers
     set is_current = true,
         status = 'current',
         updated_at = now()
   where id = p_offer_id
   returning * into v_offer;

  insert into public.audit_events (offer_id, actor_id, action, details)
  values (
    p_offer_id,
    v_uid,
    case when v_is_rollback then 'rollback_current' else 'set_current' end,
    jsonb_build_object('previous_current_id', v_previous_id)
  );

  return v_offer;
end;
$$;

create or replace function public.archive_offer(p_offer_id uuid)
returns public.offers
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_offer public.offers;
begin
  select * into v_offer from public.offers where id = p_offer_id for update;
  if not found then
    raise exception 'offer not found' using errcode = 'P0002';
  end if;

  if v_uid is null or not exists (
    select 1
    from public.faculty_members fm
    where fm.faculty_id = v_offer.faculty_id
      and fm.user_id = v_uid
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if v_offer.status <> 'imported' then
    raise exception 'only imported offers can be archived' using errcode = '22023';
  end if;

  update public.offers
     set status = 'archived',
         is_current = false,
         updated_at = now()
   where id = p_offer_id
   returning * into v_offer;

  insert into public.audit_events (offer_id, actor_id, action, details)
  values (p_offer_id, v_uid, 'archive', jsonb_build_object('status', 'archived'));

  return v_offer;
end;
$$;

revoke all on function public.reserve_offer_seq(text, text) from public, anon;
revoke all on function public.publish_offer(uuid) from public, anon;
revoke all on function public.set_current_offer(uuid) from public, anon;
revoke all on function public.archive_offer(uuid) from public, anon;

grant execute on function public.reserve_offer_seq(text, text) to authenticated;
grant execute on function public.publish_offer(uuid) to authenticated;
grant execute on function public.set_current_offer(uuid) to authenticated;
grant execute on function public.archive_offer(uuid) to authenticated;

-- =========================================================================
-- Bucket público de Storage: offers (inmutable, servido por Smart CDN)
-- =========================================================================

insert into storage.buckets (id, name, public)
values ('offers', 'offers', true)
on conflict (id) do update set public = true;

create policy "offers_storage_public_read"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'offers');

create policy "offers_storage_member_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'offers'
    and exists (
      select 1
      from public.faculty_members fm
      where fm.faculty_id = (storage.foldername(name))[1]
        and fm.user_id = (select auth.uid())
    )
  );

create policy "offers_storage_member_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'offers'
    and exists (
      select 1
      from public.faculty_members fm
      where fm.faculty_id = (storage.foldername(name))[1]
        and fm.user_id = (select auth.uid())
    )
  );

-- =========================================================================
-- Seeds idempotentes de facultades y periodos
-- =========================================================================

insert into public.faculties (id, name, active)
values
  ('fmat', 'Facultad de Matemáticas', true),
  ('arqui', 'Facultad de Arquitectura (CAHAD)', true)
on conflict (id) do nothing;

insert into public.periods (code, label, kind, starts_at, active)
values
  ('2026-V', 'Verano 2026', 'summer', '2026-06-01', true),
  ('2026-2', 'Agosto – Diciembre 2026', 'semester', '2026-08-01', true),
  ('2027-1', 'Enero – Mayo 2027', 'semester', '2027-01-01', true)
on conflict (code) do nothing;
