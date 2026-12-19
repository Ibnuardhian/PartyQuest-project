import { cookies } from "next/headers";
import { z } from "zod";
import { apiError } from "@/lib/api";
import { requireGuest } from "@/lib/auth/require-guest";
import type { ClassicPublicState } from "@/games/werewolf/contract";
import { werewolfSpeech } from "@/games/werewolf/server/voice";
import { isAllowedNarration } from "@/games/werewolf/voice/allowed-lines";
import { allowTtsCall } from "@/games/werewolf/server/tts-budget";
import { findRoomById, findSession, isActiveMember } from "@/lib/rooms/repository";
import { TV_COOKIE_NAME, verifyTvToken } from "@/lib/rooms/tv";
import { EDGE_VOICES } from "@/lib/tts/edge-tts";
import { clientIpFromHeaders, RateLimiter } from "@/lib/rate-limit";

export const runtime = "nodejs";

const bodySchema = z.object({ sessionId: z.string().uuid(), text: z.string().min(1).max(400), voice: z.enum(EDGE_VOICES).optional(), provider: z.literal("microsoft").optional() }).strict();
const ttsLimiter = new RateLimiter(30, 60_000);
// Per-guest and per-IP on top of the per-room limit above. Only a room's host (or its paired TV,
// which has no guest id) ever reaches this route, so the per-room limit alone already covers one
// room; the per-guest limit instead bounds one guest account hosting several rooms at once (each
// under its own room cap), and the per-IP limit covers everything behind one connection, TVs
// included.
const ttsUserLimiter = new RateLimiter(60, 60_000);
const ttsIpLimiter = new RateLimiter(90, 60_000);

/**
 * Narrator audio for a Werewolf session (ElevenLabs when configured, else Microsoft Edge Neural).
 * Static lines are pre-generated MP3 files; this route only voices the four announcements that
 * name players, only with names of this session's players, and only for the single audio device:
 * the session host, or a TV paired to the room. Private state is never read here.
 */
export async function POST(request: Request) {
  // Checked before any DB work: this is the only limiter that doesn't need a resolved room/guest,
  // so it's what stands between an unauthenticated client and an unlimited findSession() flood.
  if (!ttsIpLimiter.allow(clientIpFromHeaders(request.headers))) return apiError(429, "rate_limited", "Terlalu banyak permintaan suara. Coba lagi sebentar.");
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return apiError(400, "invalid_input", "Permintaan suara tidak valid.");
  try {
    const session = await findSession<ClassicPublicState>(body.data.sessionId);
    const room = session ? await findRoomById(session.room_id) : null;
    if (!session || !room) return apiError(404, "session_not_found", "Permainan tidak ditemukan.");
    if (room.game_key !== "werewolf") return apiError(404, "not_found", "Suara hanya tersedia untuk Werewolf.");
    const guest = await requireGuest();
    const isHost = Boolean(guest && room.host_user_id === guest.userId && await isActiveMember(room.id, guest.userId));
    const isTv = !isHost && await verifyTvToken((await cookies()).get(TV_COOKIE_NAME)?.value, room.id);
    if (!isHost && !isTv) return apiError(403, "host_required", "Suara moderator hanya diputar di perangkat host atau TV.");
    // A game needs only a handful of named lines per minute; more means a runaway client.
    const withinUserLimit = guest ? ttsUserLimiter.allow(guest.userId) : true;
    if (!ttsLimiter.allow(room.id) || !withinUserLimit) return apiError(429, "rate_limited", "Terlalu banyak permintaan suara. Coba lagi sebentar.");
    const names = new Set(session.public_state.players.map((player) => player.name));
    if (!isAllowedNarration(body.data.text, (value) => names.has(value))) return apiError(400, "text_not_allowed", "Teks bukan bagian dari naskah moderator.");
    // Checked only once the request is known to be a real, authorized narration line, so a
    // garbage/invalid request (rejected above) never spends it. A disk-cached repeat of an
    // already-synthesized line still counts against it (werewolfSpeech doesn't report cache
    // hits) — a minor over-count, not a hole: cached names are a small, bounded set per session.
    if (!allowTtsCall()) return apiError(503, "tts_budget_exhausted", "Kuota suara harian habis; memakai suara cadangan.");
    const { audio, provider } = await werewolfSpeech(body.data.text, { voice: body.data.voice, provider: body.data.provider });
    return new Response(new Uint8Array(audio), { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, max-age=86400", "X-TTS-Provider": provider } });
  } catch {
    return apiError(503, "tts_unavailable", "Suara moderator belum tersedia; memakai suara cadangan.");
  }
}
