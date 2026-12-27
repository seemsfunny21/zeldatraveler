-- linkfast: hidden accelerated QA player.
--
-- Every 2 minutes the cron below calls the fixed Edge action
-- zeldaCronLinkfast. The Edge Function runs one simulated 12,000-step day
-- through the same autopilot logic as link, on a separate inactive account.
-- linkfast is never a traveler, party member or ranking participant: the
-- account is inactive, no zelda_player_daily_steps rows are written for it,
-- and its progress is readable only from the seemsfunny Admin log (plus the
-- observe-only health marker). The schedule removes itself when the campaign
-- completes, when a run fails/stalls, or at the simulated-day limit.
-- Secrets are never written in this file; it reuses the existing Vault
-- secrets zelda_cron_secret and zelda_publishable_key.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Fixed hidden test account. The credential columns hold unusable
-- placeholders (not derived from any PIN/password) and active=false makes
-- login impossible. If a real player already owns the name "linkfast" with
-- a different id, the unique normalized_name constraint stops this
-- migration instead of hijacking that account.
insert into public.zelda_players (
  id, display_name, normalized_name, pin_salt, pin_hash, pin_iterations,
  credential_type, active
) values (
  '2e51f15f-423d-466a-af75-af1b6f40bc06', 'linkfast', 'linkfast',
  repeat('0', 32), repeat('0', 64), 310000, 'pin', false
)
on conflict (id) do update
  set display_name = 'linkfast',
      normalized_name = 'linkfast',
      active = false;

-- Guarantee the hidden account can never surface through party surfaces.
delete from public.zelda_party_members
 where player_id = '2e51f15f-423d-466a-af75-af1b6f40bc06';
delete from public.zelda_party_invites
 where from_player = '2e51f15f-423d-466a-af75-af1b6f40bc06'
    or to_player = '2e51f15f-423d-466a-af75-af1b6f40bc06';

create or replace function public.zelda_linkfast_unschedule()
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if exists (select 1 from cron.job where jobname = 'zelda-linkfast-2min') then
    perform cron.unschedule('zelda-linkfast-2min');
    return true;
  end if;
  return false;
end;
$$;

create or replace function public.zelda_linkfast_schedule()
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.zelda_linkfast_unschedule();
  perform cron.schedule(
    'zelda-linkfast-2min',
    '*/2 * * * *',
    $cron$
    select net.http_post(
      url := 'https://zrbmsziipzabnniqcpav.supabase.co/functions/v1/zelda-account',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'apikey', (select decrypted_secret from vault.decrypted_secrets where name = 'zelda_publishable_key' limit 1),
        'x-zelda-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'zelda_cron_secret' limit 1)
      ),
      body := '{"action":"zeldaCronLinkfast"}'::jsonb,
      timeout_milliseconds := 120000
    );
    $cron$
  );
  return true;
end;
$$;

create or replace function public.zelda_linkfast_claim()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_player_id constant uuid := '2e51f15f-423d-466a-af75-af1b6f40bc06';
  v_latest public.zelda_link_autopilot_runs%rowtype;
  v_run public.zelda_link_autopilot_runs%rowtype;
  v_completed integer;
  v_next_date date;
  v_stopped_reason text;
begin
  -- One claim at a time, even if cron deliveries overlap.
  perform pg_advisory_xact_lock(hashtext('zelda_linkfast_2min'));

  if not exists (
    select 1
    from public.zelda_players
    where id = v_player_id
      and normalized_name = 'linkfast'
      and active = false
  ) then
    raise exception 'linkfast_not_found' using errcode = 'P0002';
  end if;

  select *
    into v_latest
    from public.zelda_link_autopilot_runs
   where job_name = 'linkfast_2min'
     and player_id = v_player_id
   order by run_date desc
   limit 1
   for update;

  select count(*)
    into v_completed
    from public.zelda_link_autopilot_runs
   where job_name = 'linkfast_2min'
     and player_id = v_player_id
     and status = 'completed';

  if found and v_latest.status = 'running' then
    if v_latest.started_at > now() - interval '10 minutes' then
      return jsonb_build_object(
        'status', 'running',
        'run_id', v_latest.id,
        'run_date', v_latest.run_date,
        'simulated_day', v_completed + 1,
        'run', to_jsonb(v_latest)
      );
    end if;
    -- A run that never committed is a bug to inspect, not a silent retry.
    update public.zelda_link_autopilot_runs
       set status = 'failed',
           finished_at = now(),
           error_code = 'linkfast_stale_running',
           updated_at = now()
     where id = v_latest.id
    returning * into v_latest;
    perform public.zelda_linkfast_unschedule();
    return jsonb_build_object(
      'status', 'stopped_bug',
      'run_id', v_latest.id,
      'run_date', v_latest.run_date,
      'simulated_day', v_completed,
      'run', to_jsonb(v_latest)
    );
  end if;

  if found and v_latest.status = 'failed' then
    perform public.zelda_linkfast_unschedule();
    return jsonb_build_object(
      'status', 'stopped_bug',
      'run_id', v_latest.id,
      'run_date', v_latest.run_date,
      'simulated_day', v_completed,
      'run', to_jsonb(v_latest)
    );
  end if;

  if found and v_latest.status = 'completed' then
    v_stopped_reason := coalesce(v_latest.result ->> 'stoppedReason', '');
    if coalesce((v_latest.result ->> 'campaignCompleted')::boolean, false)
       or v_stopped_reason <> '' then
      perform public.zelda_linkfast_unschedule();
      return jsonb_build_object(
        'status', case
          when v_stopped_reason = 'simulated_day_limit' then 'stopped_limit'
          when v_stopped_reason <> '' then 'stopped_bug'
          else 'stopped_completed'
        end,
        'run_id', v_latest.id,
        'run_date', v_latest.run_date,
        'simulated_day', v_completed,
        'run', to_jsonb(v_latest)
      );
    end if;
  end if;

  if v_completed >= 180 then
    perform public.zelda_linkfast_unschedule();
    return jsonb_build_object(
      'status', 'stopped_limit',
      'run_id', v_latest.id,
      'run_date', v_latest.run_date,
      'simulated_day', v_completed,
      'run', to_jsonb(v_latest)
    );
  end if;

  v_next_date := coalesce(
    v_latest.run_date + 1,
    (now() at time zone 'Europe/Athens')::date
  );

  insert into public.zelda_link_autopilot_runs (
    job_name, run_date, player_id, status, attempt_count, started_at, result
  ) values (
    'linkfast_2min', v_next_date, v_player_id, 'running', 1, now(), '{}'::jsonb
  )
  returning * into v_run;

  return jsonb_build_object(
    'status', 'claimed',
    'run_id', v_run.id,
    'run_date', v_run.run_date,
    'simulated_day', v_completed + 1,
    'run', to_jsonb(v_run)
  );
