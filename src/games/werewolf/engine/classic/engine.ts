import {
  FIRST_NIGHT_ONLY, HUNTING_ROLES, LETHAL_TURNS, NIGHT_ORDER, PHASE_SECONDS,
  type Actor, type ClassicAction, type ClassicContext, type ClassicGameState, type ClassicPhase, type ClassicPlayer, type ClassicRole, type NightRole, type WinnerFaction,
} from "@/games/werewolf/contract";
import { CLASSIC_ROLE_INFO } from "@/games/werewolf/roles";
import { validateClassicSettings } from "@/games/werewolf/engine/classic/settings";
import { daySpeech, hunterSpeech, MIN_ACTION_SECONDS, nightIntroSpeech, OVERTIME_SECONDS, tieSpeech, turnSpeech, votingSpeech } from "@/games/werewolf/engine/classic/timing";
import { alivePlayers, applyDeaths, appearsAsWerewolf, currentWolfVictim, emptyNight, evaluateWinner, isAlive, isDoubleAttackNight, isHuntingNight, isPackRole, resolveDawn, tallyVotes, winReason, type Death } from "@/games/werewolf/engine/classic/resolve";

/**
 * Werewolf Classic (Mode 1) state machine. Pure: no React, database, or network.
 * Every function returns a new state; inputs are never mutated.
 */

export class ClassicRuleError extends Error {}

function fail(message: string): never {
  throw new ClassicRuleError(message);
}

function shuffle<T>(items: T[], random: () => number) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [result[index], result[swap]] = [result[swap]!, result[index]!];
  }
  return result;
}

export function createClassicGame(players: Array<{ id: string; name: string }>, rawSettings: unknown, ctx: ClassicContext): ClassicGameState {
  const settings = validateClassicSettings(rawSettings, players.length);
  if (new Set(players.map((player) => player.id)).size !== players.length) fail("ID pemain harus unik.");
  if (new Set(players.map((player) => player.name.trim().toLocaleLowerCase("id-ID"))).size !== players.length) fail("Nama pemain harus berbeda.");
  const deck = (Object.entries(settings.roles) as Array<[ClassicRole, number]>).flatMap(([role, count]) => Array.from({ length: count }, () => role));
  const dealt = shuffle(deck, ctx.random ?? Math.random);
  const roles = Object.fromEntries(players.map((player, index) => [player.id, dealt[index]!])) as Record<string, ClassicRole>;
  return {
    settings,
    public: {
      phase: "ROLE_REVEAL", nightNumber: 0, dayNumber: 0, phaseDeadlineAt: null, actionStartsAt: null, overtimeEndsAt: null, previousTurnLate: false, nightQueue: [], nightTurnIndex: 0,
      players: players.map((player): ClassicPlayer => ({ id: player.id, name: player.name.trim(), alive: true, deathReason: null, canVote: true, hasAfkPenalty: false })),
      readyPlayerIds: [], skipDiscussionIds: [], votedPlayerIds: [], tiedPlayerIds: [], lastVoteReveal: null,
      hunterQueue: [], resumePhase: null, winner: null, winReason: null, log: [],
      silencedId: null, doomedIds: [], revealedPrinceIds: [], secondVoteQueued: false,
    },
    secret: {
      roles, originalRoles: { ...roles }, lovers: null, doctorLastTarget: null, witchHealUsed: false, witchPoisonUsed: false,
      werewolvesDiseased: false, night: emptyNight(), seerResults: [], sorcererResults: [], direBond: null, alphaUsed: false,
      doubleAttackNight: null, troublemakerUsed: false, votes: {}, notices: [],
    },
  };
}

export function activeNightRole(state: ClassicGameState): NightRole | null {
  return state.public.phase === "NIGHT_TURN" ? state.public.nightQueue[state.public.nightTurnIndex] ?? null : null;
}

/** Roles whose holders act in a night turn: the Werewolf turn belongs to every hunting pack member. */
export function turnRoles(turn: NightRole): readonly ClassicRole[] {
  return turn === "WEREWOLF" ? HUNTING_ROLES : [turn];
}

