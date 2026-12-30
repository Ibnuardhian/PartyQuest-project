/**
 * What the Online Room screens send and receive. Types only: the rules live in the engine, the validation in
 * `server/online.ts`.
 */

import type { Card, CardType, ProfileId } from "./cards";
import type { Charm, Loss, PublicState, Receipt } from "./engine/engine";
import type { CustomDeck, RecipeChoice } from "./recipes";
import type { Combo } from "./rules";

export interface ExplodingCatSettings {
  profile: ProfileId;
  /** Recipes for Disaster only. */
  recipe?: RecipeChoice;
  /** Only with `recipe: "custom"`. */
  custom?: CustomDeck;
  /** 2, 3, or 5. */
  nopeSeconds: number;
  /** 10-120. */
  turnSeconds: number;
  /** The Imploding pack; settings stored before it existed lack it, which means off. */
  imploding?: boolean;
  /** The Streaking pack; absent means off. */
  streaking?: boolean;
  /** The Barking pack; absent means off. */
  barking?: boolean;
  /** The Zombie Kittens expansion (2-5 players); absent means off. */
  zombie?: boolean;
}

export const DEFAULT_SETTINGS: ExplodingCatSettings = { profile: "party-pack", nopeSeconds: 5, turnSeconds: 30, imploding: false, streaking: false, barking: false, zombie: false };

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
  /** pending: "Tidak", with the same `playId` and `nopes` as a Nope. */
  | { type: "nope-pass"; playId: number; nopes: number }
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
  /** revive (Zombie Kittens): the dead player who comes back, chosen by `public.danger.playerId`. */
  | { type: "revive"; targetId: string }
  /** dig ("Dig Deeper", the card is in `view.peek`): draw it, or leave it and draw the one below. */
  | { type: "dig"; choice: "keep" | "deeper" }
  /** bury: where the card just looked at goes, counted like `reinsert`. */
  | { type: "bury"; position: number }
  /** reinsert: gap 0 is the top, `public.drawPileCount` the bottom. */
  | { type: "reinsert"; position: number }
  /** garbage (also "Potluck", "Feed the Dead", "Grave Robber"): everyone in `public.garbage.waiting`, at once. `playId` is `public.pending.id`. */
  | { type: "garbage"; cardId: string; playId: number };
// A cursed player names a face-down card by its `view.blind` id wherever a move takes a `cardId`.

/**
 * The majority vote to stop a running round and go back to the lobby. Not a game move: it never touches the table
 * unless it passes. The host proposes; `proposal` is `view.leave.id`.
 */
export type ExplodingCatLeaveMove = { type: "leave-propose" } | { type: "leave-vote"; proposal: number; agree: boolean };

/**
 * A move plus its `actionId`: the same id from the same player is applied once, then refused as "version_conflict". The request also carries the
 * `expectedVersion` the player saw (platform rule); only `nope`, `garbage`, and the leave vote are re-applied on a newer
 * version. A move refused only because a vote changed the version is sent once more by the screen (`onlyVoteChanged`).
 */
export type ExplodingCatIntent = (ExplodingCatMove | ExplodingCatLeaveMove) & { actionId: string };

/** A card "Mark" turned face up. Everyone sees it, except a cursed owner, who only sees which of theirs it is. */
export interface MarkedCard {
  playerId: string;
  card: Card;
}

/** What the shared TV shows: only what every phone already sees, and never anyone's cards. */
export interface ExplodingCatTvView extends Record<string, unknown> {
  public: PublicState;
  players: ExplodingCatView["players"];
  waitingOnId: string | null;
  /** Marked cards in hands. A cursed player's own are left out: the TV is in their sight. */
  marked: MarkedCard[];
}

/** Everything one player may see. The draw pile order, other hands, and other players' peeks are never in it. */
export interface ExplodingCatView extends Record<string, unknown> {
  /** `phase` is the engine's ("game-over" at the end). `players` is in turn order and carries hand counts. */
  public: PublicState;
  players: Array<{ id: string; name: string; bot: boolean }>;
  meId: string;
  /** This player already said "Tidak" to the open window. */
  passed: boolean;
  isHost: boolean;
  /** Whose decision the phase waits for; null during the Nope window and at the end. */
  waitingOnId: string | null;
  /** Empty while cursed: then only `blind` is sent. */
  hand: Card[];
  /** Cursed only: this player's cards face down, in an order nobody can predict. */
  blind: Array<{ id: string; marked: boolean }> | null;
  /** Marked cards in hands (a cursed player's own are left out). */
  marked: MarkedCard[];
  /** Top cards this player has looked at or was shown by "Share the Future" (also the cards to reorder in phase "alter"), top first. */
  peek: Card[] | null;
  /** The rest of an earlier look, still where this player saw it. Screens do not show it; the bot uses it. */
  recall?: Card[];
  /** This player's play that still needs a target (phase "target"). */
  staged: { cardIds: string[]; type: CardType | null; combo: Combo | null; aim?: boolean } | null;
  /**
   * The thief only, phase "pick": the face-down cards to choose from. `charmAt` is where the gold charm lies (its
   * back differs), or null; nothing else about the cards is known.
   */
  pick: { targetId: string; count: number; charmAt: number | null; marked: Array<{ index: number; type: CardType }> } | null;
  /** The card this player took with "Raising Heck" (phase "heck") or "Bury" (phase "bury"). */
  held: Card | null;
  /** Actor only, phase "duel-swap": the charm they put in front of themselves. */
  duelKeep: Charm | null;
  /** The latest card this player drew, was given, stole, or took from the discard pile. */
  received: Receipt | null;
  /** The latest card another player took from this one (Favor or a steal). */
  lost: Loss | null;
  /** The open vote to go back to the lobby; `mine` is this player's answer, `total` the human players. */
  leave: { id: number; deadline: number; yes: number; total: number; mine: boolean | null } | null;
  /** After a failed vote the host has to wait until this server time. */
  leaveReadyAt: number | null;
  /**
   * Zombie games only. What this player's latest "Clairvoyance" showed: where the hidden Cats lay (0 is the top) in a
   * pile of `count` cards at that moment; it is not updated afterwards, so show it once per `seq`.
   */
  sight?: { seq: number; positions: number[]; count: number } | null;
  /** Zombie games only: "Clairvoyance" can be played by this player now (public facts only). */
  foreseeable?: boolean;
}
