-- =============================================================================
-- Integration tests: RLS + RPCs against the seed data.
-- Run with: pnpm test:db   (see scripts/test-db.sh)
-- =============================================================================
\set ON_ERROR_STOP on
\set gm     '''00000000-0000-4000-a000-000000000001'''
\set ana    '''00000000-0000-4000-a000-000000000002'''
\set bruno  '''00000000-0000-4000-a000-000000000003'''
\set carla  '''00000000-0000-4000-a000-000000000004'''
\set brun   '''00000000-0000-4000-b000-000000000001'''
\set elan   '''00000000-0000-4000-b000-000000000002'''
\set pip    '''00000000-0000-4000-b000-000000000003'''
\set camp   '''00000000-0000-4000-c000-000000000001'''

-- ---------------------------------------------------------------- anon ----
set role anon;
select tests.throws('select count(*) from public.characters', 'permission denied', 'anon cannot read characters');
select tests.throws('select public.create_campaign(''x'')', 'permission denied', 'anon cannot call RPCs');
reset role;

-- ---------------------------------------------------------- profiles ------
select tests.ok((select count(*) from public.profiles) = 4, 'signup trigger created a profile per user');

-- ------------------------------------------------------- reading scope ----
select tests.login(:ana);
select tests.ok((select count(*) from public.characters where id = :brun) = 1, 'ana reads her own character');
select tests.ok((select count(*) from public.characters where id = :elan) = 1, 'ana reads a party member at her table');
select tests.ok((select count(*) from public.characters where id = :pip) = 0, 'ana cannot read a character outside her tables');
select tests.ok((select count(*) from public.campaigns) = 1, 'ana sees only her campaign');
select tests.ok((select count(*) from public.gm_notes) = 0, 'players cannot read GM notes');
select tests.ok((select count(*) from public.event_log) = 0, 'players cannot read the event log');
select tests.ok((select count(*) from public.profiles) = 3, 'ana sees profiles of people sharing a table (gm, bruno, herself)');
select tests.logout();

select tests.login(:carla);
select tests.ok((select count(*) from public.campaigns) = 0, 'outsider sees no campaigns');
select tests.ok((select count(*) from public.campaign_members) = 0, 'outsider sees no memberships');
select tests.ok((select count(*) from public.characters) = 1, 'outsider sees only her own character');
select tests.logout();

-- ----------------------------------------------------- write protection ---
select tests.login(:ana);
select tests.ok(tests.rows($q$update public.characters set name = 'Hacked' where id = '00000000-0000-4000-b000-000000000002'$q$) = 0,
  'ana cannot edit another player''s sheet');
select tests.throws($$update public.characters set owner_id = '00000000-0000-4000-a000-000000000003' where id = '00000000-0000-4000-b000-000000000001'$$,
  'permission denied', 'owner_id is not client-writable (mass assignment guard)');
select tests.throws($$update public.characters set hp_current = 999 where id = '00000000-0000-4000-b000-000000000001'$$,
  'permission denied', 'live HP cannot be written directly, only via RPC');
select tests.throws($$insert into public.characters (owner_id, name, ancestry_id, background_id, class_id, key_ability)
  values ('00000000-0000-4000-a000-000000000003', 'Impostor', 'human', 'warrior', 'fighter', 'str')$$,
  'row-level security', 'cannot create characters on behalf of someone else');
select tests.throws($$insert into public.characters (owner_id, name, level, ancestry_id, background_id, class_id, key_ability)
  values ('00000000-0000-4000-a000-000000000002', 'Too high', 25, 'human', 'warrior', 'fighter', 'str')$$,
  'check constraint', 'CHECK constraints reject out-of-range levels');
select tests.ok(tests.rows($q$update public.characters set name = 'Brunhilda la Roca' where id = '00000000-0000-4000-b000-000000000001'$q$) = 1,
  'ana edits her own sheet');
select tests.throws($$update public.campaigns set gm_id = '00000000-0000-4000-a000-000000000002'$$,
  'permission denied', 'gm_id is not client-writable');
select tests.ok(tests.rows($q$update public.campaigns set name = 'Mine now'$q$) = 0,
  'players cannot rename the campaign');
select tests.logout();

-- ------------------------------------------------------- HP & conditions --
select tests.login(:ana);
select tests.ok((select (public.adjust_hp(:brun, -10)).hp_current) = 35, 'owner deals damage to herself via RPC');
select tests.throws($$select public.adjust_hp('00000000-0000-4000-b000-000000000002', -5)$$,
  'ricota:forbidden', 'a player cannot change someone else''s HP');
select tests.throws($$select public.set_condition('00000000-0000-4000-b000-000000000002', 'frightened', 2)$$,
  'ricota:forbidden', 'a player cannot change someone else''s conditions');