/** A turn is in the queue when its role is in the composition; the Werewolf turn also covers the wolf-side hunters. */
function turnConfigured(settings: ClassicGameState["settings"], turn: NightRole) {
  return turnRoles(turn).some((role) => (settings.roles[role] ?? 0) > 0);
}

function seerAlive(state: ClassicGameState) {
  return alivePlayers(state).some((player) => state.secret.roles[player.id] === "SEER");
}

// ---------- phase transitions (mutate a draft) ----------

function setPhase(draft: ClassicGameState, phase: ClassicPhase, seconds: number | null, now: number) {
  draft.public.phase = phase;
  draft.public.phaseDeadlineAt = seconds === null ? null : new Date(now + seconds * 1000).toISOString();
  draft.public.actionStartsAt = null;
  draft.public.overtimeEndsAt = null;
  draft.public.previousTurnLate = false;
}

/** A phase that opens with the narrator: the players' countdown (`actionSeconds`) starts once the voice is done. */
function setSpokenPhase(draft: ClassicGameState, phase: ClassicPhase, speechSeconds: number, actionSeconds: number, now: number) {
  setPhase(draft, phase, speechSeconds + actionSeconds, now);
  draft.public.actionStartsAt = new Date(now + speechSeconds * 1000).toISOString();
}

/** Names of the players who died at the dawn that has just been resolved, or null when no dawn is pending. */
/** A lover followed the one who just died: the last night's dawn, the last vote, or the Hunter's shot (as the log says). */
function heartbreakIn(draft: ClassicGameState, type: "DAWN" | "EXECUTION" | "HUNTER"): boolean {
  const last = draft.public.log.at(-1);
  if (!last || last.type !== type) return false;
  if (last.type === "EXECUTION") return (last.heartbreakIds?.length ?? 0) > 0;
  if (last.type === "DAWN" || last.type === "HUNTER") return last.deaths.some((death) => death.reason === "HEARTBREAK");
  return false;
}

/** True when the last thing that happened was a Hunter's shot at someone (the narrator announces it first). */
function hunterJustFired(draft: ClassicGameState): boolean {
  const last = draft.public.log.at(-1);
  return last?.type === "HUNTER" && last.targetId !== null;
}

function dawnVictimNames(draft: ClassicGameState): string[] | null {
  const last = draft.public.log.at(-1);
  if (last?.type !== "DAWN") return null;
  return last.deaths.flatMap((death) => draft.public.players.find((player) => player.id === death.playerId)?.name ?? []);
}

function endGame(draft: ClassicGameState, winner: { faction: WinnerFaction; playerIds: string[] }) {
  draft.public.winner = winner;
  draft.public.winReason = winReason(winner.faction);
  draft.public.hunterQueue = [];
  draft.public.resumePhase = null;
  setPhase(draft, "GAME_OVER", null, 0);
}

function startNight(draft: ClassicGameState, now: number) {
  const pub = draft.public;
  pub.nightNumber += 1;
  // Fixed queue from the configured composition, so pacing never reveals who is dead.
  // A first night without attacks is only for getting to know each other: roles that kill or protect against a kill
  // (Guardian Angel, Witch, Vampire) are not called; Seer, Mason, Cupid and the other information roles still are.
  const quietNight = !isHuntingNight(draft);
  // On night 1 nobody has died yet, so a Seer in the game is certainly alive: the Apprentice has nothing to inherit and is not called.
  // From night 2 the turn stays in the queue even while the Seer lives, so listening to the pacing never reveals whether the Seer died.
  const seerInGame = (draft.settings.roles.SEER ?? 0) > 0;
  pub.nightQueue = NIGHT_ORDER.filter((role) => turnConfigured(draft.settings, role) && (pub.nightNumber === 1 || !FIRST_NIGHT_ONLY.includes(role)) && !(quietNight && LETHAL_TURNS.includes(role)) && !(role === "APPRENTICE_SEER" && pub.nightNumber === 1 && seerInGame));
  // The silence cast last night ended with the day.
  pub.silencedId = null;
  pub.nightTurnIndex = 0;
  pub.readyPlayerIds = [];
  draft.secret.night = emptyNight();
  // The vote that just ended is announced before the night opens; wait for both.
  const last = pub.log.at(-1);
  const executedName = last?.type === "EXECUTION" && last.playerId ? pub.players.find((player) => player.id === last.playerId)?.name ?? null : null;
  const princeName = last?.type === "PRINCE" ? pub.players.find((player) => player.id === last.playerId)?.name ?? null : null;
  setPhase(draft, "NIGHT_INTRO", Math.max(PHASE_SECONDS.nightIntro, nightIntroSpeech(executedName, hunterJustFired(draft), princeName, { heartbreakShot: heartbreakIn(draft, "HUNTER"), heartbreakVote: heartbreakIn(draft, "EXECUTION") })), now);
}

