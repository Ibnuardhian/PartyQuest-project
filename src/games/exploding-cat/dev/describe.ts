import type { LogEvent } from "@/games/exploding-cat/engine/engine";
import { describeEvent } from "@/games/exploding-cat/log";

type Logged = { log: LogEvent[]; names: Record<string, string> } | null;

/** The bench's log panel: the lines this step added to the public log. */
export function describeStep(previous: unknown, next: unknown): string[] {
  const seen = (previous as Logged)?.log.at(-1)?.seq ?? 0;
  const { log, names } = next as NonNullable<Logged>;
  return log.filter((event) => event.seq > seen).map((event) => describeEvent(event, (id) => names[id] ?? id));
}
