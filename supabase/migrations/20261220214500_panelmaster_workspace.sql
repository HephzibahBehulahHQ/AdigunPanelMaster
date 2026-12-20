-- Additive migration for PanelMaster's existing private product namespace.
create table adigunpanelmaster_private.profiles (
  owner_id uuid primary key references adigunpanelmaster_private.product_accounts(user_id) on delete cascade,
  display_name text not null check (length(display_name) <= 80),
  avatar text not null check (avatar = '' or (length(avatar) <= 180000 and avatar ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+=*$'))
);
create table adigunpanelmaster_private.projects (
  owner_id uuid not null references adigunpanelmaster_private.product_accounts(user_id) on delete cascade,
  id uuid not null,
  name text not null check (length(btrim(name)) between 1 and 100),
  archive bytea not null check (octet_length(archive) between 22 and 17059862),
  revision integer not null default 1,
  updated_at timestamptz not null default now(),
  primary key (owner_id,id)
);
alter table adigunpanelmaster_private.profiles enable row level security;
alter table adigunpanelmaster_private.projects enable row level security;
revoke all on adigunpanelmaster_private.profiles, adigunpanelmaster_private.projects from public, anon, authenticated;

-- Only the account worker may access rows, via an active verified product ticket.
create function adigunpanelmaster_private.workspace(worker_proof text, ticket_id uuid, operation text, payload jsonb)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare
  owner uuid;
  project_id uuid;
  result jsonb;
  project_name text := btrim(payload->>'name');
  version_number integer;
begin
  if adigunpanelmaster_private.worker_is_authorized(worker_proof) is not true then return null; end if;
  select s.user_id into owner from adigunpanelmaster_private.account_tickets t
    join adigunpanelmaster_private.verified_sessions s on s.session_id=t.verified_session_id
    where t.id=ticket_id and t.expires_ms > extract(epoch from clock_timestamp())*1000
      and s.expires_at > clock_timestamp() for share of s,t;
  if owner is null then return null; end if;
  if operation='profile' then
    insert into adigunpanelmaster_private.profiles(owner_id,display_name,avatar)
    values(owner,btrim(payload->>'displayName'),payload->>'avatar')
    on conflict(owner_id) do update set display_name=excluded.display_name, avatar=excluded.avatar;
  end if;
  if operation in ('profile','list') then
    select jsonb_build_object('owner',a.user_id,'email',a.login_email,
      'displayName',coalesce(p.display_name,''),'avatar',coalesce(p.avatar,''),
      'projects',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'revision',revision)
      order by updated_at desc) from adigunpanelmaster_private.projects where owner_id=owner),'[]'::jsonb))
      into result from adigunpanelmaster_private.product_accounts a
      left join adigunpanelmaster_private.profiles p on p.owner_id=a.user_id where a.user_id=owner;
    return result;
  end if;
  project_id := (payload->>'id')::uuid;
  version_number := (payload->>'revision')::integer;
  if operation='open' then
    select jsonb_build_object('id',id,'name',name,'revision',revision,'archive',replace(encode(archive,'base64'),chr(10),''))
      into result from adigunpanelmaster_private.projects where owner_id=owner and id=project_id;
  elsif operation='save' and version_number=0 then
    insert into adigunpanelmaster_private.projects(owner_id,id,name,archive)
      values(owner,project_id,project_name,decode(payload->>'archive','base64'))
      on conflict do nothing returning jsonb_build_object('id',id,'revision',revision) into result;
  elsif operation in ('save','rename') then
    update adigunpanelmaster_private.projects set name=project_name,revision=revision+1,updated_at=now(),
      archive=case when operation='save' then decode(payload->>'archive','base64') else archive end
      where owner_id=owner and id=project_id and revision=version_number
      returning jsonb_build_object('id',id,'revision',revision) into result;
  end if;
  return coalesce(result,'{"conflict":true}'::jsonb);
end;
$$;
create function public.adigunpanelmaster_workspace(worker_proof text, ticket_id uuid, operation text, payload jsonb)
returns jsonb language sql volatile security invoker set search_path=''
as $$ select adigunpanelmaster_private.workspace(worker_proof,ticket_id,operation,payload); $$;
revoke execute on function adigunpanelmaster_private.workspace(text,uuid,text,jsonb),
  public.adigunpanelmaster_workspace(text,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function adigunpanelmaster_private.workspace(text,uuid,text,jsonb),
  public.adigunpanelmaster_workspace(text,uuid,text,jsonb) to anon;