function nextNightTurn(draft: ClassicGameState, now: number) {
  const pub = draft.public;
  const wasLate = pub.phase === "NIGHT_TURN" && pub.overtimeEndsAt !== null;
  if (pub.phase === "NIGHT_TURN") pub.nightTurnIndex += 1;
  else pub.nightTurnIndex = 0;
  draft.secret.night.actedPlayerIds = [];
  draft.secret.night.skippedPlayerIds = [];
  if (pub.nightTurnIndex < pub.nightQueue.length) {
    // The narrator calls the role first; the holder's countdown (at least 10 s) starts after the call.
    const role = pub.nightQueue[pub.nightTurnIndex]!;
    // After an overtime the narrator goes straight to the next call, without announcing the end of the last turn.
    setSpokenPhase(draft, "NIGHT_TURN", turnSpeech(role, pub.nightTurnIndex === 0 || wasLate, !isHuntingNight(draft)), Math.max(draft.settings.nightTurnSeconds, MIN_ACTION_SECONDS), now);
    pub.previousTurnLate = wasLate;
    return;
  }
  resolveDawn(draft);
  afterDeaths(draft, now, "DAY_DISCUSSION");
}

function enterPhase(draft: ClassicGameState, phase: "DAY_DISCUSSION" | "NIGHT_INTRO" | "OPEN_VOTING", now: number) {
  if (phase === "NIGHT_INTRO") {
    startNight(draft, now);
    return;
  }
  if (phase === "OPEN_VOTING") {
    startVoting(draft, now, false);
    return;
  }
  draft.public.dayNumber = draft.public.nightNumber;
  draft.public.skipDiscussionIds = [];
  setSpokenPhase(draft, "DAY_DISCUSSION", daySpeech(isHuntingNight(draft) ? dawnVictimNames(draft) : null, (draft.settings.roles.DOCTOR ?? 0) > 0, hunterJustFired(draft), { heartbreakShot: heartbreakIn(draft, "HUNTER"), loversNight: heartbreakIn(draft, "DAWN") }), draft.settings.dayDiscussionSeconds, now);
}

/** Hunter shots resolve before the win check, because a shot can change the outcome. */
function afterDeaths(draft: ClassicGameState, now: number, resume: "DAY_DISCUSSION" | "NIGHT_INTRO" | "OPEN_VOTING") {
  const pub = draft.public;
  if (pub.hunterQueue.length > 0) {
    pub.resumePhase = resume;
    const hunterName = pub.players.find((player) => player.id === pub.hunterQueue[0])?.name ?? "";
    setSpokenPhase(draft, "HUNTER_REVENGE", hunterSpeech(hunterName, resume === "DAY_DISCUSSION" ? dawnVictimNames(draft) : null, (draft.settings.roles.DOCTOR ?? 0) > 0, heartbreakIn(draft, "DAWN")), PHASE_SECONDS.hunterRevenge, now);
    return;
  }
  const winner = evaluateWinner(draft);
  if (winner) {
    endGame(draft, winner);
    return;
  }
  pub.resumePhase = null;
  enterPhase(draft, resume, now);
}

function startVoting(draft: ClassicGameState, now: number, revote: boolean) {
  const pub = draft.public;
  draft.secret.votes = {};
  pub.votedPlayerIds = [];
  if (!revote) {
    pub.tiedPlayerIds = [];
    // Strike 1 removes the vote for this day's voting (including a revote).
    for (const player of pub.players) player.canVote = player.alive && !player.hasAfkPenalty;
  }
  if (revote) setPhase(draft, "TIE_REVOTE", PHASE_SECONDS.tieRevote, now);
  else setSpokenPhase(draft, "OPEN_VOTING", votingSpeech(), PHASE_SECONDS.voting, now);
}

