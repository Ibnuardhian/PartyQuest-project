-- Platform extensions for Nine Lives (docs/04 §6, tasks P-1 to P-3), shared by every game:
-- 1. game_key allows 'nine-lives'.
-- 2. Per-room minimum player count (Nine Lives plays with 2; Undercover and Werewolf keep 3 as before).
-- 3. Room-scoped member colors: unique among active members of a room. Which colors a game offers is decided by
--    the game adapter (OnlineGameServer.memberColors); the database only enforces format and uniqueness.

alter table public.game_rooms drop constraint game_rooms_game_key_check;
alter table public.game_rooms add constraint game_rooms_game_key_check check (game_key in ('undercover', 'werewolf', 'nine-lives'));

alter table public.game_rooms add column min_players integer not null default 3;
alter table public.game_rooms drop constraint game_rooms_max_players_check;
alter table public.game_rooms add constraint game_rooms_max_players_check check (max_players between 2 and 16);
alter table public.game_rooms add constraint game_rooms_min_players_check check (min_players between 2 and max_players);

alter table public.room_members add column color text;
alter table public.room_members add constraint room_members_color_check check (color is null or color ~ '^[a-z][a-z0-9-]{0,23}$');
create unique index room_members_one_active_color on public.room_members(room_id, color) where left_at is null and color is not null;

-- create_room gains the per-game minimum (default 3 keeps existing callers unchanged).
drop function public.create_room(uuid, text, text, jsonb, text, integer);

create function public.create_room(
  p_host_user_id uuid,
  p_code text,
  p_display_name text,
  p_settings jsonb,
  p_game_key text,
  p_max_players integer,
  p_min_players integer default 3
)
returns public.game_rooms
language plpgsql
set search_path = ''
as $$
declare
  v_room public.game_rooms;
begin
  if char_length(p_display_name) not between 1 and 24 then raise exception 'invalid_name'; end if;
  if p_min_players is null or p_min_players < 2 or p_min_players > p_max_players then raise exception 'invalid_player_count'; end if;
  if (select count(*) from public.game_rooms r where r.host_user_id = p_host_user_id and r.created_at > now() - interval '1 minute') >= 3 then
    raise exception 'rate_limited';
  end if;
  insert into public.guest_profiles(user_id, display_name)
  values (p_host_user_id, p_display_name)
  on conflict (user_id) do update set display_name = excluded.display_name;
  insert into public.game_rooms(code, host_user_id, game_key, max_players, min_players, settings)
  values (upper(p_code), p_host_user_id, p_game_key, p_max_players, p_min_players, p_settings)
  returning * into v_room;
  insert into public.room_members(room_id, user_id, display_name, seat_no, last_seen_at)
  values (v_room.id, p_host_user_id, p_display_name, 1, now());
  return v_room;
end;
$$;

-- Starting a round checks the room's own minimum instead of a fixed 3.
create or replace function public.assert_session_players(p_room_id uuid, p_public_state jsonb, p_max_players integer)
returns void
language plpgsql
set search_path = ''
as $$
declare v_count integer; v_min integer;
begin
  select r.min_players into v_min from public.game_rooms r where r.id = p_room_id;
  select count(*) into v_count from public.room_members m where m.room_id = p_room_id and m.left_at is null;
  if v_count not between coalesce(v_min, 3) and p_max_players then raise exception 'invalid_player_count'; end if;
  if (select count(distinct lower(m.display_name)) from public.room_members m where m.room_id = p_room_id and m.left_at is null) <> v_count then raise exception 'duplicate_name'; end if;
  if (select count(*) from jsonb_array_elements(p_public_state -> 'players')) <> v_count then raise exception 'invalid_player_state'; end if;
  if exists (
    select 1 from public.room_members m
    where m.room_id = p_room_id and m.left_at is null
      and not exists (select 1 from jsonb_array_elements(p_public_state -> 'players') p where p ->> 'id' = m.user_id::text)
  ) then raise exception 'invalid_player_state'; end if;
end;
$$;

-- A member picks (or clears, with null) their own color while the room is a lobby or waiting for a rematch.
create function public.set_member_color(p_room_id uuid, p_user_id uuid, p_color text)
returns text
language plpgsql
set search_path = ''
as $$
declare v_room public.game_rooms;
begin
  if p_color is not null and p_color !~ '^[a-z][a-z0-9-]{0,23}$' then raise exception 'invalid_color'; end if;
  select * into v_room from public.game_rooms r where r.id = p_room_id for update;
  if not found then raise exception 'room_not_found'; end if;
  if v_room.status not in ('lobby', 'finished') then raise exception 'room_not_in_lobby'; end if;
  if not exists (select 1 from public.room_members m where m.room_id = p_room_id and m.user_id = p_user_id and m.left_at is null) then
    raise exception 'not_a_member';
  end if;
  if p_color is not null and exists (
    select 1 from public.room_members m where m.room_id = p_room_id and m.left_at is null and m.user_id <> p_user_id and m.color = p_color
  ) then
    raise exception 'color_taken';
  end if;
  update public.room_members m set color = p_color where m.room_id = p_room_id and m.user_id = p_user_id and m.left_at is null;
  perform public.notify_room_changed(p_room_id);
  return p_color;
end;
$$;

revoke all on function public.create_room(uuid, text, text, jsonb, text, integer, integer) from public;
revoke all on function public.assert_session_players(uuid, jsonb, integer) from public;
revoke all on function public.set_member_color(uuid, uuid, text) from public;
