-- Allows 'exploding-cat' Online Rooms. 2-10 players is already within the range game_rooms supports.

alter table public.game_rooms drop constraint game_rooms_game_key_check;
alter table public.game_rooms add constraint game_rooms_game_key_check check (game_key in ('undercover', 'werewolf', 'nine-lives', 'flip-7-vengeance', 'exploding-cat'));
