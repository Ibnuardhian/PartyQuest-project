-- Room codes are now three letters then three digits (ABC123, src/lib/room-code.ts), which uses I, O, 0 and 1.
-- The position says which is which, so they cannot be confused. Older codes still pass.
alter table public.game_rooms drop constraint if exists game_rooms_code_check;
alter table public.game_rooms add constraint game_rooms_code_check check (code ~ '^[A-Z0-9]{6}$');
