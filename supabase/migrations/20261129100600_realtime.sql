-- =============================================================================
-- Ricota · 0007 · Realtime publication
-- =============================================================================
-- Supabase Realtime (postgres_changes) evaluates RLS per subscriber, so these
-- tables only broadcast rows a user is allowed to SELECT.
-- REPLICA IDENTITY FULL lets DELETE events carry the filter columns.
-- =============================================================================

do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
end;
$$;

alter table public.characters replica identity full;
alter table public.campaign_members replica identity full;
alter table public.encounters replica identity full;
alter table public.combatants replica identity full;
alter table public.npc_secrets replica identity full;
alter table public.dice_rolls replica identity full;

alter publication supabase_realtime add table
  public.characters,
  public.campaigns,
  public.campaign_members,
  public.encounters,
  public.combatants,
  public.npc_secrets,
  public.dice_rolls,
  public.event_log;
