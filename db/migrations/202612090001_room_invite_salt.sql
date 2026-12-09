-- Room invite links carry a token next to the six-character code: HMAC-SHA256 over the room id and this random
-- per-room salt, keyed with the server secret (src/lib/rooms/invite.ts). The token itself is never stored; changing
-- the salt revokes every link of that room. Existing rooms get their own random salt.
alter table public.game_rooms add column if not exists invite_salt uuid not null default gen_random_uuid();
