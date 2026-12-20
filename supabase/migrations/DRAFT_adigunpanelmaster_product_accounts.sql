-- LOCAL REVIEW DRAFT ONLY. Not applied; assign a version after actual fqcb migration history review.
-- Installer must verify this exact namespace is absent before a transaction.
-- Product membership and completed sign-ins are written by the account service.
create schema adigunpanelmaster_private;
revoke all on schema adigunpanelmaster_private from public, anon, authenticated;

create table adigunpanelmaster_private.product_accounts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  login_email text not null unique check (login_email = lower(login_email)),
  password_hash text not null,
  email_verified_at timestamptz not null default now()
);

create table adigunpanelmaster_private.verified_sessions (
  session_id uuid primary key references auth.sessions (id) on delete cascade,
  user_id uuid not null references adigunpanelmaster_private.product_accounts (user_id) on delete cascade,
  verified_at timestamptz not null default now(),
  expires_at timestamptz not null,
  check (expires_at > verified_at)
);
create index adigunpanelmaster_verified_sessions_user_id on adigunpanelmaster_private.verified_sessions (user_id);

alter table adigunpanelmaster_private.product_accounts enable row level security;
alter table adigunpanelmaster_private.verified_sessions enable row level security;
revoke all on adigunpanelmaster_private.product_accounts, adigunpanelmaster_private.verified_sessions from public, anon, authenticated;

create function adigunpanelmaster_private.has_verified_session()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select
    (select auth.uid()) is not null
    and (select auth.jwt()->>'is_anonymous') is distinct from 'true'
    and exists (
      select 1
      from adigunpanelmaster_private.verified_sessions as verified
      where verified.user_id = (select auth.uid())
        and verified.session_id::text = (select auth.jwt()->>'session_id')
        and verified.expires_at > statement_timestamp()
    );
$$;

create function public.adigunpanelmaster_has_verified_product_session()
returns boolean
language sql stable security invoker
set search_path = ''
as $$
  select adigunpanelmaster_private.has_verified_session();
$$;

revoke execute on function adigunpanelmaster_private.has_verified_session() from public, anon, authenticated;
revoke execute on function public.adigunpanelmaster_has_verified_product_session() from public, anon, authenticated;
grant usage on schema adigunpanelmaster_private to authenticated;
grant execute on function adigunpanelmaster_private.has_verified_session() to authenticated;
grant execute on function public.adigunpanelmaster_has_verified_product_session() to authenticated;


create table adigunpanelmaster_private.account_worker_key (
  singleton boolean primary key default true check (singleton),
  proof_hash bytea not null
);
alter table adigunpanelmaster_private.account_worker_key enable row level security;
revoke all on adigunpanelmaster_private.account_worker_key from public, anon, authenticated;

create function adigunpanelmaster_private.worker_is_authorized(worker_proof text)
returns boolean language sql stable security invoker set search_path = ''
as $$
  select length(worker_proof) = 72 and exists (
    select 1 from adigunpanelmaster_private.account_worker_key
    where proof_hash = pg_catalog.sha256(pg_catalog.convert_to(worker_proof, 'UTF8'))
  );
$$;

create function adigunpanelmaster_private.is_recent_email_otp(email_address text)
returns boolean language sql stable security invoker set search_path = ''
as $$
  select auth.uid() is not null
    and auth.jwt()->>'is_anonymous' is distinct from 'true'
    and email_address = pg_catalog.lower(auth.jwt()->>'email')
    and exists (
      select 1 from pg_catalog.jsonb_array_elements(
        case when pg_catalog.jsonb_typeof(auth.jwt()->'amr') = 'array' then auth.jwt()->'amr' else '[]'::jsonb end
      ) as factor
      where factor->>'method' = 'otp'
        and case when pg_catalog.jsonb_typeof(factor->'timestamp') = 'number'
          then (factor->>'timestamp')::numeric between
            extract(epoch from statement_timestamp()) - 600 and extract(epoch from statement_timestamp()) + 30
          else false end
    );
$$;

create function adigunpanelmaster_private.check_product_password(worker_proof text, email_address text, password_proof text)
returns boolean language plpgsql stable security definer set search_path = ''
as $$
declare
  stored_hash text;
  candidate_hash text;
begin
  if adigunpanelmaster_private.worker_is_authorized(worker_proof) is not true
    or email_address is null or length(email_address) > 254
    or password_proof is null or password_proof !~ '^[0-9a-f]{64}$' then
    return false;
  end if;
  select password_hash into stored_hash
  from adigunpanelmaster_private.product_accounts where login_email = email_address;
  candidate_hash := extensions.crypt(password_proof, coalesce(stored_hash, extensions.gen_salt('bf', 12)));
  return stored_hash is not null and candidate_hash = stored_hash;