end;
$$;

create or replace function public.zelda_linkfast_commit(
  p_run_id uuid,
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
  v_player_id constant uuid := '2e51f15f-423d-466a-af75-af1b6f40bc06';
  v_run public.zelda_link_autopilot_runs%rowtype;
  v_version integer;
begin
  if p_run_id is null
     or p_expected_version is null or p_expected_version < 0
     or p_state is null or jsonb_typeof(p_state) <> 'object'
     or p_result is null or jsonb_typeof(p_result) <> 'object' then
    raise exception 'invalid_linkfast_commit' using errcode = '22023';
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
     or v_run.job_name <> 'linkfast_2min'
     or v_run.player_id <> v_player_id
     or v_run.status <> 'running' then
    raise exception 'invalid_linkfast_run' using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.zelda_players
    where id = v_player_id
      and normalized_name = 'linkfast'
      and active = false
  ) then
    raise exception 'linkfast_not_found' using errcode = 'P0002';
  end if;

  select version
    into v_version
    from public.zelda_player_game_state
   where player_id = v_player_id
   for update;

  if not found then
    if p_expected_version <> 0 then
      raise exception 'version_conflict' using errcode = '40001';
    end if;
    insert into public.zelda_player_game_state (player_id, state, version, updated_at)
    values (v_player_id, p_state, 1, now())
    returning version into v_version;
  else
    if v_version <> p_expected_version then
      raise exception 'version_conflict' using errcode = '40001';
    end if;
    update public.zelda_player_game_state
       set state = p_state,
           version = v_version + 1,
           updated_at = now()
     where player_id = v_player_id
       and version = p_expected_version
    returning version into v_version;
    if v_version is null then
      raise exception 'version_conflict' using errcode = '40001';
    end if;
  end if;

  -- Deliberately no zelda_player_daily_steps row: simulated steps must never
  -- enter weekly ranking or any real player's totals.

  update public.zelda_link_autopilot_runs
     set status = 'completed',
         finished_at = now(),
         result = p_result,
         error_code = null,
         updated_at = now()
   where id = p_run_id
  returning * into v_run;

  if coalesce((p_result ->> 'campaignCompleted')::boolean, false)
     or coalesce(p_result ->> 'stoppedReason', '') <> '' then
    perform public.zelda_linkfast_unschedule();
  end if;

  return jsonb_build_object(
    'status', 'completed',
    'version', v_version,
    'run', to_jsonb(v_run)
  );
end;
$$;

create or replace function public.zelda_linkfast_fail(
  p_run_id uuid,
  p_error_code text
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_updated boolean;
begin
  update public.zelda_link_autopilot_runs
     set status = 'failed',
         finished_at = now(),
         error_code = left(regexp_replace(coalesce(p_error_code, 'linkfast_failed'), '[^a-z0-9_]', '_', 'g'), 80),
         updated_at = now()
   where id = p_run_id
     and job_name = 'linkfast_2min'
     and player_id = '2e51f15f-423d-466a-af75-af1b6f40bc06'
     and status = 'running';
  v_updated := found;
  if v_updated then
    perform public.zelda_linkfast_unschedule();
  end if;
  return v_updated;
end;
$$;

revoke all on function public.zelda_linkfast_unschedule() from public, anon, authenticated;
revoke all on function public.zelda_linkfast_schedule() from public, anon, authenticated;
revoke all on function public.zelda_linkfast_claim() from public, anon, authenticated;
revoke all on function public.zelda_linkfast_commit(uuid, integer, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.zelda_linkfast_fail(uuid, text) from public, anon, authenticated;
grant execute on function public.zelda_linkfast_unschedule() to service_role;
grant execute on function public.zelda_linkfast_schedule() to service_role;
grant execute on function public.zelda_linkfast_claim() to service_role;
grant execute on function public.zelda_linkfast_commit(uuid, integer, jsonb, jsonb) to service_role;
grant execute on function public.zelda_linkfast_fail(uuid, text) to service_role;

-- Start the accelerated test. It stops and unschedules itself at the end,
-- on failure/stall, or at 180 simulated days.
select public.zelda_linkfast_schedule();
