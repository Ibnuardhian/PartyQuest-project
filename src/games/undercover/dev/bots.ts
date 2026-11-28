import type { DevBotMove, DevBots } from "@/dev/adapter-sandbox";
import { DEV_HOST_ID } from "@/dev/adapter-sandbox";
import type { PublicState } from "@/games/undercover/contract";

/**
 * Stand-in Undercover players for the dev sandbox. The moves are simple on purpose (the rules reject repeats and
 * out-of-turn moves, which the sandbox ignores): everyone confirms their word, the host ends the clue window and
 * the discussion, everyone votes for a random living player, and a knocked-out Mr. White guesses wrong.
 */
export const undercoverBots: DevBots = (sandbox, { exceptId }) => {
  const state = sandbox.publicState as unknown as PublicState;
  const members = sandbox.members.map((member) => member.userId).filter((id) => id !== exceptId);
  const alive = state.players.filter((player) => player.alive);
  const moves: DevBotMove[] = [];
  // A repeatable scatter, so votes differ per voter and per step (a fixed pattern would tie forever).
  const pick = <T,>(items: readonly T[], seed: number) => items[Math.floor((Math.abs(Math.sin(sandbox.version * 12.9898 + seed * 78.233)) * 43758.5453) % 1 * items.length)];
  switch (state.phase) {
    case "reveal":
      for (const userId of members) moves.push({ userId, intent: { type: "confirm-reveal" } });
      break;
    case "clue":
      if (members.includes(DEV_HOST_ID)) moves.push({ userId: DEV_HOST_ID, intent: { type: "end-clue" } });
      break;
    case "discussion":
      if (members.includes(DEV_HOST_ID)) moves.push({ userId: DEV_HOST_ID, intent: { type: "finish-discussion" } });
      break;
    case "voting":
    case "revote": {
      const targets = alive.filter((player) => state.phase === "voting" || state.tiedPlayerIds.includes(player.id));
      alive.forEach((voter, index) => {
        const choices = targets.filter((target) => target.id !== voter.id);
        const target = pick(choices, index + 1);
        if (members.includes(voter.id) && target) moves.push({ userId: voter.id, intent: { type: "cast-vote", targetPlayerId: target.id } });
      });
      break;
    }
    case "mr-white-guess":
      if (state.eliminatedPlayerId && members.includes(state.eliminatedPlayerId)) moves.push({ userId: state.eliminatedPlayerId, intent: { type: "guess-civilian-word", guess: "tebakan dev" } });
      break;
    default:
      break;
  }
  return moves;
};