end;
$$;

create function adigunpanelmaster_private.activate_product_account(worker_proof text, email_address text, password_proof text)
returns boolean language plpgsql volatile security definer set search_path = ''
as $$
begin
  if adigunpanelmaster_private.worker_is_authorized(worker_proof) is not true
     or adigunpanelmaster_private.is_recent_email_otp(email_address) is not true
     or length(email_address) > 254
     or password_proof is null or password_proof !~ '^[0-9a-f]{64}$' then
    return false;
  end if;

  insert into adigunpanelmaster_private.product_accounts (user_id, login_email, password_hash)
  values (auth.uid(), email_address, extensions.crypt(password_proof, extensions.gen_salt('bf', 12)))
  on conflict do nothing;
  return found;
end;
$$;

create function adigunpanelmaster_private.verify_product_session(worker_proof text, email_address text, password_proof text)
returns boolean language plpgsql volatile security definer set search_path = ''
as $$
begin
  if adigunpanelmaster_private.is_recent_email_otp(email_address) is not true
     or adigunpanelmaster_private.check_product_password(worker_proof, email_address, password_proof) is not true
     or not exists (
       select 1 from adigunpanelmaster_private.product_accounts where user_id = auth.uid() and login_email = email_address
     ) then
    return false;
  end if;

  insert into adigunpanelmaster_private.verified_sessions (session_id, user_id, expires_at)
  select provider.id, provider.user_id, statement_timestamp() + interval '12 hours'
  from auth.sessions as provider
  where provider.id::text = auth.jwt()->>'session_id' and provider.user_id = auth.uid()
  on conflict (session_id) do nothing;
  return found;
end;
$$;

create function public.adigunpanelmaster_check_product_password(worker_proof text, email_address text, password_proof text)
returns boolean language sql stable security invoker set search_path = ''
as $$ select adigunpanelmaster_private.check_product_password(worker_proof, email_address, password_proof); $$;

create function public.adigunpanelmaster_activate_product_account(worker_proof text, email_address text, password_proof text)
returns boolean language sql volatile security invoker set search_path = ''
as $$ select adigunpanelmaster_private.activate_product_account(worker_proof, email_address, password_proof); $$;

create function public.adigunpanelmaster_verify_product_session(worker_proof text, email_address text, password_proof text)
returns boolean language sql volatile security invoker set search_path = ''
as $$ select adigunpanelmaster_private.verify_product_session(worker_proof, email_address, password_proof); $$;

revoke execute on function adigunpanelmaster_private.worker_is_authorized(text), adigunpanelmaster_private.is_recent_email_otp(text)
  from public, anon, authenticated;
revoke execute on function adigunpanelmaster_private.check_product_password(text,text,text),
  adigunpanelmaster_private.activate_product_account(text,text,text),
  adigunpanelmaster_private.verify_product_session(text,text,text),
  public.adigunpanelmaster_check_product_password(text,text,text),
  public.adigunpanelmaster_activate_product_account(text,text,text),
  public.adigunpanelmaster_verify_product_session(text,text,text)
  from public, anon, authenticated;

grant usage on schema adigunpanelmaster_private to anon;
grant execute on function adigunpanelmaster_private.check_product_password(text,text,text),
  public.adigunpanelmaster_check_product_password(text,text,text) to anon;
grant execute on function adigunpanelmaster_private.activate_product_account(text,text,text),
  adigunpanelmaster_private.verify_product_session(text,text,text),
  public.adigunpanelmaster_activate_product_account(text,text,text),
  public.adigunpanelmaster_verify_product_session(text,text,text) to authenticated;


create function adigunpanelmaster_private.reset_product_password(worker_proof text, email_address text, password_proof text)
returns boolean language plpgsql volatile security definer set search_path = ''
as $$
declare
  subject_id uuid := auth.uid();
begin
  if adigunpanelmaster_private.worker_is_authorized(worker_proof) is not true
     or adigunpanelmaster_private.is_recent_email_otp(email_address) is not true
     or length(email_address) > 254
     or password_proof is null or password_proof !~ '^[0-9a-f]{64}$' then
    return false;
  end if;

  update adigunpanelmaster_private.product_accounts
  set password_hash = extensions.crypt(password_proof, extensions.gen_salt('bf', 12))
  where user_id = subject_id and login_email = email_address;
  if not found then return false; end if;

  delete from adigunpanelmaster_private.verified_sessions where user_id = subject_id;
  return true;
end;
$$;

