-- =============================================================================
-- Players can end their own turn.
--
-- The turn-advancing logic moves into an internal function shared by:
--   * next_turn(encounter)   — the GM, at any moment;
--   * end_my_turn(encounter) — the player whose character is acting now.
-- Everything else (end-of-turn effects, round ticks, event log) is unchanged.
-- =============================================================================

create or replace function public.advance_turn(p_encounter_id uuid)
returns public.encounters
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enc public.encounters;
  v_pos int;
  v_next uuid;
  v_round int;
  v_name text;
begin
  select * into v_enc from public.encounters where id = p_encounter_id;
  if v_enc.current_combatant_id is null then
    return public.begin_combat(p_encounter_id);
  end if;
  v_round := greatest(v_enc.round, 1);

  perform public.end_turn_effects(v_enc.current_combatant_id);

  select position into v_pos from public.combatants where id = v_enc.current_combatant_id;
  v_next := public.next_combatant_after(v_enc.id, coalesce(v_pos, -1));

  if v_next is null then
    v_next := public.first_combatant(v_enc.id);
    v_round := v_round + 1;
    perform public.new_round_effects(v_enc.id);
    perform public.log_event(v_enc.campaign_id, 'round_started', jsonb_build_object('round', v_round));
  end if;

  update public.encounters set round = v_round, current_combatant_id = v_next
  where id = v_enc.id returning * into v_enc;

  if v_next is not null then
    select name into v_name from public.combatants where id = v_next;
    perform public.log_event(v_enc.campaign_id, 'turn_started',
      jsonb_build_object('name', v_name, 'round', v_round),
      (select character_id from public.combatants where id = v_next), v_next);
  end if;
  return v_enc;
end;
$$;

revoke all on function public.advance_turn(uuid) from public, anon, authenticated;

create or replace function public.next_turn(p_encounter_id uuid)
returns public.encounters
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Checks GM rights and locks the encounter row.
  perform public.encounter_for_gm(p_encounter_id);
  return public.advance_turn(p_encounter_id);
end;
$$;

create or replace function public.end_my_turn(p_encounter_id uuid)
returns public.encounters
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enc public.encounters;
  v_owner uuid;
begin
  select * into v_enc from public.encounters where id = p_encounter_id for update;
  if not found or not public.is_campaign_member(v_enc.campaign_id) then
    raise exception 'ricota:encounter_not_found' using errcode = 'P0002';
  end if;
  if v_enc.status <> 'active' then
    raise exception 'ricota:encounter_ended';
  end if;
  select ch.owner_id into v_owner
  from public.combatants c
  join public.characters ch on ch.id = c.character_id
  where c.id = v_enc.current_combatant_id;
  if v_owner is distinct from auth.uid() then
    raise exception 'ricota:not_your_turn' using errcode = '42501';
  end if;
  return public.advance_turn(p_encounter_id);
end;
$$;

revoke all on function public.end_my_turn(uuid) from public, anon;
grant execute on function public.end_my_turn(uuid) to authenticated;
revoke all on function public.next_turn(uuid) from public, anon;
grant execute on function public.next_turn(uuid) to authenticated;
