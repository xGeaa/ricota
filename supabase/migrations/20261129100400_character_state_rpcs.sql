-- =============================================================================
-- Ricota · 0005 · Live character state RPCs (HP, conditions, resources)
-- =============================================================================
-- These are the ONLY write paths for combat state. They are callable by the
-- character owner and by the GM of the table where the character sits.
-- HP changes are deltas applied under a row lock, so concurrent edits from the
-- player and the GM compose instead of overwriting each other.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Pure jsonb helpers for condition arrays: [{ id, value?, duration? }]
-- Shared by PCs (characters.conditions) and NPCs (npc_secrets.conditions).
-- ---------------------------------------------------------------------------
create or replace function public.conditions_upsert(p_list jsonb, p_id text, p_value int, p_duration int)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_id is null or p_id !~ '^[a-z0-9-]{1,40}$'
     or (p_value is not null and p_value not between 1 and 9)
     or (p_duration is not null and p_duration not between 1 and 100) then
    raise exception 'ricota:invalid_condition' using errcode = '22023';
  end if;
  return coalesce((
      select jsonb_agg(c order by ord)
      from jsonb_array_elements(coalesce(p_list, '[]'::jsonb)) with ordinality as t(c, ord)
      where c ->> 'id' <> p_id
    ), '[]'::jsonb)
    || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
      'id', p_id, 'value', p_value, 'duration', p_duration
    )));
end;
$$;

create or replace function public.conditions_remove(p_list jsonb, p_id text)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select coalesce((
    select jsonb_agg(c order by ord)
    from jsonb_array_elements(coalesce(p_list, '[]'::jsonb)) with ordinality as t(c, ord)
    where c ->> 'id' <> p_id
  ), '[]'::jsonb);
$$;

