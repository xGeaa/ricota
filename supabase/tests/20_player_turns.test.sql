-- =============================================================================
-- Players ending their own turn (end_my_turn). Runs after 10_rls_and_rpcs,
-- when Bruno (Elandril) is still seated and Ana has no character at the table.
-- =============================================================================
\set ON_ERROR_STOP on
\set gm     '''00000000-0000-4000-a000-000000000001'''
\set ana    '''00000000-0000-4000-a000-000000000002'''
\set bruno  '''00000000-0000-4000-a000-000000000003'''
\set elan   '''00000000-0000-4000-b000-000000000002'''
\set camp   '''00000000-0000-4000-c000-000000000001'''

select tests.login(:gm);
create temp table t_enc2 as select (public.start_encounter(:camp, 'Revancha')).id as id;
grant select on t_enc2 to authenticated;
select public.add_all_pcs((select id from t_enc2));
create temp table t_ogre as select (public.add_npc_combatant((select id from t_enc2), 'Ogro', 50, 17, 30)).id as id;
grant select on t_ogre to authenticated;
select public.set_initiative((select id from public.combatants where character_id = :elan and encounter_id = (select id from t_enc2)), 10);
select tests.ok((select current_combatant_id from public.begin_combat((select id from t_enc2))) = (select id from t_ogre),
  'the ogre acts first');
select tests.logout();

select tests.login(:bruno);
select tests.throws($$select public.end_my_turn((select id from t_enc2))$$, 'ricota:not_your_turn',
  'a player cannot end someone else''s turn');
select tests.logout();

select tests.login(:gm);
select public.next_turn((select id from t_enc2));
select tests.logout();

select tests.login(:ana);
select tests.throws($$select public.end_my_turn((select id from t_enc2))$$, 'ricota:not_your_turn',
  'only the owner of the acting character can end the turn');
select tests.logout();

select tests.login(:bruno);
select tests.ok((select round from public.end_my_turn((select id from t_enc2))) = 2,
  'the acting player ends their turn and the round wraps');
select tests.ok((select current_combatant_id from public.encounters where id = (select id from t_enc2)) = (select id from t_ogre),
  'the next combatant is up');
select tests.throws($$select public.end_my_turn((select id from t_enc2))$$, 'ricota:not_your_turn',
  'and the player cannot skip the enemy''s turn');
select tests.logout();

select tests.login(:gm);
select public.end_encounter((select id from t_enc2));
select tests.throws($$select public.next_turn((select id from t_enc2))$$, 'ricota:encounter_ended',
  'ended encounters cannot advance');
select tests.logout();
