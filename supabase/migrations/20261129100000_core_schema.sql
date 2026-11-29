-- =============================================================================
-- Ricota · 0001 · Core schema: profiles, campaigns, members, characters
-- =============================================================================
-- Derived PF2e values (modifiers, AC, saves, max HP...) are NEVER stored here.
-- Only base choices and live state are persisted; the client computes the rest
-- from the rules data in src/rules.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Generic helpers
-- ---------------------------------------------------------------------------
create or replace function public.tg_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Short invite codes without ambiguous glyphs (no I, O, 0, 1).
-- Entropy comes from gen_random_uuid(), which uses a CSPRNG.
create or replace function public.generate_invite_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  raw bytea := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
  code text := '';
  i int;
begin
  for i in 0..5 loop
    code := code || substr(alphabet, (get_byte(raw, i) % 32) + 1, 1);
  end loop;
  return code;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles (1:1 with auth.users)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null
    check (char_length(btrim(display_name)) between 1 and 40),
  locale text not null default 'es' check (locale in ('es', 'en')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.tg_set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  v_name := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), '');
  if v_name is null then
    v_name := split_part(coalesce(new.email, 'adventurer'), '@', 1);
  end if;
  insert into public.profiles (id, display_name, locale)
  values (
    new.id,
    left(v_name, 40),
    case when new.raw_user_meta_data ->> 'locale' = 'en' then 'en' else 'es' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- characters
-- ---------------------------------------------------------------------------
create table public.characters (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,

  -- identity & build (base choices)
  name text not null check (char_length(btrim(name)) between 1 and 60),
  level smallint not null default 1 check (level between 1 and 20),
  experience smallint not null default 0 check (experience between 0 and 999),
  ancestry_id text not null check (ancestry_id ~ '^[a-z0-9-]{1,40}$'),
  heritage_id text check (heritage_id ~ '^[a-z0-9-]{1,40}$'),
  background_id text not null check (background_id ~ '^[a-z0-9-]{1,40}$'),
  class_id text not null check (class_id ~ '^[a-z0-9-]{1,40}$'),
  key_ability text not null check (key_ability in ('str', 'dex', 'con', 'int', 'wis', 'cha')),
  ability_boosts jsonb not null default '{}'::jsonb
    check (jsonb_typeof(ability_boosts) = 'object' and pg_column_size(ability_boosts) < 8192),
  skill_ranks jsonb not null default '{}'::jsonb
    check (jsonb_typeof(skill_ranks) = 'object' and pg_column_size(skill_ranks) < 8192),
  lores jsonb not null default '[]'::jsonb
    check (jsonb_typeof(lores) = 'array' and pg_column_size(lores) < 16384),
  rank_overrides jsonb not null default '{}'::jsonb
    check (jsonb_typeof(rank_overrides) = 'object' and pg_column_size(rank_overrides) < 8192),
  hp_max_bonus smallint not null default 0 check (hp_max_bonus between -999 and 999),
  focus_max smallint not null default 0 check (focus_max between 0 and 3),

  -- live combat state (edited through RPCs only, see 0004)
  hp_current int not null default 0 check (hp_current between 0 and 9999),
  hp_temp int not null default 0 check (hp_temp between 0 and 9999),
  dying smallint not null default 0 check (dying between 0 and 4),
  wounded smallint not null default 0 check (wounded between 0 and 3),
  hero_points smallint not null default 1 check (hero_points between 0 and 3),
  focus_points smallint not null default 0 check (focus_points between 0 and 3),
  conditions jsonb not null default '[]'::jsonb
    check (jsonb_typeof(conditions) = 'array' and pg_column_size(conditions) < 16384),

  -- owner-edited sheet content
  shield_raised boolean not null default false,
  spell_slots_used jsonb not null default '{}'::jsonb
    check (jsonb_typeof(spell_slots_used) = 'object' and pg_column_size(spell_slots_used) < 4096),
  spells jsonb not null default '[]'::jsonb
    check (jsonb_typeof(spells) = 'array' and pg_column_size(spells) < 131072),
  currency jsonb not null default '{"cp":0,"sp":0,"gp":15,"pp":0}'::jsonb
    check (jsonb_typeof(currency) = 'object' and pg_column_size(currency) < 1024),
  inventory jsonb not null default '[]'::jsonb
    check (jsonb_typeof(inventory) = 'array' and pg_column_size(inventory) < 262144),
  feats jsonb not null default '[]'::jsonb
    check (jsonb_typeof(feats) = 'array' and pg_column_size(feats) < 131072),
  actions jsonb not null default '[]'::jsonb
    check (jsonb_typeof(actions) = 'array' and pg_column_size(actions) < 131072),
  details jsonb not null default '{}'::jsonb
    check (jsonb_typeof(details) = 'object' and pg_column_size(details) < 32768),
  notes text not null default '' check (char_length(notes) <= 20000),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index characters_owner_idx on public.characters (owner_id);

create trigger characters_updated_at
  before update on public.characters
  for each row execute function public.tg_set_updated_at();

-- ---------------------------------------------------------------------------
-- campaigns ("partidas")
-- ---------------------------------------------------------------------------
create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  description text not null default '' check (char_length(description) <= 500),
  gm_id uuid not null references public.profiles (id) on delete cascade,
  invite_code text not null unique check (invite_code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  share_dice_by_default boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index campaigns_gm_idx on public.campaigns (gm_id);

create trigger campaigns_updated_at
  before update on public.campaigns
  for each row execute function public.tg_set_updated_at();

-- ---------------------------------------------------------------------------
-- campaign_members
-- A character can sit at one table at a time (unique character_id).
-- ---------------------------------------------------------------------------
create table public.campaign_members (
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('gm', 'player')),
  character_id uuid unique references public.characters (id) on delete set null,
  joined_at timestamptz not null default now(),
  primary key (campaign_id, user_id),
  constraint gm_has_no_character check (role = 'player' or character_id is null)
);

create index campaign_members_user_idx on public.campaign_members (user_id);

-- Only one GM row per campaign.
create unique index campaign_members_one_gm
  on public.campaign_members (campaign_id) where role = 'gm';
