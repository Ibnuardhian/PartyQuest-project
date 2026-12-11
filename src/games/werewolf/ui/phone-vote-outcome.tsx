import type { WerewolfSnapshot } from "@/games/werewolf/ui/labels";

type NameOf = (id: string | null | undefined) => string;

/** The vote has just resolved; without a paired TV, announce its public outcome on every phone. */
export function phoneVoteOutcome(view: WerewolfSnapshot, nameOf: NameOf) {
  if (view.tvConnected || (view.public.phase !== "NIGHT_INTRO" && view.public.phase !== "HUNTER_REVENGE")) return null;
  const execution = [...view.public.log].reverse().find((entry) => entry.type === "EXECUTION" && entry.day === view.public.dayNumber);
  if (!execution || execution.type !== "EXECUTION") return null;
  return execution.playerId
    ? `${nameOf(execution.playerId)} dieliminasi lewat voting.`
    : "Tidak ada pemain yang dieliminasi lewat voting.";
}

export function PhoneVoteOutcome({ view, nameOf }: { view: WerewolfSnapshot; nameOf: NameOf }) {
  const outcome = phoneVoteOutcome(view, nameOf);
  if (!outcome) return null;
  return <p className="ww-result ww-phone-vote-outcome" role="status">Hasil voting hari {view.public.dayNumber}: {outcome}</p>;
}
