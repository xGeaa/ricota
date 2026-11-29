-- =============================================================================
-- Ricota · seed data for local development (supabase db reset) and tests.
-- Users (password for all: ricota-dev-123):
--   gm@ricota.test     -> Game Master of "La Cripta de Ámbar" (code AMBR42)
--   ana@ricota.test    -> Player, Brunhilda (dwarf fighter 3), seated
--   bruno@ricota.test  -> Player, Elandril (elf wizard 3), seated
--   carla@ricota.test  -> Player with Pip (halfling rogue 1), NOT seated yet
-- =============================================================================

do $$
declare
  v_gm uuid := '00000000-0000-4000-a000-000000000001';
  v_ana uuid := '00000000-0000-4000-a000-000000000002';
  v_bruno uuid := '00000000-0000-4000-a000-000000000003';
  v_carla uuid := '00000000-0000-4000-a000-000000000004';
  v_pw text := extensions.crypt('ricota-dev-123', extensions.gen_salt('bf'));
  r record;
begin
  for r in
    select * from (values
      (v_gm, 'gm@ricota.test', 'Mara (GM)'),
      (v_ana, 'ana@ricota.test', 'Ana'),
      (v_bruno, 'bruno@ricota.test', 'Bruno'),
      (v_carla, 'carla@ricota.test', 'Carla')
    ) as t(id, email, display_name)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', r.id, 'authenticated', 'authenticated',
      r.email, v_pw, now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('display_name', r.display_name, 'locale', 'es'),
      now(), now(), '', '', '', ''
    ) on conflict (id) do nothing;

    insert into auth.identities (
      id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(), r.id, r.id::text, 'email',
      jsonb_build_object('sub', r.id::text, 'email', r.email, 'email_verified', true),
      now(), now(), now()
    ) on conflict do nothing;
  end loop;
end;
$$;

insert into public.characters (
  id, owner_id, name, level, ancestry_id, heritage_id, background_id, class_id, key_ability,
  ability_boosts, skill_ranks, hp_current, hero_points, currency, inventory, feats, details
) values
(
  '00000000-0000-4000-b000-000000000001', '00000000-0000-4000-a000-000000000002',
  'Brunhilda Rompeyunques', 3, 'dwarf', 'rock-dwarf', 'warrior', 'fighter', 'str',
  '{"ancestryFree":["str"],"backgroundChoice":"str","backgroundFree":"con","free":["str","dex","con","wis"],"levels":{}}',
  '{"athletics":1,"intimidation":1,"survival":1,"medicine":1,"religion":1}',
  45, 1,
  '{"cp":4,"sp":7,"gp":12,"pp":0}',
  '[{"id":"i-axe","name":"Hacha de batalla","quantity":1,"bulk":1,"worn":false,"invested":false,"kind":"weapon","weapon":{"category":"martial","group":"axe","damageDie":8,"damageType":"S","traits":["sweep"],"range":null,"potency":0,"striking":0,"damageBonus":0}},
    {"id":"i-mail","name":"Cota de malla","quantity":1,"bulk":2,"worn":true,"invested":false,"kind":"armor","armor":{"category":"medium","acBonus":4,"dexCap":1,"checkPenalty":-2,"speedPenalty":-5,"strength":16,"potency":0}},
    {"id":"i-shield","name":"Escudo de acero","quantity":1,"bulk":1,"worn":true,"invested":false,"kind":"shield","shield":{"acBonus":2,"hardness":5,"hpMax":20,"hp":20}},
    {"id":"i-pack","name":"Kit de aventurero","quantity":1,"bulk":1,"worn":false,"invested":false,"kind":"gear"}]',
  '[{"id":"f-1","name":"Escudo reactivo","type":"class","level":1,"notes":""},{"id":"f-2","name":"Dureza enana","type":"ancestry","level":1,"notes":""}]',
  '{"deity":"Torag","pronouns":"ella","languages":["Común","Enano"]}'
),
(
  '00000000-0000-4000-b000-000000000002', '00000000-0000-4000-a000-000000000003',
  'Elandril Hojaluna', 3, 'elf', 'woodland-elf', 'scholar', 'wizard', 'int',
  '{"ancestryFree":["wis"],"backgroundChoice":"int","backgroundFree":"dex","free":["int","dex","con","wis"],"levels":{}}',
  '{"arcana":1,"occultism":1,"society":1,"nature":1,"crafting":1,"diplomacy":1,"medicine":1}',
  24, 1,
  '{"cp":0,"sp":3,"gp":9,"pp":0}',
  '[{"id":"i-staff","name":"Bastón","quantity":1,"bulk":1,"worn":false,"invested":false,"kind":"weapon","weapon":{"category":"simple","group":"club","damageDie":4,"damageType":"B","traits":["two-hand-d8"],"range":null,"potency":0,"striking":0,"damageBonus":0}},
    {"id":"i-book","name":"Libro de conjuros","quantity":1,"bulk":0.1,"worn":false,"invested":false,"kind":"gear"}]',
  '[{"id":"f-3","name":"Sustituto de conjuro","type":"class","level":2,"notes":""}]',
  '{"deity":"Nethys","pronouns":"él","languages":["Común","Élfico","Dracónico","Silvano"]}'
),
(
  '00000000-0000-4000-b000-000000000003', '00000000-0000-4000-a000-000000000004',
  'Pip Ligero', 1, 'halfling', 'gutsy-halfling', 'criminal', 'rogue', 'dex',
  '{"ancestryFree":["cha"],"backgroundChoice":"dex","backgroundFree":"int","free":["dex","con","int","cha"],"levels":{}}',
  '{"stealth":1,"thievery":1,"acrobatics":1,"deception":1,"society":1,"diplomacy":1,"athletics":1,"crafting":1}',
  15, 1, '{"cp":0,"sp":5,"gp":2,"pp":0}', '[]', '[]', '{}'
)
on conflict (id) do nothing;

insert into public.campaigns (id, name, description, gm_id, invite_code)
values (
  '00000000-0000-4000-c000-000000000001', 'La Cripta de Ámbar',
  'Una mini-campaña de prueba para Ricota.', '00000000-0000-4000-a000-000000000001', 'AMBR42'
) on conflict (id) do nothing;

insert into public.campaign_members (campaign_id, user_id, role, character_id) values
  ('00000000-0000-4000-c000-000000000001', '00000000-0000-4000-a000-000000000001', 'gm', null),
  ('00000000-0000-4000-c000-000000000001', '00000000-0000-4000-a000-000000000002', 'player', '00000000-0000-4000-b000-000000000001'),
  ('00000000-0000-4000-c000-000000000001', '00000000-0000-4000-a000-000000000003', 'player', '00000000-0000-4000-b000-000000000002')
on conflict do nothing;

insert into public.gm_notes (campaign_id, body)
values ('00000000-0000-4000-c000-000000000001', 'El sacerdote del templo esconde la llave bajo el altar.')
on conflict (campaign_id) do nothing;
