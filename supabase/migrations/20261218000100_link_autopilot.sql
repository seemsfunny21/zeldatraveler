-- Link autonomous daily best player.
-- Secrets are never written in this file. Before enabling the schedule, store:
--   Edge Function secret: ZELDA_CRON_SECRET
--   Vault secret name:    zelda_cron_secret       (same value)
--   Vault secret name:    zelda_publishable_key   (existing public apikey)
-- The cron job only calls the fixed Edge action; it cannot choose a player,
-- date, step count, or game state.

create extension if not exists pg_cron;
create extension if not exists pg_net;

create table if not exists public.zelda_link_autopilot_runs (
  id uuid primary key default gen_random_uuid(),
  job_name text not null default 'link_daily',
  run_date date not null,
  player_id uuid not null references public.zelda_players(id) on delete cascade,
  status text not null check (status in ('running', 'completed', 'failed')),
  attempt_count integer not null default 1 check (attempt_count >= 1),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  result jsonb not null default '{}'::jsonb,
  error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (job_name, run_date, player_id)
);

create index if not exists zelda_link_autopilot_runs_latest_idx
  on public.zelda_link_autopilot_runs (job_name, player_id, run_date desc);

alter table public.zelda_link_autopilot_runs enable row level security;
revoke all on table public.zelda_link_autopilot_runs from public, anon, authenticated;
grant select, insert, update, delete on table public.zelda_link_autopilot_runs to service_role;

