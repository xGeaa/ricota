-- =============================================================================
-- Ricota · 0003 · Event log, GM private notes, shared dice history
-- =============================================================================

-- ---------------------------------------------------------------------------
-- event_log: append-only, written exclusively by SECURITY DEFINER code.
-- ---------------------------------------------------------------------------
create table public.event_log (
  id bigint generated always as identity primary key,
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  character_id uuid references public.characters (id) on delete set null,
  combatant_id uuid,
  kind text not null check (kind in (
    'hp_changed', 'conditions_changed', 'resources_changed', 'level_changed',
    'member_joined', 'member_left', 'member_removed', 'character_assigned',
    'encounter_started', 'encounter_ended', 'combat_started', 'turn_started',
    'round_started', 'combatant_added', 'combatant_removed', 'combatant_delayed',
    'combatant_resumed', 'initiative_changed', 'npc_hp_changed', 'npc_conditions_changed'
  )),
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object'),
  created_at timestamptz not null default now()
);

create index event_log_campaign_created_idx on public.event_log (campaign_id, created_at desc);

create or replace function public.log_event(
  p_campaign_id uuid,
  p_kind text,
  p_payload jsonb default '{}'::jsonb,
  p_character_id uuid default null,
  p_combatant_id uuid default null
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.event_log (campaign_id, actor_id, character_id, combatant_id, kind, payload)
  values (p_campaign_id, auth.uid(), p_character_id, p_combatant_id, p_kind, coalesce(p_payload, '{}'::jsonb));
$$;

revoke all on function public.log_event(uuid, text, jsonb, uuid, uuid) from public, anon, authenticated;

revoke all on table public.event_log from anon, authenticated;
grant select on table public.event_log to authenticated;
alter table public.event_log enable row level security;

create policy event_log_select_gm on public.event_log
  for select to authenticated
  using (public.is_campaign_gm(campaign_id));

-- Character changes inside a campaign are logged by trigger, so every path
-- (owner RPC, GM RPC, turn automation) is covered exactly once.
create or replace function public.tg_log_character_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_campaign uuid := public.character_campaign_id(new.id);
  v_added jsonb;
  v_removed jsonb;
  v_changed jsonb;
begin
  if v_campaign is null then
    return new;
  end if;

  if (new.hp_current, new.hp_temp) is distinct from (old.hp_current, old.hp_temp) then
    perform public.log_event(v_campaign, 'hp_changed', jsonb_build_object(
      'name', new.name,
      'from', jsonb_build_object('current', old.hp_current, 'temp', old.hp_temp),
      'to', jsonb_build_object('current', new.hp_current, 'temp', new.hp_temp)
    ), new.id);
  end if;

  if new.conditions is distinct from old.conditions then
    select coalesce(jsonb_agg(n), '[]'::jsonb) into v_added
    from jsonb_array_elements(new.conditions) n
    where not exists (
      select 1 from jsonb_array_elements(old.conditions) o where o ->> 'id' = n ->> 'id'
    );
    select coalesce(jsonb_agg(o), '[]'::jsonb) into v_removed
    from jsonb_array_elements(old.conditions) o
    where not exists (
      select 1 from jsonb_array_elements(new.conditions) n where n ->> 'id' = o ->> 'id'
    );
    select coalesce(jsonb_agg(n), '[]'::jsonb) into v_changed
    from jsonb_array_elements(new.conditions) n
    join jsonb_array_elements(old.conditions) o on o ->> 'id' = n ->> 'id'
    where o is distinct from n;

    perform public.log_event(v_campaign, 'conditions_changed', jsonb_build_object(
      'name', new.name, 'added', v_added, 'removed', v_removed, 'changed', v_changed
    ), new.id);
  end if;

  if (new.dying, new.wounded, new.hero_points, new.focus_points)
     is distinct from (old.dying, old.wounded, old.hero_points, old.focus_points) then
    perform public.log_event(v_campaign, 'resources_changed', jsonb_build_object(
      'name', new.name,
      'from', jsonb_build_object('dying', old.dying, 'wounded', old.wounded,
                                 'hero_points', old.hero_points, 'focus_points', old.focus_points),
      'to', jsonb_build_object('dying', new.dying, 'wounded', new.wounded,
                               'hero_points', new.hero_points, 'focus_points', new.focus_points)
    ), new.id);
  end if;

  if new.level is distinct from old.level then
    perform public.log_event(v_campaign, 'level_changed', jsonb_build_object(
      'name', new.name, 'from', old.level, 'to', new.level
    ), new.id);
  end if;

  return new;
end;
$$;

revoke all on function public.tg_log_character_changes() from public, anon, authenticated;

create trigger characters_log_changes
  after update on public.characters
  for each row execute function public.tg_log_character_changes();

-- ---------------------------------------------------------------------------
-- gm_notes: one private notebook per campaign, only its GM can see it.
-- ---------------------------------------------------------------------------
create table public.gm_notes (
  campaign_id uuid primary key references public.campaigns (id) on delete cascade,
  body text not null default '' check (char_length(body) <= 50000),
  updated_at timestamptz not null default now()
);

create trigger gm_notes_updated_at
  before update on public.gm_notes
  for each row execute function public.tg_set_updated_at();

revoke all on table public.gm_notes from anon, authenticated;
grant select, insert (campaign_id, body), update (body) on table public.gm_notes to authenticated;
alter table public.gm_notes enable row level security;

create policy gm_notes_gm_select on public.gm_notes
  for select to authenticated using (public.is_campaign_gm(campaign_id));
create policy gm_notes_gm_insert on public.gm_notes
  for insert to authenticated with check (public.is_campaign_gm(campaign_id));
create policy gm_notes_gm_update on public.gm_notes
  for update to authenticated
  using (public.is_campaign_gm(campaign_id))
  with check (public.is_campaign_gm(campaign_id));

-- ---------------------------------------------------------------------------
-- dice_rolls: opt-in shared history. Secret rolls are visible to roller + GM.
-- ---------------------------------------------------------------------------
create table public.dice_rolls (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  character_id uuid references public.characters (id) on delete set null,
  label text not null default '' check (char_length(label) <= 80),
  expression text not null check (char_length(expression) between 1 and 80),
  results jsonb not null check (jsonb_typeof(results) = 'array' and pg_column_size(results) < 4096),
  total int not null check (total between -9999 and 99999),
  dc smallint check (dc between 0 and 99),
  degree text check (degree in ('critical_success', 'success', 'failure', 'critical_failure')),
  is_secret boolean not null default false,
  created_at timestamptz not null default now(),
  constraint degree_needs_dc check (degree is null or dc is not null)
);

create index dice_rolls_campaign_created_idx on public.dice_rolls (campaign_id, created_at desc);

revoke all on table public.dice_rolls from anon, authenticated;
grant select on table public.dice_rolls to authenticated;
grant insert (
  campaign_id, user_id, character_id, label, expression, results, total, dc, degree, is_secret
) on table public.dice_rolls to authenticated;
alter table public.dice_rolls enable row level security;

create policy dice_rolls_select on public.dice_rolls
  for select to authenticated
  using (
    public.is_campaign_member(campaign_id)
    and (not is_secret or user_id = auth.uid() or public.is_campaign_gm(campaign_id))
  );

create policy dice_rolls_insert on public.dice_rolls
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and public.is_campaign_member(campaign_id)
    and (character_id is null or exists (
      select 1 from public.characters ch
      where ch.id = character_id and ch.owner_id = auth.uid()
    ))
  );