-- End of a creature's turn: frightened goes down by 1 (PF2e core rule).
create or replace function public.conditions_end_turn(p_list jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select coalesce((
    select jsonb_agg(
      case when c ->> 'id' = 'frightened'
        then jsonb_set(c, '{value}', to_jsonb(((c ->> 'value')::int) - 1))
        else c end
      order by ord)
    from jsonb_array_elements(coalesce(p_list, '[]'::jsonb)) with ordinality as t(c, ord)
    where not (c ->> 'id' = 'frightened' and coalesce((c ->> 'value')::int, 1) <= 1)
  ), '[]'::jsonb);
$$;

-- New round: tracked durations (in rounds) tick down; expired ones vanish.
create or replace function public.conditions_tick_round(p_list jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select coalesce((
    select jsonb_agg(
      case when c ? 'duration'
        then jsonb_set(c, '{duration}', to_jsonb(((c ->> 'duration')::int) - 1))
        else c end
      order by ord)
    from jsonb_array_elements(coalesce(p_list, '[]'::jsonb)) with ordinality as t(c, ord)
    where not (c ? 'duration' and (c ->> 'duration')::int <= 1)
  ), '[]'::jsonb);
$$;

revoke all on function public.conditions_upsert(jsonb, text, int, int) from public, anon, authenticated;
revoke all on function public.conditions_remove(jsonb, text) from public, anon, authenticated;
revoke all on function public.conditions_end_turn(jsonb) from public, anon, authenticated;
revoke all on function public.conditions_tick_round(jsonb) from public, anon, authenticated;

create or replace function public.assert_can_edit_character_state(p_character_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'ricota:not_authenticated' using errcode = '28000';
  end if;
  if not public.can_edit_character_state(p_character_id) then
    raise exception 'ricota:forbidden' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.assert_can_edit_character_state(uuid) from public, anon, authenticated;

-- Applies PF2e knock-out/recovery bookkeeping when HP crosses zero:
--  * dropping to 0 HP => dying (1 + wounded), capped at 4
--  * healed above 0 while dying => dying cleared, wounded +1
create or replace function public.apply_hp(
  p_row public.characters,
  p_new_current int,
  p_new_temp int
)
returns public.characters
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_row public.characters := p_row;
begin
  v_row.hp_current := greatest(0, least(9999, p_new_current));
  v_row.hp_temp := greatest(0, least(9999, p_new_temp));

  if p_row.hp_current > 0 and v_row.hp_current = 0 then
    v_row.dying := least(4, greatest(p_row.dying, 1 + p_row.wounded));
  elsif p_row.hp_current = 0 and v_row.hp_current > 0 and p_row.dying > 0 then
    v_row.dying := 0;
    v_row.wounded := least(3, p_row.wounded + 1);
  end if;
  return v_row;
end;
$$;

revoke all on function public.apply_hp(public.characters, int, int) from public, anon, authenticated;

create or replace function public.adjust_hp(
  p_character_id uuid,
  p_delta int,
  p_max_hp int default null
)
returns public.characters
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.characters;
  v_next public.characters;
  v_damage int;
  v_absorbed int;
  v_current int;
begin
  perform public.assert_can_edit_character_state(p_character_id);
  if p_delta is null or abs(p_delta) > 9999 then
    raise exception 'ricota:invalid_amount' using errcode = '22023';
  end if;

  select * into v_row from public.characters where id = p_character_id for update;

  if p_delta < 0 then
    v_damage := -p_delta;
    v_absorbed := least(v_row.hp_temp, v_damage);
    v_next := public.apply_hp(v_row, v_row.hp_current - (v_damage - v_absorbed), v_row.hp_temp - v_absorbed);
  else
    v_current := v_row.hp_current + p_delta;
    if p_max_hp is not null then
      v_current := least(v_current, greatest(p_max_hp, v_row.hp_current));
    end if;
    v_next := public.apply_hp(v_row, v_current, v_row.hp_temp);
  end if;

  update public.characters
  set hp_current = v_next.hp_current, hp_temp = v_next.hp_temp,
      dying = v_next.dying, wounded = v_next.wounded
  where id = p_character_id
  returning * into v_row;
  return v_row;
end;
$$;

create or replace function public.set_hp(
  p_character_id uuid,
  p_current int,
  p_temp int default null,
  p_max_hp int default null
)
returns public.characters
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.characters;
  v_next public.characters;
  v_current int := p_current;
begin
  perform public.assert_can_edit_character_state(p_character_id);
  if p_current is null or p_current < 0 or p_current > 9999
     or (p_temp is not null and (p_temp < 0 or p_temp > 9999)) then
    raise exception 'ricota:invalid_amount' using errcode = '22023';
  end if;

  select * into v_row from public.characters where id = p_character_id for update;
  if p_max_hp is not null then
    v_current := least(v_current, p_max_hp);
  end if;
  v_next := public.apply_hp(v_row, v_current, coalesce(p_temp, v_row.hp_temp));

  update public.characters
  set hp_current = v_next.hp_current, hp_temp = v_next.hp_temp,
      dying = v_next.dying, wounded = v_next.wounded
  where id = p_character_id
  returning * into v_row;
  return v_row;
end;
$$;

create or replace function public.set_condition(
  p_character_id uuid,
  p_condition_id text,
  p_value int default null,
  p_duration int default null
)
returns public.characters
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.characters;
begin
  perform public.assert_can_edit_character_state(p_character_id);
  select * into v_row from public.characters where id = p_character_id for update;

  update public.characters
  set conditions = public.conditions_upsert(v_row.conditions, p_condition_id, p_value, p_duration)
  where id = p_character_id
  returning * into v_row;
  return v_row;
end;
$$;

create or replace function public.remove_condition(p_character_id uuid, p_condition_id text)
returns public.characters
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.characters;
begin
  perform public.assert_can_edit_character_state(p_character_id);
  select * into v_row from public.characters where id = p_character_id for update;

  update public.characters
  set conditions = public.conditions_remove(v_row.conditions, p_condition_id)
  where id = p_character_id
  returning * into v_row;
  return v_row;
end;
$$;

create or replace function public.set_resources(
  p_character_id uuid,
  p_dying int default null,
  p_wounded int default null,
  p_hero_points int default null,
  p_focus_points int default null
)
returns public.characters
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.characters;
begin
  perform public.assert_can_edit_character_state(p_character_id);

  update public.characters
  set dying = coalesce(p_dying, dying),
      wounded = coalesce(p_wounded, wounded),
      hero_points = coalesce(p_hero_points, hero_points),
      focus_points = least(coalesce(p_focus_points, focus_points), focus_max)
  where id = p_character_id
  returning * into v_row;
  return v_row;
exception when check_violation then
  raise exception 'ricota:invalid_amount' using errcode = '22023';
end;
$$;

revoke all on function public.adjust_hp(uuid, int, int) from public, anon;
revoke all on function public.set_hp(uuid, int, int, int) from public, anon;
revoke all on function public.set_condition(uuid, text, int, int) from public, anon;
revoke all on function public.remove_condition(uuid, text) from public, anon;
revoke all on function public.set_resources(uuid, int, int, int, int) from public, anon;
grant execute on function public.adjust_hp(uuid, int, int) to authenticated;
grant execute on function public.set_hp(uuid, int, int, int) to authenticated;
grant execute on function public.set_condition(uuid, text, int, int) to authenticated;
grant execute on function public.remove_condition(uuid, text) to authenticated;
grant execute on function public.set_resources(uuid, int, int, int, int) to authenticated;
