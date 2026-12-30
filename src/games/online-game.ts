/**
 * Contract between the platform Online Room API and a game folder (src/games/<game>/server).
 * The platform owns guests, rooms, membership, presence, versioning, and persistence;
 * the game owns settings, rules, action validation, and per-player views.
 * State arrives as stored JSON written only by the server.
 */

/** `color` is the member's room color key, for games that offer `memberColors`. */
export interface RoundMember { userId: string; displayName: string; color?: string | null; isBot?: boolean }
export interface NewRound { publicState: { phase: string; players: Array<{ id: string; alive: boolean }> }; secretState: unknown; playerPrivate: Array<{ playerId: string }> }
export interface StoredSession { publicState: unknown; secretState: unknown; settings: unknown }

/** Who is acting, verified by the platform from the guest cookie and room row. */
export interface Viewer { userId: string; isHost: boolean }

export interface ActionContext extends Viewer {
  now: number;
  /** Active members seen recently (presence heartbeat). */
  onlineUserIds: readonly string[];
}

/** Last heartbeat (epoch ms) of each active member, keyed by user id. */
export interface MemberPresence { lastSeenAt: Readonly<Record<string, number>> }

/** A player unseen this long is played by a bot until they return (games with `supportsBots`). */
export const TAKEOVER_MS = 45_000;
export const isAway = (presence: MemberPresence | undefined, userId: string, now: number) => {
  const seen = presence?.lastSeenAt[userId];
  return !!seen && now - seen >= TAKEOVER_MS;
};
/** Everyone a bot is standing in for, so screens can say so. */
export const standInsOf = (presence: MemberPresence, now: number) => Object.keys(presence.lastSeenAt).filter((userId) => isAway(presence, userId, now));

export class OnlineGameError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }
}

export interface OnlineGameServer {
  key: string;
  minPlayers: number;
  maxPlayers: number;
  /** Validates room settings at creation or lobby edit time. Throws OnlineGameError when invalid. */
  parseSettings(input: unknown): unknown;
  /** Default settings for a new room when the client sends none. */
  defaultSettings?(): unknown;
  /**
   * Color keys a member can pick in the lobby (lowercase, e.g. "ungu"), unique per room. Opt-in per game: the platform
   * gives each new member the first free one and lets them change it; the game's UI maps keys to labels and hex.
   */
  memberColors?: readonly string[];
  /**
   * The host may add computer players in the lobby. The game must then play their turns itself from `advance`
   * (`RoundMember.isBot` says which members they are).
   */
  supportsBots?: boolean;
  /** Names for new bots, in order; the first one not yet in the room is used. */
  botNames?: readonly string[];
  /** Only the host renames members in the lobby, so a guest cannot pass as another player. Otherwise everyone renames themselves. */
  onlyHostRenames?: boolean;
  /** Deals a new round for the verified active members. `roomId` is for games that remember something per room. */
  createRound(members: RoundMember[], settings: unknown, roomId?: string): NewRound;
  /** Applies a browser intent for the verified actor; returns the next public state and, if changed, secret state. */
  applyIntent(session: StoredSession, intent: unknown, ctx: ActionContext): { publicState: NewRound["publicState"]; secretState?: unknown };
  /**
   * True for commutative intents (e.g. simultaneous votes). The platform then re-applies the intent
   * on the latest state after a version conflict instead of rejecting it.
   */
  retryOnConflict?(intent: unknown): boolean;
  /**
   * Opt-in: the view route then passes `presence` to `advance` (one extra query per view request), for rules about
   * players who went offline on their turn.
   */
  usesPresence?: boolean;
  /**
   * Server-time housekeeping (e.g. expired deadlines); null when nothing changes. `presence` (only for games with
   * `usesPresence`) has each active member's last heartbeat in epoch ms.
   */
  advance(session: StoredSession, now: number, presence?: MemberPresence): { publicState: NewRound["publicState"]; secretState?: unknown } | null;
  /** The view authorized for one player, or null when they hold no seat. */
  view(session: StoredSession, viewer: Viewer): Record<string, unknown> | null;
  /**
   * Points each player earned in one finished round, keyed by user id; null when the game keeps no score.
   * The platform sums these over the room's finished rounds for the lobby scoreboard.
   */
  roundPoints?(session: StoredSession): Record<string, number> | null;
  /** Read-only public view for a shared screen. */
  publicView?(session: StoredSession): Record<string, unknown>;
}
