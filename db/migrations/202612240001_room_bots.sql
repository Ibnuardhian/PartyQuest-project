-- Computer players. A bot is an ordinary member (its own guest row, a seat, always ready) flagged is_bot; a game
-- opts in with OnlineGameServer.supportsBots and plays the bot's turns on the server.

alter table public.room_members add column is_bot boolean not null default false;

create function public.add_bot(p_room_id uuid, p_host_id uuid, p_display_name text)
returns uuid
language plpgsql
set search_path = ''
as $$
declare v_room public.game_rooms; v_bot uuid; v_removed uuid; v_seat integer;
begin
  if char_length(p_display_name) not between 1 and 24 then raise exception 'invalid_name'; end if;
  select * into v_room from public.game_rooms r where r.id = p_room_id for update;
  if not found then raise exception 'room_not_found'; end if;
  if v_room.host_user_id <> p_host_id then raise exception 'host_required'; end if;
  if v_room.status not in ('lobby', 'finished') then raise exception 'room_not_in_lobby'; end if;
  if (select count(*) from public.room_members m where m.room_id = p_room_id and m.left_at is null) >= v_room.max_players then raise exception 'room_full'; end if;
  if exists (select 1 from public.room_members m where m.room_id = p_room_id and m.left_at is null and lower(m.display_name) = lower(p_display_name)) then raise exception 'duplicate_name'; end if;
  select seats.seat_no into v_seat from generate_series(1, v_room.max_players) as seats(seat_no)
  where not exists (select 1 from public.room_members m where m.room_id = p_room_id and m.left_at is null and m.seat_no = seats.seat_no)
  order by seats.seat_no limit 1;
  if v_seat is null then raise exception 'room_full'; end if;
  -- A removed bot comes back before a new one is made, so adding and removing over and over creates no new guests:
  -- a room never holds more bot rows than it has seats.
  select m.id, m.user_id into v_removed, v_bot from public.room_members m
  where m.room_id = p_room_id and m.is_bot and m.left_at is not null order by m.left_at limit 1;
  if v_removed is null then
    insert into public.guest_users default values returning id into v_bot;
    insert into public.guest_profiles(user_id, display_name) values (v_bot, p_display_name);
    insert into public.room_members(room_id, user_id, display_name, seat_no, is_ready, is_bot)
    values (p_room_id, v_bot, p_display_name, v_seat, true, true);
  else
    update public.guest_profiles set display_name = p_display_name where user_id = v_bot;
    update public.room_members set left_at = null, is_ready = true, display_name = p_display_name, seat_no = v_seat, lobby_at = now()
    where id = v_removed;
  end if;
  perform public.notify_room_changed(p_room_id);
  return v_bot;
end;
$$;

create function public.remove_bot(p_room_id uuid, p_host_id uuid, p_bot_id uuid)
returns text
language plpgsql
set search_path = ''
as $$
declare v_room public.game_rooms;
begin
  select * into v_room from public.game_rooms r where r.id = p_room_id for update;
  if not found then raise exception 'room_not_found'; end if;
  if v_room.host_user_id <> p_host_id then raise exception 'host_required'; end if;
  if v_room.status not in ('lobby', 'finished') then raise exception 'room_not_in_lobby'; end if;
  update public.room_members m set left_at = now(), is_ready = false
  where m.room_id = p_room_id and m.user_id = p_bot_id and m.is_bot and m.left_at is null;
  if not found then raise exception 'bot_not_found'; end if;
  perform public.notify_room_changed(p_room_id);
  return 'ok';
end;
$$;

-- Reopening the lobby keeps bots ready: nobody can press the button for them.
create or replace function public.open_lobby_if_ready(p_room_id uuid, p_force boolean)
returns boolean
language plpgsql
set search_path = ''
as $$
declare v_status text; v_finished_at timestamptz;
begin
  select r.status into v_status from public.game_rooms r where r.id = p_room_id;
  if v_status is distinct from 'finished' then return false; end if;
  select max(s.finished_at) into v_finished_at from public.game_sessions s where s.room_id = p_room_id;
  if not p_force and exists (
    select 1 from public.room_members m
    where m.room_id = p_room_id and m.left_at is null and not m.is_bot
      and m.lobby_at < coalesce(v_finished_at, '-infinity'::timestamptz)
      and coalesce(m.last_seen_at > now() - interval '30 seconds', false)
  ) then return false; end if;
  if not exists (select 1 from public.room_members m where m.room_id = p_room_id and m.left_at is null) then return false; end if;
  update public.game_rooms set status = 'lobby' where id = p_room_id;
  update public.room_members set is_ready = is_bot, lobby_at = now() where room_id = p_room_id and left_at is null;
  return true;
end;
$$;

-- A bot never becomes host, and a room left with only bots is abandoned.
create or replace function public.leave_room(p_room_id uuid, p_user_id uuid)
returns text
language plpgsql
set search_path = ''
as $$
declare v_host uuid; v_next_host uuid; v_status text;
begin
  select r.host_user_id, r.status into v_host, v_status from public.game_rooms r where r.id = p_room_id for update;
  if not found then raise exception 'room_not_found'; end if;
  if v_status = 'in_progress' then raise exception 'room_in_progress'; end if;
  update public.room_members m set left_at = now(), is_ready = false where m.room_id = p_room_id and m.user_id = p_user_id and m.left_at is null;
  if not found then raise exception 'not_a_member'; end if;
  if v_host = p_user_id then
    select m.user_id into v_next_host from public.room_members m where m.room_id = p_room_id and m.left_at is null and not m.is_bot order by m.seat_no limit 1;
    if v_next_host is null then
      update public.game_rooms set status = 'abandoned' where id = p_room_id;
      update public.room_members set left_at = now(), is_ready = false where room_id = p_room_id and left_at is null;
    else
      update public.game_rooms set host_user_id = v_next_host where id = p_room_id;
    end if;
  end if;
  if v_status = 'finished' then perform public.open_lobby_if_ready(p_room_id, false); end if;
  perform public.notify_room_changed(p_room_id);
  return 'ok';
end;
$$;

revoke all on function public.add_bot(uuid, uuid, text) from public;
revoke all on function public.remove_bot(uuid, uuid, uuid) from public;
revoke all on function public.open_lobby_if_ready(uuid, boolean) from public;
revoke all on function public.leave_room(uuid, uuid) from public;
