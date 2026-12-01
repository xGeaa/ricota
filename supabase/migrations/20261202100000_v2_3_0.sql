-- Ricota · 2.3.0
--   * Private character notes: only the owner writes them; the owner and the
--     GM of the character's table read them. Other players never see them.
--   * Session diary: the GM writes a recap per session, the table reads it.
--   * GM loot: give_loot() adds items and coins to a seated character.
--   * keep_alive(): a harmless call a scheduled job uses so the free project
--     never pauses for inactivity.

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.owns_character(p_character_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.characters c
    where c.id = p_character_id and c.owner_id = (select auth.uid())
  );
$$;

revoke all on function public.owns_character(uuid) from public, anon;
grant execute on function public.owns_character(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Private notes (moved out of characters, which the whole table can read)
-- ---------------------------------------------------------------------------
create table public.character_notes (
  character_id uuid primary key references public.characters (id) on delete cascade,
  body text not null default '' check (char_length(body) <= 20000),
  updated_at timestamptz not null default now()
);

create trigger character_notes_updated_at
  before update on public.character_notes
  for each row execute function public.tg_set_updated_at();

insert into public.character_notes (character_id, body)
select id, notes from public.characters where notes <> '';

alter table public.characters drop column notes;

revoke all on table public.character_notes from anon, authenticated;
grant select on table public.character_notes to authenticated;
grant insert (character_id, body) on table public.character_notes to authenticated;
-- character_id too: PostgREST upserts set every column they send.
grant update (character_id, body) on table public.character_notes to authenticated;
alter table public.character_notes enable row level security;

create policy character_notes_select on public.character_notes
  for select to authenticated
  using (
    public.owns_character(character_id)
    or public.is_campaign_gm(public.character_campaign_id(character_id))
  );
create policy character_notes_insert on public.character_notes
  for insert to authenticated with check (public.owns_character(character_id));
create policy character_notes_update on public.character_notes
  for update to authenticated
  using (public.owns_character(character_id))
  with check (public.owns_character(character_id));

-- ---------------------------------------------------------------------------
-- Session diary
-- ---------------------------------------------------------------------------
create table public.session_logs (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  session_no int not null check (session_no between 1 and 9999),
  played_on date not null default current_date,
  title text not null default '' check (char_length(title) <= 120),
  body text not null default '' check (char_length(body) <= 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index session_logs_campaign on public.session_logs (campaign_id, session_no desc);

create trigger session_logs_updated_at
  before update on public.session_logs
  for each row execute function public.tg_set_updated_at();

revoke all on table public.session_logs from anon, authenticated;
grant select, delete on table public.session_logs to authenticated;
grant insert (campaign_id, session_no, played_on, title, body) on table public.session_logs to authenticated;
grant update (session_no, played_on, title, body) on table public.session_logs to authenticated;
alter table public.session_logs enable row level security;

create policy session_logs_select on public.session_logs
  for select to authenticated using (public.is_campaign_member(campaign_id));
create policy session_logs_insert on public.session_logs
  for insert to authenticated with check (public.is_campaign_gm(campaign_id));
create policy session_logs_update on public.session_logs
  for update to authenticated
  using (public.is_campaign_gm(campaign_id))
  with check (public.is_campaign_gm(campaign_id));
create policy session_logs_delete on public.session_logs
  for delete to authenticated using (public.is_campaign_gm(campaign_id));

alter table public.session_logs replica identity full;
alter publication supabase_realtime add table public.session_logs;

-- ---------------------------------------------------------------------------
-- GM loot
-- ---------------------------------------------------------------------------
alter table public.event_log drop constraint if exists event_log_kind_check;
alter table public.event_log add constraint event_log_kind_check check (kind in (
  'hp_changed', 'conditions_changed', 'resources_changed', 'level_changed',
  'member_joined', 'member_left', 'member_removed', 'character_assigned',
  'encounter_started', 'encounter_ended', 'combat_started', 'turn_started',
  'round_started', 'combatant_added', 'combatant_removed', 'combatant_delayed',
  'combatant_resumed', 'initiative_changed', 'npc_hp_changed', 'npc_conditions_changed',
  'xp_awarded', 'loot_given'
));

-- p_items: inventory entries built by the app (same shape as the sheet).
-- p_currency: coins to add, e.g. {"gp": 20, "sp": 5}.
create or replace function public.give_loot(
  p_campaign_id uuid,
  p_character_id uuid,
  p_items jsonb default '[]'::jsonb,
  p_currency jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_char record;
  v_item jsonb;
  v_coin text;
  v_amount int;
  v_currency jsonb;
  v_names jsonb := '[]'::jsonb;
  v_coins jsonb := '{}'::jsonb;
begin
  if not public.is_campaign_gm(p_campaign_id) then
    raise exception 'ricota:not_gm' using errcode = '42501';
  end if;
  if public.character_campaign_id(p_character_id) is distinct from p_campaign_id then
    raise exception 'ricota:not_seated';
  end if;

  p_items := coalesce(p_items, '[]'::jsonb);
  p_currency := coalesce(p_currency, '{}'::jsonb);
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 20
     or jsonb_typeof(p_currency) <> 'object' then
    raise exception 'ricota:invalid_loot';
  end if;

  for v_item in select value from jsonb_array_elements(p_items) loop
    if jsonb_typeof(v_item) <> 'object'
       or char_length(coalesce(v_item ->> 'id', '')) not between 1 and 80
       or char_length(coalesce(v_item ->> 'name', '')) not between 1 and 80
       or jsonb_typeof(v_item -> 'quantity') <> 'number'
       or (v_item ->> 'quantity')::numeric not between 1 and 9999
       or pg_column_size(v_item) > 4096 then
      raise exception 'ricota:invalid_loot';
    end if;
    v_names := v_names || jsonb_build_array(jsonb_build_object(
      'name', v_item ->> 'name', 'quantity', (v_item ->> 'quantity')::int
    ));
  end loop;

  for v_coin in select key from jsonb_each(p_currency) loop
    if v_coin not in ('cp', 'sp', 'gp', 'pp') or jsonb_typeof(p_currency -> v_coin) <> 'number' then
      raise exception 'ricota:invalid_loot';
    end if;
    v_amount := (p_currency ->> v_coin)::int;
    if v_amount < 0 or v_amount > 100000 then
      raise exception 'ricota:invalid_loot';
    end if;
    if v_amount > 0 then
      v_coins := v_coins || jsonb_build_object(v_coin, v_amount);
    end if;
  end loop;

  if jsonb_array_length(v_names) = 0 and v_coins = '{}'::jsonb then
    raise exception 'ricota:invalid_loot';
  end if;

  select c.id, c.name, c.inventory, c.currency into v_char
  from public.characters c where c.id = p_character_id
  for update;

  if jsonb_array_length(v_char.inventory) + jsonb_array_length(p_items) > 300 then
    raise exception 'ricota:inventory_full';
  end if;

  v_currency := v_char.currency;
  for v_coin in select key from jsonb_each(v_coins) loop
    v_currency := jsonb_set(
      v_currency, array[v_coin],
      to_jsonb(coalesce((v_currency ->> v_coin)::int, 0) + (v_coins ->> v_coin)::int)
    );
  end loop;

  update public.characters
  set inventory = v_char.inventory || p_items,
      currency = v_currency
  where id = p_character_id;

  perform public.log_event(p_campaign_id, 'loot_given', jsonb_build_object(
    'name', v_char.name, 'items', v_names, 'currency', v_coins
  ), p_character_id);
end;
$$;

revoke all on function public.give_loot(uuid, uuid, jsonb, jsonb) from public, anon;
grant execute on function public.give_loot(uuid, uuid, jsonb, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- Keep-alive: reads one row so the project counts as active. Returns nothing
-- about the data.
-- ---------------------------------------------------------------------------
create or replace function public.keep_alive()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select true from (select 1 from public.profiles limit 1) as touch
  union all select true
  limit 1;
$$;

revoke all on function public.keep_alive() from public;
grant execute on function public.keep_alive() to anon, authenticated;