select tests.logout();

select tests.login(:gm);
select tests.ok((select (public.set_hp(:elan, 24, 5)).hp_temp) = 5, 'GM grants temporary HP');
select tests.ok((select (public.adjust_hp(:elan, -8)).hp_current) = 21, 'damage consumes temp HP first');
select tests.ok((select (public.adjust_hp(:elan, 50, 24)).hp_current) = 24, 'healing is clamped to max HP');
select tests.ok((select jsonb_array_length((public.set_condition(:elan, 'frightened', 2)).conditions)) = 1, 'GM applies frightened 2');
select tests.ok((select (public.set_condition(:elan, 'frightened', 3)).conditions -> 0 ->> 'value') = '3', 'set_condition replaces the value');
select tests.ok((select jsonb_array_length((public.set_condition(:elan, 'clumsy', 1, 2)).conditions)) = 2, 'GM applies clumsy 1 for 2 rounds');
select tests.ok((select (public.adjust_hp(:elan, -100)).dying) = 1, 'dropping to 0 HP sets dying 1 (+wounded 0)');
select tests.ok((select (public.adjust_hp(:elan, 5, 24)).wounded) = 1, 'healing from 0 clears dying and adds wounded');
select tests.ok((select (public.set_resources(:elan, null, null, 3, null)).hero_points) = 3, 'GM sets hero points');
select tests.throws($$select public.set_resources('00000000-0000-4000-b000-000000000002', null, null, 5, null)$$,
  'ricota:invalid_amount', 'hero points are capped at 3');
select tests.ok(tests.rows($q$update public.characters set name = 'GM was here' where id = '00000000-0000-4000-b000-000000000002'$q$) = 0,
  'the GM cannot rewrite a player''s sheet outside the RPCs');
select tests.ok((select count(*) from public.event_log where kind = 'hp_changed') >= 4, 'HP changes are logged for the GM');
select tests.ok((select count(*) from public.event_log where kind = 'conditions_changed') >= 3, 'condition changes are logged');
select tests.ok((select count(*) from public.gm_notes) = 1, 'GM reads private notes');
select tests.logout();

-- ---------------------------------------------------------------- joining --
select tests.login(:carla);
select tests.ok((select name from public.preview_campaign('ambr42')) = 'La Cripta de Ámbar', 'preview works with a case-insensitive code');
select tests.throws($$select public.join_campaign('AMBR42', '00000000-0000-4000-b000-000000000001')$$,
  'ricota:character_not_owned', 'cannot join with someone else''s character');
select tests.throws($$select public.join_campaign('ZZZZZZ', '00000000-0000-4000-b000-000000000003')$$,
  'ricota:campaign_not_found', 'unknown codes are rejected');
select tests.ok((select public.join_campaign('AMBR42', :pip)) = :camp::uuid, 'carla joins choosing her character');
select tests.ok((select count(*) from public.characters) = 3, 'after joining, carla sees the whole party');
select tests.logout();

select tests.login(:gm);
select tests.throws($$select public.join_campaign('AMBR42', '00000000-0000-4000-b000-000000000003')$$,
  'ricota:gm_cannot_join_as_player', 'the GM cannot join their own table as a player');
select tests.throws($$select public.leave_campaign('00000000-0000-4000-c000-000000000001')$$,
  'ricota:gm_cannot_leave', 'the GM cannot leave (must delete the campaign)');
select tests.logout();

-- ---------------------------------------------------------------- combat ---
select tests.login(:ana);
select tests.throws($$select public.start_encounter('00000000-0000-4000-c000-000000000001', 'Nope')$$,
  'ricota:not_gm', 'players cannot start encounters');
select tests.logout();

select tests.login(:gm);
create temp table t_enc as select (public.start_encounter(:camp, 'Emboscada')).id as id;
grant select on t_enc to authenticated;
select tests.throws($$select public.start_encounter('00000000-0000-4000-c000-000000000001', 'Twice')$$,
  'ricota:encounter_already_active', 'only one active encounter per campaign');
select tests.ok((select public.add_all_pcs((select id from t_enc))) = 3, 'all seated PCs join the fight');
create temp table t_npc as select (public.add_npc_combatant((select id from t_enc), 'Goblin', 15, 16, 25)).id as id;
create temp table t_hidden as select (public.add_npc_combatant((select id from t_enc), 'Asesino oculto', 30, 19, 18, 'Spoiler', false)).id as id;
grant select on t_npc, t_hidden to authenticated;
select public.set_initiative(c.id, v.init)
from public.combatants c
join (values ('00000000-0000-4000-b000-000000000001'::uuid, 20),
             ('00000000-0000-4000-b000-000000000002'::uuid, 12),
             ('00000000-0000-4000-b000-000000000003'::uuid, 25)) as v(cid, init)
  on v.cid = c.character_id;
