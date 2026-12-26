/**
 * What the Online Room screens send and receive. Types only: the rules live in the engine, the validation in
 * `server/online.ts`.
 */

import type { Card, CardType, ProfileId } from "./cards";
import type { Charm, Loss, PublicState, Receipt } from "./engine/engine";
import type { Combo } from "./rules";

export interface ExplodingCatSettings {
  profile: ProfileId;
  /** 3, 5, or 7. */
  nopeSeconds: number;
  /** 10-120. */
  turnSeconds: number;
  /** The Imploding pack; settings stored before it existed lack it, which means off. */
  imploding?: boolean;
}

export const DEFAULT_SETTINGS: ExplodingCatSettings = { profile: "party-pack", nopeSeconds: 5, turnSeconds: 30, imploding: false };

interface PlayChoice {
  targetId?: string;
  /** Card name asked for by a triple. */
  named?: CardType;
  /** Card taken from the discard pile by five different titles. */
  discardId?: string;
}

/** One move, by the phase it answers. */
export type ExplodingCatMove =
  /** turn */
  | { type: "draw" }
  /** turn. Leave the choice out to decide later (phase "target"). `as` is only for the gold charm. */
  | ({ type: "play"; cardId: string; as?: CardType } & PlayChoice)
  /** turn: 2 or 3 of a title, or 5 different titles. */
  | ({ type: "combo"; cardIds: string[] } & PlayChoice)
  /** target */
  | ({ type: "choose-target" } & PlayChoice)
  /** pending: `playId` is `public.pending.id` and `nopes` is `public.pending.nopes`, as seen by the player. */
  | { type: "nope"; cardId: string; playId: number; nopes: number }
  /** pick: position in the target's shuffled hand, 0 to `view.pick.count - 1`. */
  | { type: "pick-card"; index: number }
  /** favor */
  | { type: "give"; cardId: string }
  /** alter: the peeked card ids in their new order, top first. */
  | { type: "reorder"; cardIds: string[] }
  /** heck */
  | { type: "place-held"; choice: "keep" | "top" }
  /** duel-place */
  | { type: "place-charms"; keep: Charm }
  /** duel-swap */
  | { type: "answer-duel"; swap: boolean }
  /** defuse */
  | { type: "defuse"; cardId: string }
  | { type: "give-up" }
  /** reinsert: gap 0 is the top, `public.drawPileCount` the bottom. */
  | { type: "reinsert"; position: number };

/**
 * A move plus its `actionId`: the same id from the same player is applied once, then refused as "version_conflict". The request also carries the
 * `expectedVersion` the player saw (platform rule); only `nope` is re-applied on a newer version.
 */
export type ExplodingCatIntent = ExplodingCatMove & { actionId: string };

/** Everything one player may see. The draw pile order, other hands, and other players' peeks are never in it. */
export interface ExplodingCatView extends Record<string, unknown> {
  /** `phase` is the engine's ("game-over" at the end). `players` is in turn order and carries hand counts. */
  public: PublicState;
  players: Array<{ id: string; name: string; bot: boolean }>;
  meId: string;
  isHost: boolean;
  /** Whose decision the phase waits for; null during the Nope window and at the end. */
  waitingOnId: string | null;
  hand: Card[];
  /** Top cards this player alone has looked at (also the cards to reorder in phase "alter"), top first. */
  peek: Card[] | null;
  /** This player's play that still needs a target (phase "target"). */
  staged: { cardIds: string[]; type: CardType | null; combo: Combo | null } | null;
  /**
   * The thief only, phase "pick": the face-down cards to choose from. `charmAt` is where the gold charm lies (its
   * back differs), or null; nothing else about the cards is known.
   */
  pick: { targetId: string; count: number; charmAt: number | null } | null;
  /** The card this player took with "Raising Heck" (phase "heck"). */
  held: Card | null;
  /** Actor only, phase "duel-swap": the charm they put in front of themselves. */
  duelKeep: Charm | null;
  /** The latest card this player drew, was given, stole, or took from the discard pile. */
  received: Receipt | null;
  /** The latest card another player took from this one (Favor or a steal). */
  lost: Loss | null;
}
