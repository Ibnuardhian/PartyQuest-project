-- Allows 'flip-7-vengeance' Online Rooms (docs/05 Fase 2 task 2.1; docs/04 §5). Nothing else about the
-- room/membership schema needs to change: 2-8 players is already within the min/max range min_players and
-- max_players support since the Nine Lives platform migration (202612050001).

alter table public.game_rooms drop constraint game_rooms_game_key_check;
alter table public.game_rooms add constraint game_rooms_game_key_check check (game_key in ('undercover', 'werewolf', 'nine-lives', 'flip-7-vengeance'));
