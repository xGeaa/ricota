-- =============================================================================
-- Ricota · reference mode
--
-- The app becomes a table companion for looking things up and taking notes;
-- combat is no longer run inside the app (the combat tables stay, unused).
--
--   * The GM can edit every sheet seated at their table.
--   * Level and experience of a seated character change only through the GM
--     (award_xp or a direct edit). Characters outside any table stay fully
--     editable by their owner.
--   * The GM notebook gains entries organised in tabs (NPCs, plots, quests,
--     enemies…), which the GM can share with the players one by one.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Sheets: owner or GM of the table
-- ---------------------------------------------------------------------------
drop policy if exists characters_update_own on public.characters;
create policy characters_update_owner_or_gm on public.characters
  for update to authenticated
  using (public.can_edit_character_state(id))
  with check (public.can_edit_character_state(id));

create or replace function public.tg_guard_progress()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_campaign uuid;
begin
  if (new.level, new.experience) is not distinct from (old.level, old.experience) then
    return new;
  end if;
  v_campaign := public.character_campaign_id(new.id);
  if v_campaign is not null and not public.is_campaign_gm(v_campaign) then
    raise exception 'ricota:gm_only_progress' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function public.tg_guard_progress() from public, anon, authenticated;

create trigger characters_guard_progress
  before update of level, experience on public.characters
  for each row execute function public.tg_guard_progress();

-- ---------------------------------------------------------------------------
-- Experience (official PF2e: 1000 XP per level, the rest carries over)
-- ---------------------------------------------------------------------------
alter table public.event_log drop constraint if exists event_log_kind_check;
alter table public.event_log add constraint event_log_kind_check check (kind in (
  'hp_changed', 'conditions_changed', 'resources_changed', 'level_changed',
  'member_joined', 'member_left', 'member_removed', 'character_assigned',
  'encounter_started', 'encounter_ended', 'combat_started', 'turn_started',
  'round_started', 'combatant_added', 'combatant_removed', 'combatant_delayed',
  'combatant_resumed', 'initiative_changed', 'npc_hp_changed', 'npc_conditions_changed',
  'xp_awarded'
));

create or replace function public.award_xp(
  p_campaign_id uuid,
  p_amount int,
  p_character_ids uuid[] default null
)
returns table (character_id uuid, name text, level smallint, experience smallint)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row record;
  v_level int;
  v_xp int;
begin
  if not public.is_campaign_gm(p_campaign_id) then
    raise exception 'ricota:not_gm' using errcode = '42501';
  end if;
  if p_amount is null or p_amount < -1000 or p_amount > 10000 or p_amount = 0 then
    raise exception 'ricota:invalid_amount';
  end if;

  for v_row in
    select ch.id, ch.name, ch.level, ch.experience
    from public.campaign_members m
    join public.characters ch on ch.id = m.character_id
    where m.campaign_id = p_campaign_id
      and (p_character_ids is null or ch.id = any (p_character_ids))
    order by ch.name
    for update of ch
  loop
    v_level := v_row.level;
    v_xp := greatest(0, v_row.experience + p_amount);
    while v_xp >= 1000 and v_level < 20 loop
      v_level := v_level + 1;
      v_xp := v_xp - 1000;
    end loop;
    v_xp := least(v_xp, 999);

    update public.characters c
    set level = v_level, experience = v_xp
    where c.id = v_row.id;

    perform public.log_event(p_campaign_id, 'xp_awarded', jsonb_build_object(
      'name', v_row.name, 'amount', p_amount, 'level', v_level, 'experience', v_xp
    ), v_row.id);

    character_id := v_row.id;
    name := v_row.name;
    level := v_level;
    experience := v_xp;
    return next;
  end loop;
end;
$$;

revoke all on function public.award_xp(uuid, int, uuid[]) from public, anon;
grant execute on function public.award_xp(uuid, int, uuid[]) to authenticated;

-- ---------------------------------------------------------------------------
-- GM notebook: entries grouped in tabs, optionally shared with the players
-- ---------------------------------------------------------------------------
alter table public.gm_notes
  add column if not exists tabs text[] not null default '{}'
  check (cardinality(tabs) <= 30 and char_length(array_to_string(tabs, '|')) <= 1000);
grant update (tabs) on table public.gm_notes to authenticated;

create table public.gm_entries (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  tab text not null check (char_length(tab) between 1 and 30),
  title text not null check (char_length(title) between 1 and 120),
  body text not null default '' check (char_length(body) <= 20000),
  -- Link to a compendium entry, e.g. {"kind": "creatures", "id": "goblin-warrior"}.
  ref jsonb check (
    ref is null or (
      jsonb_typeof(ref) = 'object'
      and char_length(coalesce(ref ->> 'kind', '')) between 1 and 20
      and char_length(coalesce(ref ->> 'id', '')) between 1 and 80
    )
  ),
  shared boolean not null default false,
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index gm_entries_campaign_tab on public.gm_entries (campaign_id, tab);

create trigger gm_entries_updated_at
  before update on public.gm_entries
  for each row execute function public.tg_set_updated_at();

revoke all on table public.gm_entries from anon, authenticated;
grant select, delete on table public.gm_entries to authenticated;
grant insert (campaign_id, tab, title, body, ref, shared, pinned) on table public.gm_entries to authenticated;
grant update (tab, title, body, ref, shared, pinned) on table public.gm_entries to authenticated;
alter table public.gm_entries enable row level security;

create policy gm_entries_select on public.gm_entries
  for select to authenticated
  using (public.is_campaign_gm(campaign_id) or (shared and public.is_campaign_member(campaign_id)));
create policy gm_entries_insert on public.gm_entries
  for insert to authenticated with check (public.is_campaign_gm(campaign_id));
create policy gm_entries_update on public.gm_entries
  for update to authenticated
  using (public.is_campaign_gm(campaign_id))
  with check (public.is_campaign_gm(campaign_id));
create policy gm_entries_delete on public.gm_entries
  for delete to authenticated using (public.is_campaign_gm(campaign_id));

alter table public.gm_entries replica identity full;
alter publication supabase_realtime add table public.gm_entries;

alter publication supabase_realtime add table public.gm_notes;
