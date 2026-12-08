-- Device-code TV pairing (the way YouTube or Netflix pair a TV): the TV shows a short code and a QR code, the host
-- types or scans it on the phone, and the TV picks up a read-only room token on its next poll. Nothing is typed on
-- the TV. The TV proves it is the same device with a random secret it got with its code and keeps in page memory; only
-- its SHA-256 hash is stored here, and the room token it receives is stored only as a hash in room_tv_screens (202611230002).

create table public.tv_link_requests (
  secret_hash text primary key check (secret_hash ~ '^[0-9a-f]{64}$'),
  link_code text not null unique check (link_code ~ '^[0-9]{6}$'),
  game_key text not null check (game_key ~ '^[a-z0-9-]{1,40}$'),
  room_id uuid references public.game_rooms(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index tv_link_requests_expiry_idx on public.tv_link_requests(expires_at);

-- A TV asks for a code. Expired requests and this TV's own earlier request are dropped first.
-- Returns false when the code is already taken, so the caller retries with another one.
create function public.create_tv_link(p_secret_hash text, p_link_code text, p_game_key text, p_minutes integer)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  if p_minutes not between 1 and 30 then raise exception 'invalid_input'; end if;
  delete from public.tv_link_requests r where r.expires_at <= now() or r.secret_hash = p_secret_hash;
  insert into public.tv_link_requests(secret_hash, link_code, game_key, expires_at)
  values (p_secret_hash, p_link_code, p_game_key, now() + make_interval(mins => p_minutes))
  on conflict (link_code) do nothing;
  return found;
end;
$$;

-- The host links a waiting TV to a room. With p_room_id null the host's newest open room of the TV's game is used
-- (the QR flow, where the phone does not say which room). Re-validates host, game, and room state under row locks.
create function public.claim_tv_link(p_user_id uuid, p_link_code text, p_room_id uuid)
returns table(result text, linked_room_code text)
language plpgsql
set search_path = ''
as $$
declare
  v_request public.tv_link_requests%rowtype;
  v_room public.game_rooms%rowtype;
begin
  select * into v_request from public.tv_link_requests r
  where r.link_code = p_link_code and r.expires_at > now()
  for update;
  if not found then return query select 'link_not_found'::text, null::text; return; end if;
  if v_request.room_id is not null then return query select 'link_used'::text, null::text; return; end if;

  if p_room_id is null then
    select * into v_room from public.game_rooms g
    where g.host_user_id = p_user_id and g.game_key = v_request.game_key
      and g.status <> 'abandoned' and g.expires_at > now()
    order by g.created_at desc
    limit 1
    for update;
    if not found then return query select 'no_hosted_room'::text, null::text; return; end if;
  else
    select * into v_room from public.game_rooms g where g.id = p_room_id for update;
    if not found or v_room.status = 'abandoned' or v_room.expires_at <= now() then
      return query select 'room_not_found'::text, null::text; return;
    end if;
    if v_room.host_user_id <> p_user_id then return query select 'host_required'::text, null::text; return; end if;
    if v_room.game_key <> v_request.game_key then return query select 'wrong_game'::text, null::text; return; end if;
  end if;

  -- Give the TV at least one more minute to collect its token even if the code was about to expire.
  update public.tv_link_requests r
  set room_id = v_room.id, expires_at = greatest(r.expires_at, now() + interval '1 minute')
  where r.secret_hash = v_request.secret_hash;
  return query select 'ok'::text, v_room.code;
end;
$$;

-- The TV polls with its secret. Once the host claimed the code, the request is traded (single use) for a TV screen.
create function public.redeem_tv_link(p_secret_hash text, p_token_hash text)
returns table(result text, linked_room_code text)
language plpgsql
set search_path = ''
as $$
declare
  v_request public.tv_link_requests%rowtype;
  v_code text;
begin
  select * into v_request from public.tv_link_requests r where r.secret_hash = p_secret_hash for update;
  if not found then return query select 'expired'::text, null::text; return; end if;
  if v_request.expires_at <= now() then
    delete from public.tv_link_requests r where r.secret_hash = p_secret_hash;
    return query select 'expired'::text, null::text; return;
  end if;
  if v_request.room_id is null then return query select 'waiting'::text, null::text; return; end if;

  delete from public.tv_link_requests r where r.secret_hash = p_secret_hash;
  insert into public.room_tv_screens(token_hash, room_id) values (p_token_hash, v_request.room_id);
  perform public.notify_room_changed(v_request.room_id);
  select g.code into v_code from public.game_rooms g where g.id = v_request.room_id;
  return query select 'paired'::text, v_code;
end;
$$;

revoke all on public.tv_link_requests from public;
revoke all on function public.create_tv_link(text, text, text, integer) from public;
revoke all on function public.claim_tv_link(uuid, text, uuid) from public;
revoke all on function public.redeem_tv_link(text, text) from public;
