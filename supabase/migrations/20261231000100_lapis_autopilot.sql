-- Lapis: visible autonomous companion player (12,000 steps/day, one
-- section/day, same autopilot rules as link). Display name exactly
-- "Lapis"; active=true so Lapis appears in travelers/ranking like link.
-- The PIN is never written here: it lives only as the Edge Function
-- secret LAPIS_PIN and the Edge Function hashes it into this row on each
-- cron run. Until that secret is set, the placeholder credential below
-- is unusable and the cron action refuses to run. If a real player
-- already owns the name "lapis" with a different id, the unique
-- normalized_name constraint stops this migration instead of hijacking
-- that account. Reuses Vault secrets zelda_cron_secret and
-- zelda_publishable_key; the cron caller can choose nothing.

create extension if not exists pg_cron;
create extension if not exists pg_net;

insert into public.zelda_players (
  id, display_name, normalized_name, pin_salt, pin_hash, pin_iterations,
  credential_type, active
) values (
  'b1efff68-4bd3-4d8d-b118-a6b1d39bb964', 'Lapis', 'lapis',
  repeat('0', 32), repeat('0', 64), 310000, 'pin', true
)
on conflict (id) do update
  set display_name = 'Lapis',
      normalized_name = 'lapis',
      active = true;

create or replace function public.zelda_lapis_autopilot_claim(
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
      and normalized_name = 'lapis'
      and active = true
  ) then
    raise exception 'lapis_not_found' using errcode = 'P0002';
  end if;

  insert into public.zelda_link_autopilot_runs (
    job_name, run_date, player_id, status, attempt_count, started_at, result
  ) values (
    'lapis_daily', p_run_date, p_player_id, 'running', 1, now(), '{}'::jsonb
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
   where job_name = 'lapis_daily'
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

create or replace function public.zelda_lapis_autopilot_commit(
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
     or v_run.job_name <> 'lapis_daily'
     or v_run.player_id <> p_player_id
     or v_run.run_date <> p_run_date
     or v_run.status <> 'running' then
    raise exception 'invalid_autopilot_run' using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.zelda_players
    where id = p_player_id
      and normalized_name = 'lapis'
      and active = true
  ) then
    raise exception 'lapis_not_found' using errcode = 'P0002';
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
    p_player_id, p_run_date, 12000, 'lapis_autopilot', now()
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

create or replace function public.zelda_lapis_autopilot_fail(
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
     and job_name = 'lapis_daily'
     and status = 'running';
  return found;
end;
$$;

revoke all on function public.zelda_lapis_autopilot_claim(date, uuid) from public, anon, authenticated;
revoke all on function public.zelda_lapis_autopilot_commit(uuid, uuid, date, integer, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.zelda_lapis_autopilot_fail(uuid, text) from public, anon, authenticated;
grant execute on function public.zelda_lapis_autopilot_claim(date, uuid) to service_role;
grant execute on function public.zelda_lapis_autopilot_commit(uuid, uuid, date, integer, jsonb, jsonb) to service_role;
grant execute on function public.zelda_lapis_autopilot_fail(uuid, text) to service_role;


-- Hourly at minute 17 UTC (offset from link's minute 07). The Edge
-- Function derives the Europe/Athens date; repeated calls are no-ops
-- after the first completed run of the day.
do $$
begin
  if exists (select 1 from cron.job where jobname = 'zelda-lapis-autopilot-hourly') then
    perform cron.unschedule('zelda-lapis-autopilot-hourly');
  end if;
end;
$$;

select cron.schedule(
  'zelda-lapis-autopilot-hourly',
  '17 * * * *',
  $cron$
  select net.http_post(
    url := 'https://zrbmsziipzabnniqcpav.supabase.co/functions/v1/zelda-account',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', (select decrypted_secret from vault.decrypted_secrets where name = 'zelda_publishable_key' limit 1),
      'x-zelda-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'zelda_cron_secret' limit 1)
    ),
    body := '{"action":"zeldaCronLapisDaily"}'::jsonb,
    timeout_milliseconds := 120000
  );
  $cron$
);
