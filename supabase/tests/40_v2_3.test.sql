-- =============================================================================
-- 2.3: private notes, session diary, GM loot, keep-alive.
-- Runs after 30: Bruno (Elandril) is seated at the GM's table; Carla's Pip is
-- not seated anywhere.
-- =============================================================================
\set ON_ERROR_STOP on
\set gm     '''00000000-0000-4000-a000-000000000001'''
\set bruno  '''00000000-0000-4000-a000-000000000003'''
\set carla  '''00000000-0000-4000-a000-000000000004'''
\set elan   '''00000000-0000-4000-b000-000000000002'''
\set pip    '''00000000-0000-4000-b000-000000000003'''
\set camp   '''00000000-0000-4000-c000-000000000001'''

-- Private notes ---------------------------------------------------------------
select tests.login(:bruno);
insert into public.character_notes (character_id, body) values (:elan, 'Sospecho del alcalde');
select tests.ok((select body from public.character_notes where character_id = :elan) = 'Sospecho del alcalde',
  'the owner writes and reads their private notes');
select tests.ok(tests.rows($q$update public.character_notes set body = 'y del herrero' where character_id = '00000000-0000-4000-b000-000000000002'$q$) = 1,
  'and edits them');
select tests.throws($$insert into public.character_notes (character_id, body) values ('00000000-0000-4000-b000-000000000003', 'hack')$$,
  'row-level security', 'nobody writes notes on a character they do not own');
select tests.logout();

select tests.login(:gm);
select tests.ok((select body from public.character_notes where character_id = :elan) = 'y del herrero',
  'the GM of the table reads them');
select tests.ok(tests.rows($q$update public.character_notes set body = 'GM' where character_id = '00000000-0000-4000-b000-000000000002'$q$) = 0,
  'but cannot change them');
select tests.logout();

-- Session diary ---------------------------------------------------------------
select tests.login(:gm);
insert into public.session_logs (campaign_id, session_no, title, body)
values (:camp, 1, 'La cripta', 'Entramos en la cripta y huimos de los esqueletos.');
select tests.ok((select count(*) from public.session_logs) = 1, 'the GM writes the diary');
select tests.logout();

select tests.login(:bruno);
select tests.ok((select title from public.session_logs where session_no = 1) = 'La cripta', 'players at the table read it');
select tests.throws($$insert into public.session_logs (campaign_id, session_no) values ('00000000-0000-4000-c000-000000000001', 2)$$,
  'row-level security', 'players cannot write sessions');
select tests.ok(tests.rows($q$update public.session_logs set title = 'x'$q$) = 0, 'nor edit them');
select tests.logout();

select tests.login(:carla);
select tests.ok((select count(*) from public.session_logs) = 0, 'outsiders see no diary');
select tests.logout();

-- GM loot -----------------------------------------------------------------------
select tests.login(:bruno);
select tests.throws($$select public.give_loot('00000000-0000-4000-c000-000000000001', '00000000-0000-4000-b000-000000000002', '[]', '{"gp": 1000}')$$,
  'ricota:not_gm', 'players cannot give themselves loot');
select tests.logout();

select tests.login(:gm);
select public.give_loot(:camp, :elan,
  '[{"id":"item-loot1","name":"Longsword","quantity":1,"kind":"weapon"},{"id":"item-loot2","name":"Healing Potion (Minor)","quantity":3}]',
  '{"gp": 20, "sp": 5}');
select tests.ok((select inventory @> '[{"name":"Longsword"}]' from public.characters where id = :elan),
  'items land in the inventory');
select tests.ok((select (currency ->> 'gp')::int from public.characters where id = :elan) >= 20, 'coins are added');
select tests.ok((select count(*) from public.event_log where kind = 'loot_given') = 1, 'loot is logged');
select tests.throws($$select public.give_loot('00000000-0000-4000-c000-000000000001', '00000000-0000-4000-b000-000000000003', '[]', '{"gp": 1}')$$,
  'ricota:not_seated', 'only characters seated at the table');
select tests.throws($$select public.give_loot('00000000-0000-4000-c000-000000000001', '00000000-0000-4000-b000-000000000002', '[]', '{"gp": -5}')$$,
  'ricota:invalid_loot', 'negative coins are rejected');
select tests.throws($$select public.give_loot('00000000-0000-4000-c000-000000000001', '00000000-0000-4000-b000-000000000002', '[{"name":"x"}]', '{}')$$,
  'ricota:invalid_loot', 'malformed items are rejected');
select tests.throws($$select public.give_loot('00000000-0000-4000-c000-000000000001', '00000000-0000-4000-b000-000000000002', '[]', '{}')$$,
  'ricota:invalid_loot', 'empty loot is rejected');
select tests.logout();

-- Notes stay private even at the same table ------------------------------------
select invite_code as code from public.campaigns where id = :camp \gset
select tests.login(:carla);
select public.join_campaign(:'code', :pip);
select tests.ok((select count(*) from public.characters where id = :elan) = 1,
  'once seated, Carla sees Elandril''s sheet');
select tests.ok((select count(*) from public.character_notes where character_id = :elan) = 0,
  'but never his private notes');
select tests.logout();

-- Keep-alive ---------------------------------------------------------------------
set role anon;
select tests.ok(public.keep_alive(), 'the keep-alive ping works with the publishable key');
reset role;
