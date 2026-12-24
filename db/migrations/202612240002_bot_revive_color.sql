-- A removed bot that comes back must not bring its old seat colour: someone else may hold it now, and active
-- members' colours are unique.

create or replace function public.add_bot(p_room_id uuid, p_host_id uuid, p_display_name text)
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
    update public.room_members set left_at = null, color = null, is_ready = true, display_name = p_display_name, seat_no = v_seat, lobby_at = now()
    where id = v_removed;
  end if;
  perform public.notify_room_changed(p_room_id);
  return v_bot;
end;
$$;

revoke all on function public.add_bot(uuid, uuid, text) from public;