create or replace function public.zelda_link_autopilot_claim(
  p_run_date date,
  p_player_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_run public.zelda_link_autopilot_runs%rowtype;
begin
  if p_run_date is null or p_player_id is null then
    raise exception 'invalid_autopilot_claim' using errcode = '22023';
  end if;

  -- Hard allowlist: this job can only ever run for the active link account.
  if not exists (
    select 1
    from public.zelda_players
    where id = p_player_id
      and normalized_name = 'link'
      and active = true
  ) then
    raise exception 'link_not_found' using errcode = 'P0002';
  end if;

  insert into public.zelda_link_autopilot_runs (
    job_name, run_date, player_id, status, attempt_count, started_at, result
  ) values (
    'link_daily', p_run_date, p_player_id, 'running', 1, now(), '{}'::jsonb
  )
  on conflict (job_name, run_date, player_id) do nothing
  returning * into v_run;

  if found then
    return jsonb_build_object(
      'status', 'claimed',
      'run_id', v_run.id,
      'run', to_jsonb(v_run)
    );
  end if;

  select *
    into v_run
    from public.zelda_link_autopilot_runs
   where job_name = 'link_daily'
     and run_date = p_run_date
     and player_id = p_player_id
   for update;

  if v_run.status = 'completed' then
    return jsonb_build_object(
      'status', 'already_done',
      'run_id', v_run.id,
      'run', to_jsonb(v_run)
    );
  end if;

  if v_run.status = 'running' and v_run.started_at > now() - interval '15 minutes' then
    return jsonb_build_object(
      'status', 'running',
      'run_id', v_run.id,
      'run', to_jsonb(v_run)
    );
  end if;

  update public.zelda_link_autopilot_runs
     set status = 'running',
         attempt_count = attempt_count + 1,
         started_at = now(),
         finished_at = null,
         error_code = null,
         result = '{}'::jsonb,
         updated_at = now()
   where id = v_run.id
  returning * into v_run;

  return jsonb_build_object(
    'status', 'claimed',
    'run_id', v_run.id,
    'run', to_jsonb(v_run)
  );
end;
$$;

create or replace function public.zelda_link_autopilot_commit(
  p_run_id uuid,
  p_player_id uuid,
  p_run_date date,
  p_expected_version integer,
  p_state jsonb,
  p_result jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_run public.zelda_link_autopilot_runs%rowtype;
  v_version integer;
begin
  if p_run_id is null or p_player_id is null or p_run_date is null
     or p_expected_version is null or p_expected_version < 0
     or p_state is null or jsonb_typeof(p_state) <> 'object'
     or p_result is null or jsonb_typeof(p_result) <> 'object' then
    raise exception 'invalid_autopilot_commit' using errcode = '22023';
  end if;

  if octet_length(p_state::text) > 120000 then
    raise exception 'autopilot_state_too_large' using errcode = '22023';
  end if;

  select *
    into v_run
    from public.zelda_link_autopilot_runs
   where id = p_run_id
   for update;

  if not found
     or v_run.job_name <> 'link_daily'
     or v_run.player_id <> p_player_id
     or v_run.run_date <> p_run_date
     or v_run.status <> 'running' then
    raise exception 'invalid_autopilot_run' using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.zelda_players
    where id = p_player_id
      and normalized_name = 'link'
      and active = true
  ) then
    raise exception 'link_not_found' using errcode = 'P0002';
  end if;

  select version
    into v_version
    from public.zelda_player_game_state
   where player_id = p_player_id
   for update;

  if not found then
    if p_expected_version <> 0 then
      raise exception 'version_conflict' using errcode = '40001';
    end if;
    insert into public.zelda_player_game_state (player_id, state, version, updated_at)
    values (p_player_id, p_state, 1, now())
    returning version into v_version;
  else
    if v_version <> p_expected_version then
      raise exception 'version_conflict' using errcode = '40001';
    end if;
    update public.zelda_player_game_state
       set state = p_state,
           version = v_version + 1,
           updated_at = now()
     where player_id = p_player_id
       and version = p_expected_version
    returning version into v_version;
    if v_version is null then
      raise exception 'version_conflict' using errcode = '40001';
    end if;
  end if;

  insert into public.zelda_player_daily_steps (
    player_id, activity_date, steps, source, synced_at
  ) values (
    p_player_id, p_run_date, 20000, 'link_autopilot', now()
  )
  on conflict (player_id, activity_date) do update
    set steps = excluded.steps,
        source = excluded.source,
        synced_at = excluded.synced_at;

  update public.zelda_link_autopilot_runs
     set status = 'completed',
         finished_at = now(),
         result = p_result,
         error_code = null,
         updated_at = now()
   where id = p_run_id
  returning * into v_run;

  return jsonb_build_object(
    'status', 'completed',
    'version', v_version,
    'run', to_jsonb(v_run)
  );
end;
$$;

create or replace function public.zelda_link_autopilot_fail(
  p_run_id uuid,
  p_error_code text
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.zelda_link_autopilot_runs
     set status = 'failed',
         finished_at = now(),
         error_code = left(regexp_replace(coalesce(p_error_code, 'autopilot_failed'), '[^a-z0-9_]', '_', 'g'), 80),
         updated_at = now()
   where id = p_run_id
     and job_name = 'link_daily'
     and status = 'running';
  return found;
end;
$$;

revoke all on function public.zelda_link_autopilot_claim(date, uuid) from public, anon, authenticated;
revoke all on function public.zelda_link_autopilot_commit(uuid, uuid, date, integer, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.zelda_link_autopilot_fail(uuid, text) from public, anon, authenticated;
grant execute on function public.zelda_link_autopilot_claim(date, uuid) to service_role;
grant execute on function public.zelda_link_autopilot_commit(uuid, uuid, date, integer, jsonb, jsonb) to service_role;
grant execute on function public.zelda_link_autopilot_fail(uuid, text) to service_role;

-- Hourly at minute 07 UTC. The Edge Function derives the Europe/Athens date,
-- so DST never changes the local calendar day and repeated calls are no-ops
-- after the first completed run. This also self-heals a missed midnight run.
do $$
begin
  if exists (select 1 from cron.job where jobname = 'zelda-link-autopilot-hourly') then
    perform cron.unschedule('zelda-link-autopilot-hourly');
  end if;
end;
$$;

select cron.schedule(
  'zelda-link-autopilot-hourly',
  '7 * * * *',
  $cron$
  select net.http_post(
    url := 'https://zrbmsziipzabnniqcpav.supabase.co/functions/v1/zelda-account',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', (select decrypted_secret from vault.decrypted_secrets where name = 'zelda_publishable_key' limit 1),
      'x-zelda-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'zelda_cron_secret' limit 1)
    ),
    body := '{"action":"zeldaCronLinkDaily"}'::jsonb,
    timeout_milliseconds := 120000
  );
  $cron$
);
