-- =============================================================================
-- Ricota · 0006 · Encounters, initiative and NPCs
-- =============================================================================
-- Visibility model:
--   * encounters / combatants  -> every member of the table (hidden NPC rows
--     are filtered out for players by RLS).
--   * npc_secrets              -> GM only. Exact HP, AC, notes and conditions of
--     enemies live here; players only see combatants.health_status, which a
--     trigger derives from the secrets.
-- All writes go through GM-checked RPCs so ordering and turn changes are atomic.
-- Every RPC "touches" the encounter row so clients get one realtime signal to
-- reconcile (this also covers rows that just became invisible to a player).
-- =============================================================================

create table public.encounters (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 60),
  status text not null default 'active' check (status in ('active', 'ended')),
  round int not null default 0 check (round between 0 and 9999),
  current_combatant_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index encounters_one_active
  on public.encounters (campaign_id) where status = 'active';

create trigger encounters_updated_at
  before update on public.encounters
  for each row execute function public.tg_set_updated_at();

create table public.combatants (
  id uuid primary key default gen_random_uuid(),
  encounter_id uuid not null references public.encounters (id) on delete cascade,
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  kind text not null check (kind in ('pc', 'npc')),
  character_id uuid references public.characters (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  initiative smallint check (initiative between -50 and 99),
  position int not null default 0,
  is_delayed boolean not null default false,
  is_visible boolean not null default true,
  show_status boolean not null default true,
  health_status text not null default 'unknown'
    check (health_status in ('unknown', 'unhurt', 'hurt', 'bloodied', 'critical', 'down')),
  created_at timestamptz not null default now(),
  constraint pc_has_character check ((kind = 'pc') = (character_id is not null)),
  constraint pc_always_visible check (kind = 'npc' or is_visible)
);

create index combatants_encounter_idx on public.combatants (encounter_id, position);
create unique index combatants_one_pc_per_encounter
  on public.combatants (encounter_id, character_id) where character_id is not null;

alter table public.encounters
  add constraint encounters_current_combatant_fk
  foreign key (current_combatant_id) references public.combatants (id) on delete set null;

create table public.npc_secrets (
  combatant_id uuid primary key references public.combatants (id) on delete cascade,
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  hp_current int not null check (hp_current between 0 and 99999),
  hp_max int not null check (hp_max between 1 and 99999),
  ac smallint not null default 10 check (ac between 0 and 99),
  notes text not null default '' check (char_length(notes) <= 4000),
  conditions jsonb not null default '[]'::jsonb
    check (jsonb_typeof(conditions) = 'array' and pg_column_size(conditions) < 16384),
  updated_at timestamptz not null default now()
);

create trigger npc_secrets_updated_at
  before update on public.npc_secrets
  for each row execute function public.tg_set_updated_at();

-- ---------------------------------------------------------------------------
-- Privileges & RLS (read-only for clients; writes via RPC)
-- ---------------------------------------------------------------------------
revoke all on table public.encounters from anon, authenticated;
revoke all on table public.combatants from anon, authenticated;
revoke all on table public.npc_secrets from anon, authenticated;
grant select on table public.encounters to authenticated;
grant select on table public.combatants to authenticated;
grant select on table public.npc_secrets to authenticated;

alter table public.encounters enable row level security;
alter table public.combatants enable row level security;
alter table public.npc_secrets enable row level security;

create policy encounters_select on public.encounters
  for select to authenticated using (public.is_campaign_member(campaign_id));

create policy combatants_select on public.combatants
  for select to authenticated
  using (
    public.is_campaign_gm(campaign_id)
    or (public.is_campaign_member(campaign_id) and is_visible)
  );

create policy npc_secrets_select_gm on public.npc_secrets
  for select to authenticated using (public.is_campaign_gm(campaign_id));

-- ---------------------------------------------------------------------------
-- Derived public status for NPCs
-- ---------------------------------------------------------------------------
create or replace function public.npc_health_status(p_current int, p_max int)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_current <= 0 then 'down'
    when p_current::numeric / p_max <= 0.25 then 'critical'
    when p_current::numeric / p_max <= 0.5 then 'bloodied'
    when p_current < p_max then 'hurt'
    else 'unhurt'
  end;
$$;

create or replace function public.refresh_npc_status(p_combatant_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.combatants c
  set health_status = case
    when not c.show_status then 'unknown'
    else public.npc_health_status(s.hp_current, s.hp_max)
  end
  from public.npc_secrets s
  where c.id = p_combatant_id and s.combatant_id = c.id
    and c.health_status is distinct from (case
      when not c.show_status then 'unknown'
      else public.npc_health_status(s.hp_current, s.hp_max) end);
$$;

create or replace function public.tg_npc_secrets_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.refresh_npc_status(new.combatant_id);
  return new;
end;
$$;

create trigger npc_secrets_status
  after insert or update of hp_current, hp_max on public.npc_secrets
  for each row execute function public.tg_npc_secrets_status();

-- ---------------------------------------------------------------------------
-- Internal helpers
-- ---------------------------------------------------------------------------
create or replace function public.encounter_for_gm(p_encounter_id uuid)
returns public.encounters
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enc public.encounters;
begin
  select * into v_enc from public.encounters where id = p_encounter_id for update;
  if not found then
    raise exception 'ricota:encounter_not_found' using errcode = 'P0002';
  end if;
  if not public.is_campaign_gm(v_enc.campaign_id) then
    raise exception 'ricota:not_gm' using errcode = '42501';
  end if;
  if v_enc.status <> 'active' then
    raise exception 'ricota:encounter_ended';
  end if;
  return v_enc;
end;
$$;

-- Initiative order: highest first; on ties enemies act before PCs (PF2e),
-- then insertion order. Unrolled initiative goes last.
create or replace function public.resort_combatants(p_encounter_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  with ordered as (
    select id, row_number() over (
      order by initiative desc nulls last, (kind = 'pc') asc, created_at asc
    ) * 10 as pos
    from public.combatants where encounter_id = p_encounter_id
  )
  update public.combatants c set position = o.pos
  from ordered o where o.id = c.id and c.position <> o.pos;
$$;

create or replace function public.renumber_combatants(p_encounter_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  with ordered as (
    select id, row_number() over (order by position, created_at) * 10 as pos
    from public.combatants where encounter_id = p_encounter_id
  )
  update public.combatants c set position = o.pos
  from ordered o where o.id = c.id and c.position <> o.pos;
$$;

create or replace function public.touch_encounter(p_encounter_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.encounters set updated_at = now() where id = p_encounter_id;
$$;

-- Next combatant after a position (non-delayed), or null at the end of the round.
create or replace function public.next_combatant_after(p_encounter_id uuid, p_position int)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.combatants
  where encounter_id = p_encounter_id and not is_delayed and position > p_position
  order by position limit 1;
$$;

create or replace function public.first_combatant(p_encounter_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.combatants
  where encounter_id = p_encounter_id and not is_delayed
  order by position limit 1;
$$;

revoke all on function public.npc_health_status(int, int) from public, anon;
revoke all on function public.refresh_npc_status(uuid) from public, anon, authenticated;
revoke all on function public.tg_npc_secrets_status() from public, anon, authenticated;
revoke all on function public.encounter_for_gm(uuid) from public, anon, authenticated;
revoke all on function public.resort_combatants(uuid) from public, anon, authenticated;
revoke all on function public.renumber_combatants(uuid) from public, anon, authenticated;
revoke all on function public.touch_encounter(uuid) from public, anon, authenticated;
revoke all on function public.next_combatant_after(uuid, int) from public, anon, authenticated;
revoke all on function public.first_combatant(uuid) from public, anon, authenticated;
grant execute on function public.npc_health_status(int, int) to authenticated;

-- ---------------------------------------------------------------------------
-- Encounter lifecycle
-- ---------------------------------------------------------------------------
create or replace function public.start_encounter(p_campaign_id uuid, p_name text default '')
returns public.encounters
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enc public.encounters;
begin
  if not public.is_campaign_gm(p_campaign_id) then
    raise exception 'ricota:not_gm' using errcode = '42501';
  end if;
  begin
    insert into public.encounters (campaign_id, name)
    values (p_campaign_id, left(coalesce(p_name, ''), 60))
    returning * into v_enc;
  exception when unique_violation then
    raise exception 'ricota:encounter_already_active';
  end;
  perform public.log_event(p_campaign_id, 'encounter_started', jsonb_build_object('name', v_enc.name));
  return v_enc;
end;
$$;

create or replace function public.end_encounter(p_encounter_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enc public.encounters := public.encounter_for_gm(p_encounter_id);
begin
  update public.encounters
  set status = 'ended', current_combatant_id = null
  where id = v_enc.id;
  perform public.log_event(v_enc.campaign_id, 'encounter_ended',
    jsonb_build_object('name', v_enc.name, 'rounds', v_enc.round));
end;
$$;

create or replace function public.add_pc_combatant(
  p_encounter_id uuid,
  p_character_id uuid,
  p_initiative int default null
)
returns public.combatants
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enc public.encounters := public.encounter_for_gm(p_encounter_id);
  v_name text;
  v_row public.combatants;
begin
  select ch.name into v_name
  from public.characters ch
  join public.campaign_members m on m.character_id = ch.id
  where ch.id = p_character_id and m.campaign_id = v_enc.campaign_id;
  if not found then
    raise exception 'ricota:character_not_in_campaign' using errcode = 'P0002';
  end if;

  insert into public.combatants (encounter_id, campaign_id, kind, character_id, name, initiative)
  values (v_enc.id, v_enc.campaign_id, 'pc', p_character_id, v_name, p_initiative)
  on conflict (encounter_id, character_id) where character_id is not null
  do update set initiative = coalesce(excluded.initiative, public.combatants.initiative)
  returning * into v_row;

  perform public.resort_combatants(v_enc.id);
  perform public.touch_encounter(v_enc.id);
  perform public.log_event(v_enc.campaign_id, 'combatant_added',
    jsonb_build_object('name', v_name, 'initiative', p_initiative), p_character_id, v_row.id);
  return v_row;
end;
$$;

create or replace function public.add_all_pcs(p_encounter_id uuid)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enc public.encounters := public.encounter_for_gm(p_encounter_id);
  v_count int;
begin
  insert into public.combatants (encounter_id, campaign_id, kind, character_id, name)
  select v_enc.id, v_enc.campaign_id, 'pc', ch.id, ch.name
  from public.campaign_members m
  join public.characters ch on ch.id = m.character_id
  where m.campaign_id = v_enc.campaign_id
  on conflict (encounter_id, character_id) where character_id is not null do nothing;
  get diagnostics v_count = row_count;

  perform public.resort_combatants(v_enc.id);
  perform public.touch_encounter(v_enc.id);
  return v_count;
end;
$$;

create or replace function public.add_npc_combatant(
  p_encounter_id uuid,
  p_name text,
  p_hp_max int,
  p_ac int,
  p_initiative int default null,
  p_notes text default '',
  p_visible boolean default true,
  p_show_status boolean default true
)
returns public.combatants
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enc public.encounters := public.encounter_for_gm(p_encounter_id);
  v_row public.combatants;
begin
  insert into public.combatants (
    encounter_id, campaign_id, kind, name, initiative, is_visible, show_status
  ) values (
    v_enc.id, v_enc.campaign_id, 'npc', btrim(p_name), p_initiative,
    coalesce(p_visible, true), coalesce(p_show_status, true)
  ) returning * into v_row;

  insert into public.npc_secrets (combatant_id, campaign_id, hp_current, hp_max, ac, notes)
  values (v_row.id, v_enc.campaign_id, p_hp_max, p_hp_max, coalesce(p_ac, 10), left(coalesce(p_notes, ''), 4000));

  perform public.resort_combatants(v_enc.id);
  perform public.touch_encounter(v_enc.id);
  perform public.log_event(v_enc.campaign_id, 'combatant_added',
    jsonb_build_object('name', v_row.name, 'initiative', p_initiative, 'npc', true), null, v_row.id);

  select * into v_row from public.combatants where id = v_row.id;
  return v_row;
exception when check_violation then
  raise exception 'ricota:invalid_combatant' using errcode = '22023';
end;
$$;

-- GM, or the owner of a PC combatant (players may enter their own roll).
create or replace function public.set_initiative(p_combatant_id uuid, p_initiative int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_c public.combatants;
  v_owner uuid;
begin
  select * into v_c from public.combatants where id = p_combatant_id for update;
  if not found then
    raise exception 'ricota:combatant_not_found' using errcode = 'P0002';
  end if;
  select owner_id into v_owner from public.characters where id = v_c.character_id;
  if not public.is_campaign_gm(v_c.campaign_id) and v_owner is distinct from auth.uid() then
    raise exception 'ricota:forbidden' using errcode = '42501';
  end if;
  if p_initiative is not null and p_initiative not between -50 and 99 then
    raise exception 'ricota:invalid_amount' using errcode = '22023';
  end if;

  update public.combatants set initiative = p_initiative where id = p_combatant_id;
  perform public.resort_combatants(v_c.encounter_id);
  perform public.touch_encounter(v_c.encounter_id);
  perform public.log_event(v_c.campaign_id, 'initiative_changed',
    jsonb_build_object('name', v_c.name, 'initiative', p_initiative), v_c.character_id, v_c.id);
end;
$$;

create or replace function public.reorder_combatants(p_encounter_id uuid, p_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enc public.encounters := public.encounter_for_gm(p_encounter_id);
begin
  update public.combatants c
  set position = o.ord * 10
  from unnest(p_ids) with ordinality as o(id, ord)
  where c.id = o.id and c.encounter_id = v_enc.id;
  perform public.renumber_combatants(v_enc.id);
  perform public.touch_encounter(v_enc.id);
end;
$$;

create or replace function public.begin_combat(p_encounter_id uuid)
returns public.encounters
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enc public.encounters := public.encounter_for_gm(p_encounter_id);
  v_first uuid := public.first_combatant(p_encounter_id);
  v_name text;
begin
  if v_first is null then
    raise exception 'ricota:no_combatants';
  end if;
  update public.encounters set round = 1, current_combatant_id = v_first
  where id = v_enc.id returning * into v_enc;
  select name into v_name from public.combatants where id = v_first;
  perform public.log_event(v_enc.campaign_id, 'combat_started', jsonb_build_object('round', 1));
  perform public.log_event(v_enc.campaign_id, 'turn_started',
    jsonb_build_object('name', v_name, 'round', 1), null, v_first);
  return v_enc;
end;
$$;

-- End-of-turn bookkeeping for the creature whose turn is ending.
create or replace function public.end_turn_effects(p_combatant_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_c public.combatants;
begin
  select * into v_c from public.combatants where id = p_combatant_id;
  if not found then
    return;
  end if;
  if v_c.kind = 'pc' then
    update public.characters
    set conditions = public.conditions_end_turn(conditions)
    where id = v_c.character_id
      and conditions is distinct from public.conditions_end_turn(conditions);
  else
    update public.npc_secrets
    set conditions = public.conditions_end_turn(conditions)
    where combatant_id = v_c.id
      and conditions is distinct from public.conditions_end_turn(conditions);
  end if;
end;
$$;

-- Start of a new round: tracked durations tick for everyone in the fight.
create or replace function public.new_round_effects(p_encounter_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.characters ch
  set conditions = public.conditions_tick_round(ch.conditions)
  from public.combatants c
  where c.encounter_id = p_encounter_id and c.character_id = ch.id
    and ch.conditions is distinct from public.conditions_tick_round(ch.conditions);

  update public.npc_secrets s
  set conditions = public.conditions_tick_round(s.conditions)
  from public.combatants c
  where c.encounter_id = p_encounter_id and c.id = s.combatant_id
    and s.conditions is distinct from public.conditions_tick_round(s.conditions);
$$;

revoke all on function public.end_turn_effects(uuid) from public, anon, authenticated;
revoke all on function public.new_round_effects(uuid) from public, anon, authenticated;

create or replace function public.next_turn(p_encounter_id uuid)
returns public.encounters
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enc public.encounters := public.encounter_for_gm(p_encounter_id);
  v_pos int;
  v_next uuid;
  v_round int := greatest(v_enc.round, 1);
  v_name text;
begin
  if v_enc.current_combatant_id is null then
    return public.begin_combat(p_encounter_id);
  end if;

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

create or replace function public.set_current_combatant(p_encounter_id uuid, p_combatant_id uuid)
returns public.encounters
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enc public.encounters := public.encounter_for_gm(p_encounter_id);
begin
  if not exists (select 1 from public.combatants where id = p_combatant_id and encounter_id = v_enc.id) then
    raise exception 'ricota:combatant_not_found' using errcode = 'P0002';
  end if;
  update public.combatants set is_delayed = false where id = p_combatant_id;
  update public.encounters
  set current_combatant_id = p_combatant_id, round = greatest(round, 1)
  where id = v_enc.id returning * into v_enc;
  return v_enc;
end;
$$;

create or replace function public.delay_combatant(p_combatant_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_c public.combatants;
  v_enc public.encounters;
  v_owner uuid;
begin
  select * into v_c from public.combatants where id = p_combatant_id;
  if not found then
    raise exception 'ricota:combatant_not_found' using errcode = 'P0002';
  end if;
  select owner_id into v_owner from public.characters where id = v_c.character_id;
  if not public.is_campaign_gm(v_c.campaign_id) and v_owner is distinct from auth.uid() then
    raise exception 'ricota:forbidden' using errcode = '42501';
  end if;

  select * into v_enc from public.encounters where id = v_c.encounter_id for update;
  if v_enc.current_combatant_id = v_c.id then
    perform public.end_turn_effects(v_c.id);
    update public.encounters
    set current_combatant_id = coalesce(
      public.next_combatant_after(v_enc.id, v_c.position),
      (select id from public.combatants
       where encounter_id = v_enc.id and not is_delayed and id <> v_c.id
       order by position limit 1))
    where id = v_enc.id;
  end if;

  update public.combatants set is_delayed = true where id = v_c.id;
  perform public.touch_encounter(v_enc.id);
  perform public.log_event(v_c.campaign_id, 'combatant_delayed',
    jsonb_build_object('name', v_c.name), v_c.character_id, v_c.id);
end;
$$;

-- Returning from Delay: slot in right after the creature currently acting.
create or replace function public.resume_combatant(p_combatant_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_c public.combatants;
  v_enc public.encounters;
  v_owner uuid;
  v_cur_pos int;
begin
  select * into v_c from public.combatants where id = p_combatant_id;
  if not found then
    raise exception 'ricota:combatant_not_found' using errcode = 'P0002';
  end if;
  select owner_id into v_owner from public.characters where id = v_c.character_id;
  if not public.is_campaign_gm(v_c.campaign_id) and v_owner is distinct from auth.uid() then
    raise exception 'ricota:forbidden' using errcode = '42501';
  end if;

  select * into v_enc from public.encounters where id = v_c.encounter_id for update;
  select position into v_cur_pos from public.combatants where id = v_enc.current_combatant_id;

  update public.combatants
  set is_delayed = false,
      position = coalesce(v_cur_pos + 5, position)
  where id = v_c.id;
  perform public.renumber_combatants(v_enc.id);

  if v_enc.current_combatant_id is null and v_enc.round > 0 then
    update public.encounters set current_combatant_id = v_c.id where id = v_enc.id;
  end if;

  perform public.touch_encounter(v_enc.id);
  perform public.log_event(v_c.campaign_id, 'combatant_resumed',
    jsonb_build_object('name', v_c.name), v_c.character_id, v_c.id);
end;
$$;

create or replace function public.remove_combatant(p_combatant_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_c public.combatants;
  v_enc public.encounters;
begin
  select * into v_c from public.combatants where id = p_combatant_id;
  if not found then
    raise exception 'ricota:combatant_not_found' using errcode = 'P0002';
  end if;
  v_enc := public.encounter_for_gm(v_c.encounter_id);

  if v_enc.current_combatant_id = v_c.id then
    update public.encounters
    set current_combatant_id = coalesce(
      public.next_combatant_after(v_enc.id, v_c.position),
      (select id from public.combatants
       where encounter_id = v_enc.id and not is_delayed and id <> v_c.id
       order by position limit 1))
    where id = v_enc.id;
  end if;

  delete from public.combatants where id = v_c.id;
  perform public.touch_encounter(v_enc.id);
  perform public.log_event(v_c.campaign_id, 'combatant_removed',
    jsonb_build_object('name', v_c.name), v_c.character_id, null);
end;
$$;

-- ---------------------------------------------------------------------------
-- NPC editing (GM only)
-- ---------------------------------------------------------------------------
create or replace function public.npc_for_gm(p_combatant_id uuid)
returns public.combatants
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_c public.combatants;
begin
  select * into v_c from public.combatants where id = p_combatant_id and kind = 'npc';
  if not found then
    raise exception 'ricota:combatant_not_found' using errcode = 'P0002';
  end if;
  if not public.is_campaign_gm(v_c.campaign_id) then
    raise exception 'ricota:not_gm' using errcode = '42501';
  end if;
  return v_c;
end;
$$;

revoke all on function public.npc_for_gm(uuid) from public, anon, authenticated;

create or replace function public.update_npc(
  p_combatant_id uuid,
  p_name text default null,
  p_hp_max int default null,
  p_ac int default null,
  p_notes text default null,
  p_visible boolean default null,
  p_show_status boolean default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_c public.combatants := public.npc_for_gm(p_combatant_id);
begin
  update public.combatants
  set name = coalesce(nullif(btrim(p_name), ''), name),
      is_visible = coalesce(p_visible, is_visible),
      show_status = coalesce(p_show_status, show_status)
  where id = v_c.id;

  update public.npc_secrets
  set hp_max = coalesce(p_hp_max, hp_max),
      hp_current = least(hp_current, coalesce(p_hp_max, hp_max)),
      ac = coalesce(p_ac, ac),
      notes = coalesce(left(p_notes, 4000), notes)
  where combatant_id = v_c.id;

  perform public.refresh_npc_status(v_c.id);
  perform public.touch_encounter(v_c.encounter_id);
exception when check_violation then
  raise exception 'ricota:invalid_combatant' using errcode = '22023';
end;
$$;

create or replace function public.adjust_npc_hp(p_combatant_id uuid, p_delta int)
returns public.npc_secrets
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_c public.combatants := public.npc_for_gm(p_combatant_id);
  v_s public.npc_secrets;
  v_before int;
begin
  if p_delta is null or abs(p_delta) > 99999 then
    raise exception 'ricota:invalid_amount' using errcode = '22023';
  end if;
  select hp_current into v_before from public.npc_secrets where combatant_id = v_c.id for update;
  update public.npc_secrets
  set hp_current = greatest(0, least(hp_max, hp_current + p_delta))
  where combatant_id = v_c.id
  returning * into v_s;
  perform public.log_event(v_c.campaign_id, 'npc_hp_changed',
    jsonb_build_object('name', v_c.name, 'from', v_before, 'to', v_s.hp_current), null, v_c.id);
  return v_s;
end;
$$;

create or replace function public.set_npc_hp(p_combatant_id uuid, p_current int)
returns public.npc_secrets
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_c public.combatants := public.npc_for_gm(p_combatant_id);
  v_s public.npc_secrets;
  v_before int;
begin
  if p_current is null or p_current < 0 then
    raise exception 'ricota:invalid_amount' using errcode = '22023';
  end if;
  select hp_current into v_before from public.npc_secrets where combatant_id = v_c.id for update;
  update public.npc_secrets set hp_current = least(hp_max, p_current)
  where combatant_id = v_c.id returning * into v_s;
  perform public.log_event(v_c.campaign_id, 'npc_hp_changed',
    jsonb_build_object('name', v_c.name, 'from', v_before, 'to', v_s.hp_current), null, v_c.id);
  return v_s;
end;
$$;

create or replace function public.set_npc_condition(
  p_combatant_id uuid,
  p_condition_id text,
  p_value int default null,
  p_duration int default null
)
returns public.npc_secrets
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_c public.combatants := public.npc_for_gm(p_combatant_id);
  v_s public.npc_secrets;
begin
  update public.npc_secrets
  set conditions = public.conditions_upsert(conditions, p_condition_id, p_value, p_duration)
  where combatant_id = v_c.id returning * into v_s;
  perform public.log_event(v_c.campaign_id, 'npc_conditions_changed',
    jsonb_build_object('name', v_c.name, 'set', p_condition_id, 'value', p_value), null, v_c.id);
  return v_s;
end;
$$;

create or replace function public.remove_npc_condition(p_combatant_id uuid, p_condition_id text)
returns public.npc_secrets
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_c public.combatants := public.npc_for_gm(p_combatant_id);
  v_s public.npc_secrets;
begin
  update public.npc_secrets
  set conditions = public.conditions_remove(conditions, p_condition_id)
  where combatant_id = v_c.id returning * into v_s;
  perform public.log_event(v_c.campaign_id, 'npc_conditions_changed',
    jsonb_build_object('name', v_c.name, 'removed', p_condition_id), null, v_c.id);
  return v_s;
end;
$$;

do $$
declare
  fn text;
begin
  foreach fn in array array[
    'public.start_encounter(uuid, text)',
    'public.end_encounter(uuid)',
    'public.add_pc_combatant(uuid, uuid, int)',
    'public.add_all_pcs(uuid)',
    'public.add_npc_combatant(uuid, text, int, int, int, text, boolean, boolean)',
    'public.set_initiative(uuid, int)',
    'public.reorder_combatants(uuid, uuid[])',
    'public.begin_combat(uuid)',
    'public.next_turn(uuid)',
    'public.set_current_combatant(uuid, uuid)',
    'public.delay_combatant(uuid)',
    'public.resume_combatant(uuid)',
    'public.remove_combatant(uuid)',
    'public.update_npc(uuid, text, int, int, text, boolean, boolean)',
    'public.adjust_npc_hp(uuid, int)',
    'public.set_npc_hp(uuid, int)',
    'public.set_npc_condition(uuid, text, int, int)',
    'public.remove_npc_condition(uuid, text)'
  ] loop
    execute format('revoke all on function %s from public, anon', fn);
    execute format('grant execute on function %s to authenticated', fn);
  end loop;
end;
$$;
