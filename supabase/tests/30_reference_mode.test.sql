-- =============================================================================
-- Reference mode: GM edits sheets, GM-only progress, XP awards, notebook.
-- Runs after 10: Bruno (Elandril) is seated; Ana's Brunhilda was deleted.
-- =============================================================================
\set ON_ERROR_STOP on
\set gm     '''00000000-0000-4000-a000-000000000001'''
\set ana    '''00000000-0000-4000-a000-000000000002'''
\set bruno  '''00000000-0000-4000-a000-000000000003'''
\set carla  '''00000000-0000-4000-a000-000000000004'''
\set elan   '''00000000-0000-4000-b000-000000000002'''
\set pip    '''00000000-0000-4000-b000-000000000003'''
\set camp   '''00000000-0000-4000-c000-000000000001'''

-- Progress is the GM's call once seated ------------------------------------
select tests.login(:bruno);
select tests.throws($$update public.characters set level = 5 where id = '00000000-0000-4000-b000-000000000002'$$,
  'ricota:gm_only_progress', 'a seated player cannot change their own level');
select tests.throws($$update public.characters set experience = 500 where id = '00000000-0000-4000-b000-000000000002'$$,
  'ricota:gm_only_progress', 'nor their experience');
select tests.ok(tests.rows($q$update public.characters set notes = 'mis notas' where id = '00000000-0000-4000-b000-000000000002'$q$) = 1,
  'but can still edit the rest of the sheet');
select tests.throws($$select * from public.award_xp('00000000-0000-4000-c000-000000000001', 100)$$,
  'ricota:not_gm', 'players cannot award XP');
select tests.logout();

select tests.login(:carla);
select tests.throws($$update public.characters set level = 2 where id = '00000000-0000-4000-b000-000000000003'$$,
  'ricota:gm_only_progress', 'players never level themselves up, not even outside a table');
select tests.ok(tests.rows($q$update public.characters set notes = 'solo' where id = '00000000-0000-4000-b000-000000000003'$q$) = 1,
  'but they still edit the rest of an unseated sheet');
select tests.ok((select count(*) from public.compendium_translations) = 0, 'everyone can read the translation cache');
select tests.throws($$insert into public.compendium_translations (kind, entry_id, lang, data) values ('spells', 'fireball', 'es', '{}')$$,
  'permission denied', 'only the translate function writes translations');
select tests.logout();

select tests.login(:gm);
select tests.ok(tests.rows($q$update public.characters set level = 3, experience = 900 where id = '00000000-0000-4000-b000-000000000002'$q$) = 1,
  'the GM sets level and XP directly');
select tests.ok((select level from public.award_xp(:camp, 250)) = 4, 'crossing 1000 XP levels up');
select tests.ok((select experience from public.characters where id = :elan) = 150, 'the rest carries over');
select tests.ok((select count(*) from public.event_log where kind = 'xp_awarded') = 1, 'awards are logged');
select tests.throws($$select * from public.award_xp('00000000-0000-4000-c000-000000000001', 0)$$,
  'ricota:invalid_amount', 'zero XP is rejected');
select tests.ok((select experience from public.award_xp(:camp, -500)) = 0, 'removing XP never goes below 0 nor de-levels');
select tests.ok((select level from public.characters where id = :elan) = 4, 'level kept');
select tests.ok(tests.rows($q$update public.characters set notes = 'x' where id = '00000000-0000-4000-b000-000000000003'$q$) = 0,
  'the GM cannot touch characters outside their table');

-- Notebook -------------------------------------------------------------------
insert into public.gm_entries (campaign_id, tab, title, body)
values (:camp, 'Tramas', 'El traidor', 'El alcalde trabaja para el culto.');
insert into public.gm_entries (campaign_id, tab, title, ref, shared)
values (:camp, 'Misiones', 'Limpiar la cripta', '{"kind":"creatures","id":"skeleton-guard"}', true);
select tests.ok(tests.rows($q$update public.gm_notes set tabs = '{"PNJ","Facciones"}' where campaign_id = '00000000-0000-4000-c000-000000000001'$q$) = 1,
  'the GM saves custom tabs');
select tests.throws($$insert into public.gm_entries (campaign_id, tab, title, ref) values ('00000000-0000-4000-c000-000000000001', 'X', 'Y', '{"kind":""}')$$,
  'check constraint', 'malformed compendium links are rejected');
select tests.logout();

select tests.login(:bruno);
select tests.ok((select count(*) from public.gm_entries) = 1, 'players only see shared entries');
select tests.ok((select title from public.gm_entries) = 'Limpiar la cripta', 'the shared quest is visible');
select tests.ok(tests.rows($q$update public.gm_entries set title = 'X'$q$) = 0, 'players cannot edit entries');
select tests.throws($$insert into public.gm_entries (campaign_id, tab, title) values ('00000000-0000-4000-c000-000000000001', 'Tramas', 'Yo')$$,
  'row-level security', 'players cannot add entries');
select tests.logout();

select tests.login(:carla);
select tests.ok((select count(*) from public.gm_entries) = 0, 'outsiders see nothing');
select tests.logout();