create or replace function adigunpanelmaster_private.verify_product_session(worker_proof text, email_address text, password_proof text)
returns boolean language plpgsql volatile security definer set search_path = ''
as $$
begin
  if adigunpanelmaster_private.worker_is_authorized(worker_proof) is not true
     or adigunpanelmaster_private.is_recent_email_otp(email_address) is not true then
    return false;
  end if;

  -- Serialize new sign-ins with password recovery for this product account.
  perform 1 from adigunpanelmaster_private.product_accounts
  where user_id = auth.uid() and login_email = email_address for update;
  if not found or adigunpanelmaster_private.check_product_password(worker_proof, email_address, password_proof) is not true then
    return false;
  end if;

  insert into adigunpanelmaster_private.verified_sessions (session_id, user_id, expires_at)
  select provider.id, provider.user_id, statement_timestamp() + interval '12 hours'
  from auth.sessions as provider
  where provider.id::text = auth.jwt()->>'session_id' and provider.user_id = auth.uid()
  on conflict (session_id) do nothing;
  return found;
end;
$$;

create function public.adigunpanelmaster_reset_product_password(worker_proof text, email_address text, password_proof text)
returns boolean language sql volatile security invoker set search_path = ''
as $$ select adigunpanelmaster_private.reset_product_password(worker_proof, email_address, password_proof); $$;

revoke execute on function adigunpanelmaster_private.reset_product_password(text,text,text),
  public.adigunpanelmaster_reset_product_password(text,text,text) from public, anon, authenticated;
grant execute on function adigunpanelmaster_private.reset_product_password(text,text,text),
  public.adigunpanelmaster_reset_product_password(text,text,text) to authenticated;

-- Anonymous installation identifiers are HMACed in the Edge Function first.
-- No email, IP address, browser fingerprint or raw installation UUID is stored here.
create table adigunpanelmaster_private.guest_trials (
  installation_key text primary key check (installation_key ~ '^[0-9a-f]{64}$'),
  started_ms bigint not null check (started_ms > 0),
  expires_ms bigint generated always as (started_ms + 240000) stored
);
create table adigunpanelmaster_private.account_rate_buckets (
  bucket_name text not null,
  minute_number bigint not null,
  hits integer not null check (hits > 0),
  primary key (bucket_name, minute_number)
);
alter table adigunpanelmaster_private.guest_trials enable row level security;
alter table adigunpanelmaster_private.account_rate_buckets enable row level security;
revoke all on adigunpanelmaster_private.guest_trials, adigunpanelmaster_private.account_rate_buckets from public, anon, authenticated;

create function adigunpanelmaster_private.guest_trial_status(worker_proof text, installation_key text, allow_start boolean)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare lease adigunpanelmaster_private.guest_trials%rowtype;
declare current_ms bigint := pg_catalog.floor(extract(epoch from pg_catalog.clock_timestamp()) * 1000)::bigint;
begin
  if adigunpanelmaster_private.worker_is_authorized(worker_proof) is not true
     or installation_key is null or installation_key !~ '^[0-9a-f]{64}$' then return null; end if;
  if allow_start is true then
    insert into adigunpanelmaster_private.guest_trials(installation_key,started_ms)
    values(installation_key,current_ms) on conflict do nothing;
  end if;
  select trials.* into lease from adigunpanelmaster_private.guest_trials trials
    where trials.installation_key = guest_trial_status.installation_key;
  if not found then return null; end if;
  return pg_catalog.jsonb_build_object('startedAt',lease.started_ms,'expiresAt',lease.expires_ms,
    'serverNow',pg_catalog.floor(extract(epoch from pg_catalog.clock_timestamp()) * 1000)::bigint);
end;
$$;
create function public.adigunpanelmaster_guest_trial_status(worker_proof text, installation_key text, allow_start boolean)
returns jsonb language sql volatile security invoker set search_path = ''
as $$ select adigunpanelmaster_private.guest_trial_status(worker_proof,installation_key,allow_start); $$;
revoke execute on function adigunpanelmaster_private.guest_trial_status(text,text,boolean),
  public.adigunpanelmaster_guest_trial_status(text,text,boolean) from public, anon, authenticated;
grant execute on function adigunpanelmaster_private.guest_trial_status(text,text,boolean),
  public.adigunpanelmaster_guest_trial_status(text,text,boolean) to anon;