function eligibleVoters(state: ClassicGameState) {
  return state.public.players.filter((player) => player.alive && player.canVote);
}

function finishDayVoting(draft: ClassicGameState) {
  // A served vote ban ends with the day's voting.
  for (const player of draft.public.players) {
    if (!player.canVote && player.hasAfkPenalty) player.hasAfkPenalty = false;
    player.canVote = true;
  }
  draft.public.tiedPlayerIds = [];
}

function resolveVoting(draft: ClassicGameState, now: number) {
  const pub = draft.public;
  const revote = pub.phase === "TIE_REVOTE";
  const { records, leaders } = tallyVotes(draft);
  pub.lastVoteReveal = records;
  pub.votedPlayerIds = [];
  draft.secret.votes = {};
  if (leaders.length > 1 && !revote) {
    pub.tiedPlayerIds = leaders;
    // The defense runs as long as the day's discussion the host configured (3 minutes by default).
    setSpokenPhase(draft, "TIE_DEFENSE", tieSpeech(), draft.settings.dayDiscussionSeconds, now);
    return;
  }
  finishDayVoting(draft);
  const executedId = leaders.length === 1 ? leaders[0]! : null;
  // A Prince who is spared is not logged as executed (his reveal is logged right after).
  const princeSpared = executedId !== null && draft.secret.roles[executedId] === "PRINCE" && !pub.revealedPrinceIds.includes(executedId);
  const execution = { type: "EXECUTION" as const, day: pub.dayNumber, playerId: princeSpared ? null : executedId, votes: records, heartbreakIds: [] as string[] };
  pub.log.push(execution);
  if (executedId && draft.secret.roles[executedId] === "TANNER") {
    applyDeaths(draft, [{ playerId: executedId, reason: "EXECUTION" }]);
    endGame(draft, { faction: "TANNER", playerIds: [executedId] });
    return;
  }
  // The Vampire's bitten players fall right after the vote; a Prince is spared once, whichever way he is sentenced.
  const doomed = pub.doomedIds.filter((id) => isAlive(draft, id) && id !== executedId);
  pub.doomedIds = [];
  for (const id of [...(executedId ? [executedId] : []), ...doomed]) {
    if (draft.secret.roles[id] === "PRINCE" && !pub.revealedPrinceIds.includes(id)) {
      pub.revealedPrinceIds.push(id);
      pub.log.push({ type: "PRINCE", day: pub.dayNumber, playerId: id });
      continue;
    }
    for (const death of applyDeaths(draft, [{ playerId: id, reason: "EXECUTION" }])) if (death.reason === "HEARTBREAK") execution.heartbreakIds.push(death.playerId);
  }
  // The Troublemaker's second vote is played before night falls, unless the game ends first.
  const resume = pub.secondVoteQueued ? "OPEN_VOTING" : "NIGHT_INTRO";
  pub.secondVoteQueued = false;
  afterDeaths(draft, now, resume);
}

/** AFK strike: strike 1 sets the penalty, strike 2 eliminates without using the day's execution. */
function strikeAfk(draft: ClassicGameState, playerId: string): Death[] {
  const player = draft.public.players.find((item) => item.id === playerId)!;
  if (!player.hasAfkPenalty) {
    player.hasAfkPenalty = true;
    return [];
  }
  const deaths = applyDeaths(draft, [{ playerId, reason: "DEAD_AFK" }]);
  draft.public.log.push({ type: "AFK_ELIM", playerId, deaths });
  return deaths;
}

function holdersOf(state: ClassicGameState, role: NightRole) {
  const roles = turnRoles(role);
  return alivePlayers(state).filter((player) => roles.includes(state.secret.roles[player.id]!));
}