select tests.ok(
  (select array_agg(name order by position) from public.combatants where encounter_id = (select id from t_enc))
  = array['Goblin', 'Pip Ligero', 'Brunhilda la Roca', 'Asesino oculto', 'Elandril Hojaluna'],
  'order: initiative desc, enemies win ties');
select tests.ok((select (public.adjust_npc_hp((select id from t_npc), -9)).hp_current) = 6, 'GM damages an NPC');
select tests.ok((select health_status from public.combatants where id = (select id from t_npc)) = 'bloodied',
  'public NPC status is derived from secret HP');
select public.set_npc_condition((select id from t_npc), 'frightened', 2);
select tests.ok((select current_combatant_id from public.begin_combat((select id from t_enc))) = (select id from t_npc),
  'combat starts with the highest initiative');
select public.next_turn((select id from t_enc));
select tests.ok((select conditions -> 0 ->> 'value' from public.npc_secrets where combatant_id = (select id from t_npc)) = '1',
  'frightened drops by 1 at the end of the creature''s turn');
select tests.logout();

select tests.login(:ana);
select tests.ok((select count(*) from public.combatants) = 4, 'players do not see hidden NPCs');
select tests.ok((select count(*) from public.npc_secrets) = 0, 'players never see NPC secrets');
select tests.ok((select health_status from public.combatants where name = 'Goblin') = 'bloodied', 'players see the general state of enemies');
select tests.ok((select round from public.encounters) = 1, 'players see the round');
select tests.throws($$select public.next_turn((select id from t_enc))$$, 'ricota:not_gm', 'players cannot advance turns');
select public.set_initiative((select id from public.combatants where character_id = '00000000-0000-4000-b000-000000000001'), 21);
select tests.ok((select initiative from public.combatants where character_id = :brun) = 21, 'players may set their own initiative');
select tests.logout();

select tests.login(:gm);
select public.next_turn((select id from t_enc)) from generate_series(1, 4);
select tests.ok((select round from public.encounters where id = (select id from t_enc)) = 2, 'wrapping the order starts round 2');
select tests.ok((select conditions from public.characters where id = :elan) @> '[{"id":"clumsy","duration":1}]',
  'condition durations tick down each round');
select public.delay_combatant((select current_combatant_id from public.encounters where id = (select id from t_enc)));
select tests.ok((select count(*) from public.combatants where is_delayed) = 1, 'a combatant can delay');
select public.remove_combatant((select id from t_hidden));
select tests.ok((select count(*) from public.combatants where encounter_id = (select id from t_enc)) = 4, 'combatants can be removed');
select public.end_encounter((select id from t_enc));
select tests.ok((select status from public.encounters where id = (select id from t_enc)) = 'ended', 'encounters can be ended');
select tests.ok((select count(*) from public.event_log where kind = 'turn_started') >= 5, 'turns are logged');
select tests.logout();

-- ------------------------------------------------------------------ dice ---
select tests.login(:ana);
insert into public.dice_rolls (campaign_id, user_id, character_id, label, expression, results, total, dc, degree)
values (:camp, :ana, :brun, 'Atletismo', '1d20+9', '[{"sides":20,"value":14}]', 23, 20, 'success');
select tests.throws($$insert into public.dice_rolls (campaign_id, user_id, expression, results, total)
  values ('00000000-0000-4000-c000-000000000001', '00000000-0000-4000-a000-000000000003', '1d20', '[]', 1)$$,
  'row-level security', 'cannot post rolls as someone else');
insert into public.dice_rolls (campaign_id, user_id, expression, results, total, is_secret)
values (:camp, :ana, '1d20', '[{"sides":20,"value":3}]', 3, true);
select tests.logout();

select tests.login(:bruno);
select tests.ok((select count(*) from public.dice_rolls) = 1, 'secret rolls are hidden from other players');
select tests.logout();
select tests.login(:gm);
select tests.ok((select count(*) from public.dice_rolls) = 2, 'the GM sees secret rolls');
select tests.logout();

-- ---------------------------------------------------------------- leaving --
select tests.login(:carla);
select public.leave_campaign(:camp);
select tests.ok((select count(*) from public.campaigns) = 0, 'after leaving, the campaign disappears for the player');
select tests.ok((select count(*) from public.characters) = 1, 'and so do other players'' sheets');
select tests.logout();

select tests.login(:ana);
delete from public.characters where id = :brun;
select tests.ok((select character_id from public.campaign_members where user_id = :ana) is null,
  'deleting a character frees the seat without leaving the table');
select tests.logout();