create function adigunpanelmaster_private.account_rate_limit(worker_proof text,bucket_name text)
returns boolean language plpgsql volatile security definer set search_path = ''
as $$
declare current_minute bigint := pg_catalog.floor(extract(epoch from pg_catalog.clock_timestamp()) / 60)::bigint;
declare count_hits integer;
declare max_hits integer;
begin
  if adigunpanelmaster_private.worker_is_authorized(worker_proof) is not true
     or bucket_name is null or bucket_name !~ '^(email:[a-f0-9]{64}|guest:edge-global|ip:edge-global)$' then return false; end if;
  max_hits := case when bucket_name like 'email:%' then 10 else 120 end;
  insert into adigunpanelmaster_private.account_rate_buckets as buckets(bucket_name,minute_number,hits)
  values(bucket_name,current_minute,1)
  on conflict on constraint account_rate_buckets_pkey do update set hits = buckets.hits + 1
  returning hits into count_hits;
  -- Bounded housekeeping of throttle metadata, never guest/account/session records.
  delete from adigunpanelmaster_private.account_rate_buckets where ctid in (
    select expired.ctid from adigunpanelmaster_private.account_rate_buckets expired
    where expired.minute_number < current_minute - 2 limit 200
  );
  return count_hits <= max_hits;
end;
$$;
create function public.adigunpanelmaster_account_rate_limit(worker_proof text,bucket_name text)
returns boolean language sql volatile security invoker set search_path = ''
as $$ select adigunpanelmaster_private.account_rate_limit(worker_proof,bucket_name); $$;
revoke execute on function adigunpanelmaster_private.account_rate_limit(text,text),
  public.adigunpanelmaster_account_rate_limit(text,text) from public, anon, authenticated;
grant execute on function adigunpanelmaster_private.account_rate_limit(text,text),
  public.adigunpanelmaster_account_rate_limit(text,text) to anon;

create table adigunpanelmaster_private.account_tickets (
  id uuid primary key,
  verified_session_id uuid not null references adigunpanelmaster_private.verified_sessions(session_id) on delete cascade,
  expires_ms bigint not null
);
create index adigunpanelmaster_account_tickets_expiry on adigunpanelmaster_private.account_tickets (expires_ms);
create index adigunpanelmaster_account_tickets_session on adigunpanelmaster_private.account_tickets (verified_session_id);
alter table adigunpanelmaster_private.account_tickets enable row level security;
revoke all on adigunpanelmaster_private.account_tickets from public, anon, authenticated;

create function adigunpanelmaster_private.account_ticket(worker_proof text, operation text, ticket_id uuid, deadline_ms bigint)
returns boolean language plpgsql volatile security definer set search_path = ''
as $$
declare now_ms bigint := pg_catalog.floor(extract(epoch from pg_catalog.clock_timestamp()) * 1000)::bigint;
begin
  if adigunpanelmaster_private.worker_is_authorized(worker_proof) is not true or ticket_id is null then
    return false;
  end if;
  if operation = 'issue' then
    if deadline_ms is null or deadline_ms <= now_ms or deadline_ms > now_ms + 28830000 then return false; end if;
    delete from adigunpanelmaster_private.account_tickets where id in (
      select expired.id from adigunpanelmaster_private.account_tickets expired
      where expired.expires_ms <= now_ms order by expired.expires_ms limit 200
    );
    insert into adigunpanelmaster_private.account_tickets(id,verified_session_id,expires_ms)
    select ticket_id,verified.session_id,deadline_ms
    from adigunpanelmaster_private.verified_sessions verified
    where verified.user_id = auth.uid()
      and verified.session_id::text = auth.jwt()->>'session_id'
      and auth.jwt()->>'is_anonymous' is distinct from 'true'
      and verified.expires_at >= pg_catalog.to_timestamp(deadline_ms / 1000.0)
    for key share of verified
    on conflict do nothing;
    return found;
  elsif operation = 'check' then
    return exists(select 1 from adigunpanelmaster_private.account_tickets ticket
      where ticket.id = ticket_id and ticket.expires_ms > now_ms);
  elsif operation = 'revoke' then
    delete from adigunpanelmaster_private.account_tickets ticket where ticket.id = ticket_id;
    return true;
  end if;
  return false;
end;
$$;
create function public.adigunpanelmaster_account_ticket(worker_proof text, operation text, ticket_id uuid, deadline_ms bigint)
returns boolean language sql volatile security invoker set search_path = ''
as $$ select adigunpanelmaster_private.account_ticket(worker_proof,operation,ticket_id,deadline_ms); $$;
revoke execute on function adigunpanelmaster_private.account_ticket(text,text,uuid,bigint),
  public.adigunpanelmaster_account_ticket(text,text,uuid,bigint) from public, anon, authenticated;
grant execute on function adigunpanelmaster_private.account_ticket(text,text,uuid,bigint),
  public.adigunpanelmaster_account_ticket(text,text,uuid,bigint) to anon, authenticated;