function promoteReplacement(draft: ClassicGameState, afkId: string, role: NightRole, ctx: ClassicContext, excluded: Set<string>) {
  const online = ctx.onlinePlayerIds ? new Set(ctx.onlinePlayerIds) : null;
  const candidates = alivePlayers(draft).filter((player) => draft.secret.roles[player.id] === "VILLAGER" && !player.hasAfkPenalty && !excluded.has(player.id) && (!online || online.has(player.id)));
  if (candidates.length === 0) return;
  const chosen = candidates[Math.floor((ctx.random ?? Math.random)() * candidates.length)]!;
  draft.secret.roles[chosen.id] = role;
  draft.secret.roles[afkId] = "VILLAGER";
  excluded.add(chosen.id);
  draft.secret.notices.push({ playerId: chosen.id, message: `Peranmu telah diperbarui menjadi ${CLASSIC_ROLE_INFO[role].name} karena pemain sebelumnya tidak aktif.` });
  draft.public.log.push({ type: "AFK_PROMOTION", night: draft.public.nightNumber, role });
}

/**
 * Only holders who could act can be late: Mason's turn is information only, diseased Werewolves cannot hunt,
 * a Witch with both potions spent has nothing to do, and an Apprentice Seer waits while a Seer lives.
 */
function turnNeedsAction(draft: ClassicGameState, role: NightRole) {
  return role !== "MASON"
    && !(role === "APPRENTICE_SEER" && seerAlive(draft))
    && !(role === "WEREWOLF" && (draft.secret.werewolvesDiseased || !isHuntingNight(draft)))
    && !(role === "WITCH" && draft.secret.witchHealUsed && draft.secret.witchPoisonUsed);
}

/** Alive holders of the active night role who have not acted yet (none when the turn needs no action). */
function lateHolders(draft: ClassicGameState, role: NightRole) {
  if (!turnNeedsAction(draft, role)) return [];
  const acted = new Set(draft.secret.night.actedPlayerIds);
  return holdersOf(draft, role).filter((player) => !acted.has(player.id));
}

function forceAdvance(draft: ClassicGameState, ctx: ClassicContext) {
  const pub = draft.public;
  switch (pub.phase) {
    case "ROLE_REVEAL": startNight(draft, ctx.now); return;
    case "NIGHT_INTRO": nextNightTurn(draft, ctx.now); return;
    case "NIGHT_TURN": {
      const role = activeNightRole(draft)!;
      // Skipping while the narrator is still calling the role gives the holder no chance to act, so no strike.
      const narratorDone = !pub.actionStartsAt || ctx.now >= Date.parse(pub.actionStartsAt);
      if (narratorDone && turnNeedsAction(draft, role)) {
        const afk = lateHolders(draft, role).map((player) => player.id);
        const excluded = new Set(afk);
        for (const playerId of afk) {
          const deaths = strikeAfk(draft, playerId);
          if (deaths.length === 0) promoteReplacement(draft, playerId, role, ctx, excluded);
        }
        const winner = evaluateWinner(draft);
        if (winner && pub.hunterQueue.length === 0) { endGame(draft, winner); return; }
      }
      nextNightTurn(draft, ctx.now);
      return;
    }
    case "HUNTER_REVENGE": skipHunter(draft, ctx.now); return;
    case "DAY_DISCUSSION": startVoting(draft, ctx.now, false); return;
    case "TIE_DEFENSE": startVoting(draft, ctx.now, true); return;
    case "OPEN_VOTING":
    case "TIE_REVOTE": {
      const voted = new Set(pub.votedPlayerIds);
      for (const player of eligibleVoters(draft).filter((item) => !voted.has(item.id))) strikeAfk(draft, player.id);
      resolveVoting(draft, ctx.now);
      return;
    }
    case "GAME_OVER": fail("Permainan sudah selesai.");
  }
}

function skipHunter(draft: ClassicGameState, now: number) {
  const hunterId = draft.public.hunterQueue.shift();
  if (hunterId) draft.public.log.push({ type: "HUNTER", hunterId, targetId: null, deaths: [] });
  afterDeaths(draft, now, draft.public.resumePhase ?? "DAY_DISCUSSION");
}

// ---------- player actions ----------

function requireLivingTarget(state: ClassicGameState, targetId: string | undefined, actorId: string, allowSelf: boolean) {
  if (!targetId || !isAlive(state, targetId)) fail("Target harus pemain yang masih hidup.");
  if (!allowSelf && targetId === actorId) fail("Kamu tidak dapat memilih dirimu sendiri.");
  return targetId!;
}

