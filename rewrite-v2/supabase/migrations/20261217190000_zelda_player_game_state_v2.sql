create table if not exists public.zelda_player_game_state_v2 (
  player_id uuid primary key references public.zelda_players(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  version bigint not null default 1 check (version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint zelda_player_game_state_v2_state_object check (jsonb_typeof(state) = 'object')
);

alter table public.zelda_player_game_state_v2 enable row level security;
revoke all on table public.zelda_player_game_state_v2 from anon, authenticated;
grant select, insert, update, delete on table public.zelda_player_game_state_v2 to service_role;

comment on table public.zelda_player_game_state_v2 is
  'Isolated Zelda Traveler Rewrite V2 player save. Never shared with the legacy zelda_player_game_state table.';
