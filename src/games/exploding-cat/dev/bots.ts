import type { DevBots } from "@/dev/adapter-sandbox";
import { chooseBotMove } from "@/games/exploding-cat/bot";
import type { ExplodingCatView } from "@/games/exploding-cat/contract";

/** Stand-ins for `/dev`: the Online Room bot on every seat, each looking only at that seat's view. */
export const explodingCatBots: DevBots = (sandbox, { exceptId }) => {
  const stored = { publicState: sandbox.publicState, secretState: sandbox.secretState, settings: sandbox.settings };
  return sandbox.members.flatMap(({ userId }) => {
    if (userId === exceptId) return [];
    const view = sandbox.game.view(stored, { userId, isHost: false }) as ExplodingCatView | null;
    const alive = view?.public.players.find((player) => player.id === userId)?.alive;
    const move = view && alive ? chooseBotMove(view) : null;
    return move ? [{ userId, intent: { ...move, actionId: `dev-${sandbox.version}` } }] : [];
  });
};