function requireNightTurn(state: ClassicGameState, turn: NightRole, actorId: string) {
  if (activeNightRole(state) !== turn) fail("Bukan giliran role ini.");
  if (!isAlive(state, actorId)) fail("Pemain yang tereliminasi tidak dapat beraksi.");
  if (!turnRoles(turn).includes(state.secret.roles[actorId]!)) fail("Role kamu tidak dapat melakukan aksi ini.");
}

export function applyClassicAction(state: ClassicGameState, actor: Actor, action: ClassicAction, ctx: ClassicContext): ClassicGameState {
  const draft = structuredClone(state);
  const pub = draft.public;
  const secret = draft.secret;
  const player = pub.players.find((item) => item.id === actor.playerId);
  if (!player) fail("Kamu tidak memiliki kursi di permainan ini.");
  if (pub.phase === "GAME_OVER") fail("Permainan sudah selesai.");
  const markActed = () => {
    if (!secret.night.actedPlayerIds.includes(actor.playerId)) secret.night.actedPlayerIds.push(actor.playerId);
  };

  switch (action.type) {
    case "ready": {
      if (pub.phase !== "ROLE_REVEAL") fail("Fase pembagian role sudah selesai.");
      if (pub.readyPlayerIds.includes(actor.playerId)) fail("Kamu sudah siap.");
      pub.readyPlayerIds.push(actor.playerId);
      if (alivePlayers(draft).every((item) => pub.readyPlayerIds.includes(item.id))) startNight(draft, ctx.now);
      break;
    }
    case "wolf-target": {
      requireNightTurn(draft, "WEREWOLF", actor.playerId);
      if (!isHuntingNight(draft)) fail("Werewolf belum memangsa di malam pertama; mereka hanya saling mengenal.");
      if (secret.werewolvesDiseased) fail("Kawanan Werewolf sedang tertular penyakit dan tidak dapat berburu malam ini.");
      if (action.targetId !== null) {
        const target = requireLivingTarget(draft, action.targetId, actor.playerId, false);
        if (isPackRole(secret.roles[target]!)) fail("Werewolf tidak dapat memangsa sesama Werewolf.");
      }
      if (action.secondTargetId) {
        if (!isDoubleAttackNight(draft)) fail("Kawanan hanya boleh memilih dua korban setelah Wolf Cub gugur.");
        const second = requireLivingTarget(draft, action.secondTargetId, actor.playerId, false);
        if (isPackRole(secret.roles[second]!)) fail("Werewolf tidak dapat memangsa sesama Werewolf.");
        if (second === action.targetId) fail("Pilih dua korban yang berbeda.");
      }
      if (action.convert) {
        if (secret.roles[actor.playerId] !== "ALPHA_WOLF") fail("Hanya Alpha Wolf yang dapat mengubah korban.");
        if (secret.alphaUsed) fail("Alpha Wolf sudah memakai kemampuan mengubahnya.");
      }
      secret.night.wolfTargets[actor.playerId] = action.targetId;
      if (isDoubleAttackNight(draft)) secret.night.wolfSecondTargets[actor.playerId] = action.secondTargetId ?? null;
      if (secret.roles[actor.playerId] === "ALPHA_WOLF") secret.night.alphaConvert = Boolean(action.convert);
      markActed();
      break;
    }
    case "night-action": {
      const night = secret.night;
      switch (action.actionType) {
        case "DOCTOR_PROTECT": {
          requireNightTurn(draft, "DOCTOR", actor.playerId);
          if (night.doctorTarget) fail("Perlindungan sudah dikunci.");
          const target = requireLivingTarget(draft, action.targetId, actor.playerId, true);
          if (target === secret.doctorLastTarget) fail("Guardian Angel tidak boleh melindungi pemain yang sama dua malam berturut-turut.");
          night.doctorTarget = target;
          break;
        }
        case "SEER_INSPECT": {
          const turn = activeNightRole(draft);
          if (turn !== "SEER" && turn !== "APPRENTICE_SEER") fail("Bukan giliran role ini.");
          requireNightTurn(draft, turn, actor.playerId);
          if (turn === "APPRENTICE_SEER" && seerAlive(draft)) fail("Seer masih hidup; Apprentice Seer belum dapat menerawang.");
          if (night.seerTarget) fail("Seer sudah menerawang malam ini.");
          const target = requireLivingTarget(draft, action.targetId, actor.playerId, false);
          night.seerTarget = target;
          secret.seerResults.push({ seerId: actor.playerId, night: pub.nightNumber, targetId: target, appearsAs: appearsAsWerewolf(secret.roles[target]!) ? "WEREWOLF" : "VILLAGER" });
          break;
        }
        case "SORCERER_INSPECT": {
          requireNightTurn(draft, "SORCERER", actor.playerId);
          if (night.sorcererTarget) fail("Sorcerer sudah menerawang malam ini.");
          const target = requireLivingTarget(draft, action.targetId, actor.playerId, false);
          night.sorcererTarget = target;
          const found = secret.roles[target] === "SEER" || secret.roles[target] === "APPRENTICE_SEER";
          secret.sorcererResults.push({ sorcererId: actor.playerId, night: pub.nightNumber, targetId: target, isSeer: found });
          break;
        }
        case "SPELLCASTER_SILENCE": {
          requireNightTurn(draft, "SPELLCASTER", actor.playerId);
          night.silenceTarget = requireLivingTarget(draft, action.targetId, actor.playerId, false);
          break;
        }
        case "VAMPIRE_BITE": {
          requireNightTurn(draft, "VAMPIRE", actor.playerId);
          night.biteTarget = requireLivingTarget(draft, action.targetId, actor.playerId, false);
          break;
        }
        case "DIRE_PARTNER": {
          requireNightTurn(draft, "DIRE_WOLF", actor.playerId);
          if (secret.direBond) fail("Dire Wolf sudah memilih rekan rahasia.");
          const partner = requireLivingTarget(draft, action.targetId, actor.playerId, false);
          night.direTarget = partner;
          secret.direBond = { direId: actor.playerId, partnerId: partner };
          break;
        }
        case "WITCH_HEAL": {
          requireNightTurn(draft, "WITCH", actor.playerId);
          if (secret.witchHealUsed) fail("Ramuan Penyelamat sudah dipakai.");
          if (!currentWolfVictim(draft)) fail("Tidak ada korban yang dapat diselamatkan malam ini.");
          night.witchHeal = true;
          secret.witchHealUsed = true;
          break;
        }
        case "WITCH_POISON": {
          requireNightTurn(draft, "WITCH", actor.playerId);
          if (secret.witchPoisonUsed) fail("Ramuan Racun sudah dipakai.");
          night.witchPoisonTarget = requireLivingTarget(draft, action.targetId, actor.playerId, false);
          secret.witchPoisonUsed = true;
          break;
        }
        case "SKIP": {
          const role = activeNightRole(draft);
          if (!role || role === "MASON") fail("Tidak ada aksi malam yang dapat dilewati.");
          requireNightTurn(draft, role, actor.playerId);
          if (!night.skippedPlayerIds.includes(actor.playerId)) night.skippedPlayerIds.push(actor.playerId);
          break;
        }
        case "CUPID_LINK": {
          requireNightTurn(draft, "CUPID", actor.playerId);
          if (secret.lovers) fail("Pasangan sudah dikunci.");
          const first = requireLivingTarget(draft, action.targetId, actor.playerId, true);
          const second = requireLivingTarget(draft, action.secondaryTargetId, actor.playerId, true);
          if (first === second) fail("Pilih dua pemain yang berbeda.");
          night.cupidLink = [first, second];
          secret.lovers = [first, second];
          break;
        }
      }
      // Picking something after passing replaces the pass.
      if (action.actionType !== "SKIP") night.skippedPlayerIds = night.skippedPlayerIds.filter((id) => id !== actor.playerId);
      markActed();
      break;
    }
    case "skip-discussion": {
      if (pub.phase !== "DAY_DISCUSSION") fail("Diskusi tidak sedang berlangsung.");
      if (!player!.alive) fail("Pemain yang tereliminasi tidak dapat memilih.");
      if (!pub.skipDiscussionIds.includes(actor.playerId)) pub.skipDiscussionIds.push(actor.playerId);
      markActed();
      if (pub.skipDiscussionIds.filter((id) => isAlive(draft, id)).length * 2 > alivePlayers(draft).length) startVoting(draft, ctx.now, false);
      break;
    }
    case "vote": {
      if (pub.phase !== "OPEN_VOTING" && pub.phase !== "TIE_REVOTE") fail("Voting tidak sedang berlangsung.");
      if (!player!.alive) fail("Pemain yang tereliminasi tidak dapat memilih.");
      if (!player!.canVote) fail("Hak voting kamu dicabut untuk putaran ini karena AFK.");
      if (action.targetId !== null) {
        const target = requireLivingTarget(draft, action.targetId, actor.playerId, false);
        if (pub.phase === "TIE_REVOTE" && !pub.tiedPlayerIds.includes(target)) fail("Voting ulang hanya untuk kandidat yang seri.");
      }
      secret.votes[actor.playerId] = action.targetId;
      if (!pub.votedPlayerIds.includes(actor.playerId)) pub.votedPlayerIds.push(actor.playerId);
      markActed();
      if (eligibleVoters(draft).every((item) => pub.votedPlayerIds.includes(item.id))) resolveVoting(draft, ctx.now);
      break;
    }
    case "hunter-shot": {
      if (pub.phase !== "HUNTER_REVENGE" || pub.hunterQueue[0] !== actor.playerId) fail("Bukan giliran Hunter menembak.");
      const target = requireLivingTarget(draft, action.targetId, actor.playerId, false);
      pub.hunterQueue.shift();
      const deaths = applyDeaths(draft, [{ playerId: target, reason: "HUNTER" }]);
      pub.log.push({ type: "HUNTER", hunterId: actor.playerId, targetId: target, deaths });
      afterDeaths(draft, ctx.now, pub.resumePhase ?? "DAY_DISCUSSION");
      break;
    }
    case "second-vote": {
      if (pub.phase !== "OPEN_VOTING") fail("Suara ganda hanya dapat dipakai saat voting pertama hari ini.");
      if (!player!.alive || secret.roles[actor.playerId] !== "TROUBLEMAKER") fail("Hanya Troublemaker yang masih hidup yang dapat memakai suara ganda.");
      if (secret.troublemakerUsed) fail("Troublemaker sudah memakai suara gandanya.");
      secret.troublemakerUsed = true;
      pub.secondVoteQueued = true;
      break;
    }
    case "force-advance": {
      if (!actor.isHost) fail("Hanya host yang dapat memaksa lanjut.");
      forceAdvance(draft, ctx);
      break;
    }
  }
  return draft;
}

