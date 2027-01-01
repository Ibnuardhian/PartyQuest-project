-- The game "flip-7-vengeance" is now "lucky-7", with Vengeance as one of its modes. Only three stored names changed,
-- so sessions are renamed in place: running rounds go on, and finished ones keep the room's scoreboard.
create function pg_temp.lucky7_names(value text) returns text language sql immutable as $$
  select replace(replace(replace(value,
    '"PENDING_BRUTAL_FLIP7_CHOICE"', '"PENDING_BRUTAL_LUCKY7_CHOICE"'),
    '"pendingBrutalFlip7"', '"pendingBrutalLucky7"'),
    '"FLIP7_BONUS"', '"LUCKY7_BONUS"')
$$;

-- Sessions are updated before rooms, the same lock order as apply_game_action.
update public.game_sessions s
set public_state = pg_temp.lucky7_names(s.public_state::text)::jsonb,
    phase = replace(s.phase, 'FLIP7', 'LUCKY7'),
    -- An action computed before the rename must not write the old names back.
    state_version = s.state_version + 1
from public.game_rooms r
where r.id = s.room_id and r.game_key = 'flip-7-vengeance';

update public.game_private_state p
set private_state = pg_temp.lucky7_names(p.private_state::text)::jsonb
from public.game_sessions s join public.game_rooms r on r.id = s.room_id
where p.session_id = s.id and r.game_key = 'flip-7-vengeance';

alter table public.game_rooms drop constraint game_rooms_game_key_check;

update public.game_rooms
set game_key = 'lucky-7', settings = settings || '{"mode":"vengeance"}'::jsonb
where game_key = 'flip-7-vengeance';

-- A TV that is showing a pairing code keeps working.
update public.tv_link_requests set game_key = 'lucky-7' where game_key = 'flip-7-vengeance';

drop function pg_temp.lucky7_names(text);

alter table public.game_rooms add constraint game_rooms_game_key_check check (game_key in ('undercover', 'werewolf', 'nine-lives', 'lucky-7', 'exploding-cat'));
