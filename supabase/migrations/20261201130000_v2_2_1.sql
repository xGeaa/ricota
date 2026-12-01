-- =============================================================================
-- Ricota 2.2.1
--
--   * Combat is gone from the app: drop its tables and functions.
--   * Level and experience are always the GM's: players never change them,
--     not even for characters outside a table.
--   * Shared cache of machine translations of the compendium (filled by the
--     `translate` Edge Function with the service role; readable by everyone).
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Leaving / removing a member no longer touches combat tables
-- ---------------------------------------------------------------------------
create or replace function public.leave_campaign(p_campaign_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member public.campaign_members;
begin
  select * into v_member from public.campaign_members
  where campaign_id = p_campaign_id and user_id = auth.uid();
  if not found then
    raise exception 'ricota:not_a_member' using errcode = '42501';
  end if;
  if v_member.role = 'gm' then
    raise exception 'ricota:gm_cannot_leave';
  end if;

  delete from public.campaign_members
  where campaign_id = p_campaign_id and user_id = auth.uid();

  perform public.log_event(p_campaign_id, 'member_left', '{}'::jsonb, v_member.character_id);
end;
$$;

create or replace function public.remove_member(p_campaign_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member public.campaign_members;
begin
  if not public.is_campaign_gm(p_campaign_id) then
    raise exception 'ricota:not_gm' using errcode = '42501';
  end if;
  select * into v_member from public.campaign_members
  where campaign_id = p_campaign_id and user_id = p_user_id and role = 'player';
  if not found then
    raise exception 'ricota:not_a_member' using errcode = 'P0002';
  end if;

  delete from public.campaign_members
  where campaign_id = p_campaign_id and user_id = p_user_id;

  perform public.log_event(p_campaign_id, 'member_removed', '{}'::jsonb, v_member.character_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Drop combat
-- ---------------------------------------------------------------------------
drop function if exists public.end_my_turn(uuid);
drop function if exists public.next_turn(uuid);
drop function if exists public.advance_turn(uuid);
drop function if exists public.begin_combat(uuid);
drop function if exists public.set_current_combatant(uuid, uuid);
drop function if exists public.delay_combatant(uuid);
drop function if exists public.resume_combatant(uuid);
drop function if exists public.remove_combatant(uuid);
drop function if exists public.end_turn_effects(uuid);
drop function if exists public.new_round_effects(uuid);
drop function if exists public.start_encounter(uuid, text);
drop function if exists public.end_encounter(uuid);
drop function if exists public.add_pc_combatant(uuid, uuid, integer);
drop function if exists public.add_all_pcs(uuid);
drop function if exists public.add_npc_combatant(uuid, text, integer, integer, integer, text, boolean, boolean);
drop function if exists public.set_initiative(uuid, integer);
drop function if exists public.reorder_combatants(uuid, uuid[]);
drop function if exists public.update_npc(uuid, text, integer, integer, text, boolean, boolean);
drop function if exists public.adjust_npc_hp(uuid, integer);
drop function if exists public.set_npc_hp(uuid, integer);
drop function if exists public.set_npc_condition(uuid, text, integer, integer);
drop function if exists public.remove_npc_condition(uuid, text);
drop function if exists public.npc_for_gm(uuid);
drop function if exists public.encounter_for_gm(uuid);
drop function if exists public.resort_combatants(uuid);
drop function if exists public.renumber_combatants(uuid);
drop function if exists public.touch_encounter(uuid);
drop function if exists public.next_combatant_after(uuid, integer);
drop function if exists public.first_combatant(uuid);
drop function if exists public.refresh_npc_status(uuid);

drop table if exists public.npc_secrets cascade;
drop table if exists public.combatants cascade;
drop table if exists public.encounters cascade;

drop function if exists public.tg_npc_secrets_status();

-- ---------------------------------------------------------------------------
-- Level and experience: only the GM of the character's table
-- ---------------------------------------------------------------------------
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
  if v_campaign is null or not public.is_campaign_gm(v_campaign) then
    raise exception 'ricota:gm_only_progress' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Machine translations of compendium entries, shared by everyone
-- ---------------------------------------------------------------------------
create table public.compendium_translations (
  kind text not null check (char_length(kind) between 1 and 20),
  entry_id text not null check (char_length(entry_id) between 1 and 80),
  lang text not null check (lang in ('es')),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  chars integer not null default 0 check (chars >= 0),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (kind, entry_id, lang)
);

create index compendium_translations_month on public.compendium_translations (created_at);

revoke all on table public.compendium_translations from anon, authenticated;
grant select on table public.compendium_translations to authenticated;
alter table public.compendium_translations enable row level security;
create policy compendium_translations_read on public.compendium_translations
  for select to authenticated using (true);