/** Server-time housekeeping. Returns null when no deadline has passed. */
export function advanceClassic(state: ClassicGameState, now: number): ClassicGameState | null {
  const base = state.public.phaseDeadlineAt ? Date.parse(state.public.phaseDeadlineAt) : Number.NaN;
  // A turn in overtime ends at its own, later moment; the shared deadline stays what every player saw.
  const deadline = state.public.overtimeEndsAt ? Date.parse(state.public.overtimeEndsAt) : base;
  if (!Number.isFinite(deadline) || now < deadline) return null;
  const draft = structuredClone(state);
  switch (draft.public.phase) {
    case "NIGHT_INTRO": nextNightTurn(draft, now); break;
    case "NIGHT_TURN": {
      // A holder who has not acted gets one extra window instead of being skipped silently. It starts where the
      // shared countdown ended (even if this check came late) and is not shown to anyone but the holder.
      const role = activeNightRole(draft)!;
      const overtimeEnds = Date.parse(draft.public.phaseDeadlineAt!) + OVERTIME_SECONDS * 1000;
      if (!draft.public.overtimeEndsAt && lateHolders(draft, role).length > 0 && now < overtimeEnds) {
        draft.public.overtimeEndsAt = new Date(overtimeEnds).toISOString();
      } else nextNightTurn(draft, now);
      break;
    }
    case "HUNTER_REVENGE": skipHunter(draft, now); break;
    case "DAY_DISCUSSION": startVoting(draft, now, false); break;
    case "TIE_DEFENSE": startVoting(draft, now, true); break;
    case "OPEN_VOTING":
    case "TIE_REVOTE": resolveVoting(draft, now); break;
    default: return null;
  }
  return draft;
}
