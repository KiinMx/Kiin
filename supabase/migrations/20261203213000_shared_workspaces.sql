-- Short share links for the /generador workspace.
--
-- The table is intentionally private: it is not granted to anon/authenticated
-- and has no RLS policies. Access happens only through the two SECURITY DEFINER
-- functions below, which expose exactly the two operations the app needs.

create table if not exists public.shared_workspaces (
  id text primary key,
  payload jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.shared_workspaces enable row level security;
revoke all on table public.shared_workspaces from anon, authenticated;

comment on table public.shared_workspaces is
  'Saved Kiin workspace configurations addressed by short 7-character public codes.';

create or replace function public.create_shared_workspace(payload jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  alphabet constant text := 'abcdefghijklmnopqrstuvwxyz0123456789';
  new_id text;
  random_bytes bytea;
  attempt integer;
  position integer;
begin
  if payload is null
     or jsonb_typeof(payload) is distinct from 'object'
     or payload->>'version' is distinct from '2'
     or jsonb_typeof(payload->'pes') is distinct from 'array'
     or jsonb_typeof(payload->'subjects') is distinct from 'array'
     or pg_column_size(payload) > 32768 then
    raise exception 'invalid workspace payload' using errcode = '22023';
  end if;

  for attempt in 1..5 loop
    random_bytes := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
    new_id := '';

    for position in 1..7 loop
      new_id := new_id || substr(
        alphabet,
        (get_byte(random_bytes, position - 1) % length(alphabet)) + 1,
        1
      );
    end loop;

    begin
      insert into public.shared_workspaces (id, payload)
      values (new_id, payload);

      return new_id;
    exception when unique_violation then
      -- Extremely unlikely collision: generate another code and retry.
    end;
  end loop;

  raise exception 'could not generate a unique share code';
end;
$$;

create or replace function public.get_shared_workspace(share_id text)
returns jsonb
language sql
security definer
stable
set search_path = ''
as $$
  select payload
  from public.shared_workspaces
  where id = share_id
    and share_id ~ '^[a-z0-9]{7}$';
$$;

comment on function public.create_shared_workspace(jsonb) is
  'Stores a workspace config and returns a new public short code.';
comment on function public.get_shared_workspace(text) is
  'Returns one workspace config by its exact public short code.';

revoke all on function public.create_shared_workspace(jsonb) from public;
revoke all on function public.get_shared_workspace(text) from public;
grant execute on function public.create_shared_workspace(jsonb) to anon, authenticated;
grant execute on function public.get_shared_workspace(text) to anon, authenticated;
