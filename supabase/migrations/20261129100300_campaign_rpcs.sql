-- =============================================================================
-- Ricota · 0004 · Campaign lifecycle RPCs
-- =============================================================================
-- Errors are raised as stable machine codes ("ricota:<code>") that the client
-- maps to translated messages (src/lib/errors.ts).
-- =============================================================================

create or replace function public.create_campaign(p_name text, p_description text default '')
returns public.campaigns
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.campaigns;
  v_try int := 0;
begin
  if v_uid is null then
    raise exception 'ricota:not_authenticated' using errcode = '28000';
  end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 1 and 60 then
    raise exception 'ricota:invalid_name' using errcode = '22023';
  end if;

  loop
    begin
      insert into public.campaigns (name, description, gm_id, invite_code)
      values (btrim(p_name), left(coalesce(p_description, ''), 500), v_uid, public.generate_invite_code())
      returning * into v_row;
      exit;
    exception when unique_violation then
      v_try := v_try + 1;
      if v_try > 8 then
        raise exception 'ricota:invite_code_exhausted';
      end if;
    end;
  end loop;

  insert into public.campaign_members (campaign_id, user_id, role)
  values (v_row.id, v_uid, 'gm');

  insert into public.gm_notes (campaign_id) values (v_row.id);

  return v_row;
end;
$$;

-- What you are about to join, before choosing a character.
create or replace function public.preview_campaign(p_code text)
returns table (id uuid, name text, gm_name text, player_count int, is_member boolean, is_gm boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.name, p.display_name,
         (select count(*)::int from public.campaign_members m
          where m.campaign_id = c.id and m.role = 'player'),
         exists (select 1 from public.campaign_members m
                 where m.campaign_id = c.id and m.user_id = auth.uid()),
         c.gm_id = auth.uid()
  from public.campaigns c
  join public.profiles p on p.id = c.gm_id
  where auth.uid() is not null
    and c.invite_code = upper(btrim(p_code));
$$;

create or replace function public.join_campaign(p_code text, p_character_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_campaign public.campaigns;
  v_seated uuid;
  v_char_name text;
  v_existing public.campaign_members;
begin
  if v_uid is null then
    raise exception 'ricota:not_authenticated' using errcode = '28000';
  end if;

  select * into v_campaign from public.campaigns where invite_code = upper(btrim(p_code));
  if not found then
    raise exception 'ricota:campaign_not_found' using errcode = 'P0002';
  end if;
  if v_campaign.gm_id = v_uid then
    raise exception 'ricota:gm_cannot_join_as_player';
  end if;

  select name into v_char_name from public.characters
  where id = p_character_id and owner_id = v_uid
  for update;
  if not found then
    raise exception 'ricota:character_not_owned' using errcode = '42501';
  end if;

  select campaign_id into v_seated from public.campaign_members where character_id = p_character_id;
  if v_seated is not null and v_seated <> v_campaign.id then
    raise exception 'ricota:character_in_other_campaign';
  end if;

  select * into v_existing from public.campaign_members
  where campaign_id = v_campaign.id and user_id = v_uid;

  if found then
    update public.campaign_members set character_id = p_character_id
    where campaign_id = v_campaign.id and user_id = v_uid;
    if v_existing.character_id is distinct from p_character_id then
      perform public.log_event(v_campaign.id, 'character_assigned',
        jsonb_build_object('character', v_char_name), p_character_id);
    end if;
  else
    insert into public.campaign_members (campaign_id, user_id, role, character_id)
    values (v_campaign.id, v_uid, 'player', p_character_id);
    perform public.log_event(v_campaign.id, 'member_joined',
      jsonb_build_object('character', v_char_name), p_character_id);
  end if;

  return v_campaign.id;
end;
$$;

create or replace function public.leave_campaign(p_campaign_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member public.campaign_members;
begin
  select * into v_member from public.campaign_members
  where campaign_id = p_campaign_id and user_id = auth.uid();
  if not found then
    raise exception 'ricota:not_a_member' using errcode = '42501';
  end if;
  if v_member.role = 'gm' then
    raise exception 'ricota:gm_cannot_leave';
  end if;

  delete from public.combatants
  where campaign_id = p_campaign_id and character_id = v_member.character_id;

  delete from public.campaign_members
  where campaign_id = p_campaign_id and user_id = auth.uid();

  perform public.log_event(p_campaign_id, 'member_left', '{}'::jsonb, v_member.character_id);
end;
$$;

create or replace function public.remove_member(p_campaign_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member public.campaign_members;
begin
  if not public.is_campaign_gm(p_campaign_id) then
    raise exception 'ricota:not_gm' using errcode = '42501';
  end if;
  select * into v_member from public.campaign_members
  where campaign_id = p_campaign_id and user_id = p_user_id and role = 'player';
  if not found then
    raise exception 'ricota:not_a_member' using errcode = 'P0002';
  end if;

  delete from public.combatants
  where campaign_id = p_campaign_id and character_id = v_member.character_id;
  delete from public.campaign_members
  where campaign_id = p_campaign_id and user_id = p_user_id;

  perform public.log_event(p_campaign_id, 'member_removed', '{}'::jsonb, v_member.character_id);
end;
$$;

create or replace function public.regenerate_invite_code(p_campaign_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
  v_try int := 0;
begin
  if not public.is_campaign_gm(p_campaign_id) then
    raise exception 'ricota:not_gm' using errcode = '42501';
  end if;
  loop
    begin
      v_code := public.generate_invite_code();
      update public.campaigns set invite_code = v_code where id = p_campaign_id;
      exit;
    exception when unique_violation then
      v_try := v_try + 1;
      if v_try > 8 then
        raise exception 'ricota:invite_code_exhausted';
      end if;
    end;
  end loop;
  return v_code;
end;
$$;

revoke all on function public.create_campaign(text, text) from public, anon;
revoke all on function public.preview_campaign(text) from public, anon;
revoke all on function public.join_campaign(text, uuid) from public, anon;
revoke all on function public.leave_campaign(uuid) from public, anon;
revoke all on function public.remove_member(uuid, uuid) from public, anon;
revoke all on function public.regenerate_invite_code(uuid) from public, anon;
grant execute on function public.create_campaign(text, text) to authenticated;
grant execute on function public.preview_campaign(text) to authenticated;
grant execute on function public.join_campaign(text, uuid) to authenticated;
grant execute on function public.leave_campaign(uuid) to authenticated;
grant execute on function public.remove_member(uuid, uuid) to authenticated;
grant execute on function public.regenerate_invite_code(uuid) to authenticated;
