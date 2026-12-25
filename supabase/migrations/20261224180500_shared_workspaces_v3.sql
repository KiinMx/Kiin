-- Permite que los enlaces cortos compartidos acepten WorkspaceConfig v2 (legacy)
-- y WorkspaceConfig v3 (anclado a faculty, period y offerVersion).

create or replace function public.create_shared_workspace(payload jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  alphabet constant text := 'abcdefghijklmnopqrstuvwxyz0123456789';
  v_version text;
  new_id text;
  random_bytes bytea;
  attempt integer;
  position integer;
begin
  if payload is null
     or jsonb_typeof(payload) is distinct from 'object'
     or jsonb_typeof(payload->'pes') is distinct from 'array'
     or jsonb_typeof(payload->'subjects') is distinct from 'array'
     or pg_column_size(payload) > 32768 then
    raise exception 'invalid workspace payload' using errcode = '22023';
  end if;

  v_version := payload->>'version';

  if v_version not in ('2', '3') then
    raise exception 'unsupported workspace version' using errcode = '22023';
  end if;

  if v_version = '3' then
    if coalesce(btrim(payload->>'faculty'), '') = ''
       or coalesce(btrim(payload->>'period'), '') = ''
       or coalesce(btrim(payload->>'offerVersion'), '') = '' then
      raise exception 'workspace v3 requires faculty, period and offerVersion' using errcode = '22023';
    end if;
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
      -- Colisión extremadamente improbable: reintentar con un nuevo código.
    end;
  end loop;

  raise exception 'could not generate a unique share code';
end;
$$;

revoke all on function public.create_shared_workspace(jsonb) from public;
grant execute on function public.create_shared_workspace(jsonb) to anon, authenticated;
