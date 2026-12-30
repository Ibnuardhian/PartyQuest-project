-- A player who dropped out during a round was played by a bot. They leave the roster afterwards, so their name is
-- not in the next lobby and they do not block its start; `dropped_at` lets the app offer them the way back.

alter table public.room_members add column dropped_at timestamptz;
create index room_members_dropped_idx on public.room_members (user_id) where dropped_at is not null;

create function public.drop_absent_members(p_room_id uuid)
returns integer
language plpgsql
set search_path = ''
as $$
declare v_host uuid; v_status text; v_finished_at timestamptz; v_dropped integer;
begin
  select r.host_user_id, r.status into v_host, v_status from public.game_rooms r where r.id = p_room_id for update;
  if v_status is null or v_status not in ('lobby', 'finished') then return 0; end if;
  select max(s.finished_at) into v_finished_at from public.game_sessions s where s.room_id = p_room_id;
  if v_finished_at is null then return 0; end if;
  -- Somebody has to stay, or the room would be left with no one who can run it.
  if not exists (
    select 1 from public.room_members m
    where m.room_id = p_room_id and m.left_at is null and not m.is_bot and m.last_seen_at >= v_finished_at - interval '15 seconds'
  ) then return 0; end if;
  -- Gone since before the round ended (a result screen keeps polling), and for 45 seconds by now.
  update public.room_members m set left_at = now(), dropped_at = now(), is_ready = false
  where m.room_id = p_room_id and m.left_at is null and not m.is_bot
    and coalesce(m.last_seen_at, m.joined_at) < least(v_finished_at - interval '15 seconds', now() - interval '45 seconds');
  get diagnostics v_dropped = row_count;
  if v_dropped = 0 then return 0; end if;
  if not exists (select 1 from public.room_members m where m.room_id = p_room_id and m.user_id = v_host and m.left_at is null) then
    update public.game_rooms set host_user_id = (
      select m.user_id from public.room_members m where m.room_id = p_room_id and m.left_at is null and not m.is_bot
      order by (m.last_seen_at >= now() - interval '30 seconds') desc nulls last, m.seat_no limit 1
    ) where id = p_room_id;
  end if;
  perform public.notify_room_changed(p_room_id);
  return v_dropped;
end;
$$;

-- "Kembali ke Room": the same member again, under the same name, on their old seat or the first free one.
create function public.restore_dropped_member(p_room_id uuid, p_user_id uuid)
returns text
language plpgsql
set search_path = ''
as $$
declare v_room public.game_rooms; v_member public.room_members; v_seat integer;
begin
  select * into v_room from public.game_rooms r where r.id = p_room_id for update;
  if not found then raise exception 'room_not_found'; end if;
  if v_room.status not in ('lobby', 'finished') then raise exception 'room_not_joinable'; end if;
  if exists (select 1 from public.room_members m where m.room_id = p_room_id and m.user_id = p_user_id and m.left_at is null) then return 'ok'; end if;
  select * into v_member from public.room_members m
  where m.room_id = p_room_id and m.user_id = p_user_id and m.dropped_at is not null order by m.dropped_at desc limit 1;
  if not found then raise exception 'not_a_member'; end if;
  if (select count(*) from public.room_members m where m.room_id = p_room_id and m.left_at is null) >= v_room.max_players then raise exception 'room_full'; end if;
  if exists (select 1 from public.room_members m where m.room_id = p_room_id and m.left_at is null and lower(m.display_name) = lower(v_member.display_name)) then raise exception 'duplicate_name'; end if;
  select seats.seat_no into v_seat from generate_series(1, v_room.max_players) as seats(seat_no)
  where not exists (select 1 from public.room_members m where m.room_id = p_room_id and m.left_at is null and m.seat_no = seats.seat_no)
  order by (seats.seat_no <> v_member.seat_no), seats.seat_no limit 1;
  if v_seat is null then raise exception 'room_full'; end if;
  update public.room_members m set left_at = null, dropped_at = null, seat_no = v_seat, is_ready = false, lobby_at = now(), last_seen_at = now(),
    color = case when exists (select 1 from public.room_members o where o.room_id = p_room_id and o.left_at is null and o.color = m.color) then null else m.color end
  where m.id = v_member.id;
  perform public.notify_room_changed(p_room_id);
  return 'ok';
end;
$$;

-- Being in the room again, by any route, ends the earlier drop, so a later deliberate leave offers nothing.
create function public.clear_member_drop()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.room_members set dropped_at = null where room_id = new.room_id and user_id = new.user_id and dropped_at is not null;
  return null;
end;
$$;

create trigger room_members_clear_drop after insert or update of left_at on public.room_members
for each row when (new.left_at is null) execute function public.clear_member_drop();

-- The newest room that dropped this guest and can take them back now; none while they sit in another room.
create function public.find_return_offer(p_user_id uuid, p_code text default null)
returns table (room_id uuid, room_code text)
language sql
stable
set search_path = ''
as $$
  select r.id, r.code::text from public.room_members m join public.game_rooms r on r.id = m.room_id
  where m.user_id = p_user_id and m.dropped_at is not null and r.status in ('lobby', 'finished') and r.expires_at > now()
    and (p_code is null or r.code = upper(p_code))
    and (select count(*) from public.room_members o where o.room_id = r.id and o.left_at is null) < r.max_players
    and not exists (
      select 1 from public.room_members o join public.game_rooms g on g.id = o.room_id
      where o.user_id = p_user_id and o.left_at is null and g.status <> 'abandoned' and g.expires_at > now()
    )
  order by m.dropped_at desc limit 1;
$$;

revoke all on function public.clear_member_drop() from public;
revoke all on function public.find_return_offer(uuid, text) from public;
revoke all on function public.drop_absent_members(uuid) from public;
revoke all on function public.restore_dropped_member(uuid, uuid) from public;
