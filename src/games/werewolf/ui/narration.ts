import type { ClassicPhase, NightRole } from "@/games/werewolf/contract";
import { classicVoice, type VoiceLine } from "@/games/werewolf/voice/templates";
import type { WerewolfView } from "@/games/werewolf/ui/labels";

/**
 * Decides what the narrator says when the public state moves from `prev` to `next`.
 * Pure, so it is unit-tested; the hook only plays the returned lines.
 * Daytime announcements name players; night turns name roles only.
 */
type PublicView = WerewolfView["public"];

export interface NarrationKey { phase: ClassicPhase; night: number; day: number; role: NightRole | null; /** The Troublemaker has called a second vote today. */ secondVote: boolean }

export function narrationKey(view: PublicView): NarrationKey {
  return { phase: view.phase, night: view.nightNumber, day: view.dayNumber, role: view.activeNightRole, secondVote: view.secondVoteQueued };
}

function sameKey(a: NarrationKey, b: NarrationKey) {
  return a.phase === b.phase && a.night === b.night && a.day === b.day && a.role === b.role && a.secondVote === b.secondVote;
}

export function narrationLines(prev: NarrationKey | null, next: PublicView, random: () => number = Math.random): VoiceLine[] {
  const key = narrationKey(next);
  if (prev && sameKey(prev, key)) return [];
  // Inside the same voting phase, the Troublemaker just called a second vote: announce it (without naming anyone).
  if (prev && key.secondVote && !prev.secondVote && prev.phase === key.phase && key.phase === "OPEN_VOTING") return [classicVoice.troublemakerDouble()];
  const lines: VoiceLine[] = [];
  const nameOf = (id: string | null) => next.players.find((player) => player.id === id)?.name ?? "";
  const lastLog = next.log.at(-1);
  const fromNight = prev?.phase === "NIGHT_TURN" || prev?.phase === "NIGHT_INTRO";
  // A first night without attacks has no outcome to announce: the day just opens.
  const quietNight = !next.canHunt;
  const dawnEntry = () => [...next.log].reverse().find((entry) => entry.type === "DAWN");
  const dawnLine = () => {
    const dawn = [...next.log].reverse().find((entry) => entry.type === "DAWN");
    const victimCount = dawn && dawn.type === "DAWN" ? dawn.deadPlayerIds.length : 0;
    // Static, nameless variants: the dead are shown on screen, and the line never says whether the Guardian Angel lives.
    return classicVoice.morning(victimCount, (next.composition.DOCTOR ?? 0) > 0, random);
  };
  /** The morning announcement, plus the double-grief line when a lover followed one of the night's dead. */
  const dawnLines = (): VoiceLine[] => {
    const dawn = dawnEntry();
    return [dawnLine(), ...(dawn && dawn.type === "DAWN" && dawn.heartbreak ? [classicVoice.loversMorning()] : [])];
  };

  // A vote just resolved (left OPEN_VOTING / TIE_REVOTE without another tie).
  if (prev && (prev.phase === "OPEN_VOTING" || prev.phase === "TIE_REVOTE") && key.phase !== "TIE_DEFENSE" && lastLog?.type === "EXECUTION") {
    lines.push(lastLog.playerId ? classicVoice.execution(nameOf(lastLog.playerId)) : classicVoice.noExecution());
    // A lover was executed and the partner fell with them.
    if (lastLog.heartbreak) lines.push(classicVoice.loversDayVote());
  }
  // A Prince survived the vote: announce who he is before the night opens.
  if (prev && (prev.phase === "OPEN_VOTING" || prev.phase === "TIE_REVOTE") && key.phase !== "TIE_DEFENSE" && lastLog?.type === "PRINCE") lines.push(classicVoice.princeReveal(nameOf(lastLog.playerId)));
  // The Hunter just fired: announce the shot before whatever comes next (the morning/night opening).
  if (prev?.phase === "HUNTER_REVENGE" && key.phase !== "HUNTER_REVENGE" && lastLog?.type === "HUNTER" && lastLog.targetId) {
    lines.push(classicVoice.hunterFire(random));
    // The shot killed a lover: their partner follows.
    if (lastLog.heartbreak) lines.push(classicVoice.loversHeartbreak(random));
  }
  switch (key.phase) {
    case "NIGHT_INTRO":
      lines.push(classicVoice.nightIntro());
      break;
    case "NIGHT_TURN":
      // A turn that ran into overtime is not announced as over: its holder already watched the time run out.
      if (prev?.phase === "NIGHT_TURN" && prev.role && !next.previousTurnLate) lines.push(classicVoice.turnEnd());
      // On a first night without attacks the Werewolves only meet, so they get the meeting call instead of the hunting one.
      if (key.role) lines.push(key.role === "WEREWOLF" && !next.canHunt ? classicVoice.werewolfMeeting() : classicVoice.turnStart(key.role));
      break;
    case "HUNTER_REVENGE":
      // A Hunter killed overnight: announce the dawn first, then the shot.
      if (fromNight) lines.push(...dawnLines());
      if (next.hunterId) lines.push(classicVoice.hunter(nameOf(next.hunterId)));
      break;
    case "DAY_DISCUSSION":
      if (fromNight && !quietNight) lines.push(...dawnLines());
      lines.push(classicVoice.dayStart());
      break;
    case "OPEN_VOTING":
      lines.push(classicVoice.votingStart());
      break;
    case "TIE_DEFENSE":
      lines.push(classicVoice.voteTie());
      break;
    case "GAME_OVER":
      if (next.winner) lines.push(classicVoice.win(next.winner.faction));
      break;
    default:
      break;
  }
  return lines;
}
