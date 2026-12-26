-- Phase C party: tiny rows only, service-role access via zelda-account edge
-- function. No realtime, no push. RLS on with no policies = deny direct access.
create table if not exists public.zelda_parties (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now()
);
create table if not exists public.zelda_party_members (
  player_id uuid primary key,
  party_id uuid not null references public.zelda_parties(id) on delete cascade,
  joined_at timestamptz not null default now()
);
create table if not exists public.zelda_party_invites (
  id uuid primary key default gen_random_uuid(),
  from_player uuid not null,
  to_player uuid not null,
  status text not null default 'pending' check (status in ('pending','accepted','declined','expired')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '7 days')
);
create unique index if not exists zelda_party_invites_pending_unique
  on public.zelda_party_invites(from_player,to_player) where status='pending';
create table if not exists public.zelda_party_transfers (
  id uuid primary key default gen_random_uuid(),
  from_player uuid not null,
  to_player uuid not null,
  transfer_date date not null,
  steps integer not null check (steps > 0 and steps <= 2000),
  created_at timestamptz not null default now()
);
create table if not exists public.zelda_party_hidden_spots (
  party_id uuid not null references public.zelda_parties(id) on delete cascade,
  spot text not null,
  found_by uuid,
  created_at timestamptz not null default now(),
  primary key (party_id, spot)
);
alter table public.zelda_parties enable row level security;
alter table public.zelda_party_members enable row level security;
alter table public.zelda_party_invites enable row level security;
alter table public.zelda_party_transfers enable row level security;
alter table public.zelda_party_hidden_spots enable row level security;
