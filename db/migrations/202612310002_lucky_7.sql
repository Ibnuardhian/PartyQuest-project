-- The game "flip-7-vengeance" is now "lucky-7", with Vengeance as one of its modes. A round that is running has the
-- old state shape, so its room goes back to the lobby (rooms live 12 hours at most).
alter table public.game_rooms drop constraint game_rooms_game_key_check;

delete from public.game_sessions where room_id in (select id from public.game_rooms where game_key = 'flip-7-vengeance');

update public.room_members set is_alive = true, is_ready = is_bot
where left_at is null and room_id in (select id from public.game_rooms where game_key = 'flip-7-vengeance' and status in ('in_progress', 'finished'));

update public.game_rooms
set game_key = 'lucky-7',
    status = case when status in ('in_progress', 'finished') then 'lobby' else status end,
    settings = settings || '{"mode":"vengeance"}'::jsonb
where game_key = 'flip-7-vengeance';

alter table public.game_rooms add constraint game_rooms_game_key_check check (game_key in ('undercover', 'werewolf', 'nine-lives', 'lucky-7', 'exploding-cat'));
