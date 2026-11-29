-- =============================================================================
-- Ricota · 0002 · Access helpers + RLS for core tables
-- =============================================================================
-- Policies never query an RLS-protected table directly. They call these
-- SECURITY DEFINER helpers, which read campaign_members/characters as the
-- function owner and therefore cannot recurse into the same policies.
-- Every helper is STABLE, pins search_path and only answers about auth.uid().
-- =============================================================================

create or replace function public.is_campaign_member(p_campaign_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.campaign_members m
    where m.campaign_id = p_campaign_id and m.user_id = auth.uid()
  );
$$;

create or replace function public.is_campaign_gm(p_campaign_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.campaigns c
    where c.id = p_campaign_id and c.gm_id = auth.uid()
  );
$$;

-- Campaign the character currently sits in (or null).
create or replace function public.character_campaign_id(p_character_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.campaign_id from public.campaign_members m
  where m.character_id = p_character_id
  limit 1;
$$;

-- Owner, or member of the table where the character sits.
create or replace function public.can_read_character(p_character_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.characters ch
    where ch.id = p_character_id and ch.owner_id = auth.uid()
  )
  or exists (
    select 1
    from public.campaign_members target
    join public.campaign_members me
      on me.campaign_id = target.campaign_id and me.user_id = auth.uid()
    where target.character_id = p_character_id
  );
$$;

-- Owner, or GM of the table where the character sits.
create or replace function public.can_edit_character_state(p_character_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.characters ch
    where ch.id = p_character_id and ch.owner_id = auth.uid()
  )
  or exists (
    select 1
    from public.campaign_members m
    join public.campaigns c on c.id = m.campaign_id
    where m.character_id = p_character_id and c.gm_id = auth.uid()
  );
$$;

-- Two users share at least one table (used to show display names).
create or replace function public.shares_campaign_with(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.campaign_members a
    join public.campaign_members b on b.campaign_id = a.campaign_id
    where a.user_id = auth.uid() and b.user_id = p_user_id
  );
$$;

revoke all on function public.is_campaign_member(uuid) from public, anon;
revoke all on function public.is_campaign_gm(uuid) from public, anon;
revoke all on function public.character_campaign_id(uuid) from public, anon;
revoke all on function public.can_read_character(uuid) from public, anon;
revoke all on function public.can_edit_character_state(uuid) from public, anon;
revoke all on function public.shares_campaign_with(uuid) from public, anon;
grant execute on function public.is_campaign_member(uuid) to authenticated;
grant execute on function public.is_campaign_gm(uuid) to authenticated;
grant execute on function public.character_campaign_id(uuid) to authenticated;
grant execute on function public.can_read_character(uuid) to authenticated;
grant execute on function public.can_edit_character_state(uuid) to authenticated;
grant execute on function public.shares_campaign_with(uuid) to authenticated;

revoke all on function public.generate_invite_code() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Table privileges: start from zero, then grant exactly what the app needs.
-- Column-level grants are the mass-assignment guard: a client can never write
-- owner_id, gm_id, ids, timestamps or live combat state directly.
-- ---------------------------------------------------------------------------
revoke all on table public.profiles from anon, authenticated;
revoke all on table public.characters from anon, authenticated;
revoke all on table public.campaigns from anon, authenticated;
revoke all on table public.campaign_members from anon, authenticated;

grant select on table public.profiles to authenticated;
grant update (display_name, locale) on table public.profiles to authenticated;

grant select, delete on table public.characters to authenticated;
grant insert (
  owner_id, name, level, experience, ancestry_id, heritage_id, background_id,
  class_id, key_ability, ability_boosts, skill_ranks, lores, rank_overrides,
  hp_max_bonus, focus_max, hp_current, focus_points, hero_points,
  spells, currency, inventory, feats, actions, details, notes
) on table public.characters to authenticated;
grant update (
  name, level, experience, ancestry_id, heritage_id, background_id, class_id,
  key_ability, ability_boosts, skill_ranks, lores, rank_overrides, hp_max_bonus,
  focus_max, shield_raised, spell_slots_used, spells, currency, inventory, feats,
  actions, details, notes
) on table public.characters to authenticated;

grant select, delete on table public.campaigns to authenticated;
grant update (name, description, share_dice_by_default) on table public.campaigns to authenticated;

grant select on table public.campaign_members to authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.characters enable row level security;
alter table public.campaigns enable row level security;
alter table public.campaign_members enable row level security;

-- profiles
create policy profiles_select on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.shares_campaign_with(id));

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- characters
create policy characters_select on public.characters
  for select to authenticated
  using (owner_id = auth.uid() or public.can_read_character(id));

create policy characters_insert_own on public.characters
  for insert to authenticated
  with check (owner_id = auth.uid());

create policy characters_update_own on public.characters
  for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create policy characters_delete_own on public.characters
  for delete to authenticated
  using (owner_id = auth.uid());

-- campaigns
create policy campaigns_select_member on public.campaigns
  for select to authenticated
  using (gm_id = auth.uid() or public.is_campaign_member(id));

create policy campaigns_update_gm on public.campaigns
  for update to authenticated
  using (gm_id = auth.uid())
  with check (gm_id = auth.uid());

create policy campaigns_delete_gm on public.campaigns
  for delete to authenticated
  using (gm_id = auth.uid());

-- campaign_members (writes only through RPCs in 0003)
create policy campaign_members_select on public.campaign_members
  for select to authenticated
  using (public.is_campaign_member(campaign_id));
