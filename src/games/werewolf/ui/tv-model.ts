import type { ClassicRole } from "@/games/werewolf/contract";
import { CLASSIC_ROLE_INFO } from "@/games/werewolf/roles";
import type { WerewolfView } from "@/games/werewolf/ui/labels";

/**
 * What the shared TV screen derives from the public view: its day/night theme, who died when (fresh casualties
 * versus earlier ones), the game history, and the faction colour of a role. Pure, so it is unit-tested.
 */
type PublicView = WerewolfView["public"];
type LogEntry = PublicView["log"][number];

export type TvTheme = "day" | "night";

const DAY_PHASES: ReadonlySet<string> = new Set(["DAY_DISCUSSION", "OPEN_VOTING", "TIE_DEFENSE", "TIE_REVOTE", "HUNTER_REVENGE"]);

/** Daylight while the village talks and votes; moonlit for the lobby, role reveal, the night, and the end screen. */
export function tvTheme(view: PublicView | null): TvTheme {
  return view && DAY_PHASES.has(view.phase) ? "day" : "night";
}

export type DeathState = "alive" | "fresh" | "earlier";
export interface DeathInfo { state: DeathState; /** Short status, e.g. "Tewas · Semalam", "Dieksekusi · Hari ini", "Gugur †". */ label: string; /** How they died with the night/day, for the end screen, e.g. "Tewas · Malam 2". */ detail: string }

/** Index where "right now" begins: the last dawn while it is day, the last execution while it is night. */
function freshFrom(view: PublicView): number {
  const wanted = tvTheme(view) === "day" ? "DAWN" : "EXECUTION";
  for (let index = view.log.length - 1; index >= 0; index -= 1) if (view.log[index]!.type === wanted) return index;
  return view.log.length;
}

function causeOf(entry: LogEntry, playerId: string, fresh: boolean): { label: string; detail: string } | null {
  switch (entry.type) {
    case "DAWN": return entry.deadPlayerIds.includes(playerId) ? { label: fresh ? "Tewas · Semalam" : "Gugur †", detail: `Tewas · Malam ${entry.night}` } : null;
    case "EXECUTION": return entry.playerId === playerId ? { label: fresh ? "Dieksekusi · Hari ini" : "Gugur †", detail: "Dieksekusi" } : null;
    case "HUNTER": return entry.deadPlayerIds.includes(playerId) && entry.targetId === playerId ? { label: fresh ? "Ditembak Pemburu" : "Gugur †", detail: "Ditembak Pemburu" } : null;
    case "AFK_ELIM": return entry.deadPlayerIds.includes(playerId) ? { label: fresh ? "Gugur · AFK" : "Gugur †", detail: "Keluar (AFK)" } : null;
    case "PRINCE": return null;
  }
}

/** Death state and wording for every player, from the public log (no roles needed). */
export function deathInfo(view: PublicView): Record<string, DeathInfo> {
  const from = freshFrom(view);
  const result: Record<string, DeathInfo> = {};
  for (const player of view.players) {
    if (player.alive) { result[player.id] = { state: "alive", label: "Hidup", detail: "" }; continue; }
    let found: { label: string; detail: string; fresh: boolean } | null = null;
    // The entry that actually killed them: a hunter's victim also appears in a later DAWN/EXECUTION chain, so the first match in order wins.
    view.log.forEach((entry, index) => {
      if (found) return;
      const cause = causeOf(entry, player.id, index >= from && view.phase !== "GAME_OVER");
      if (cause) found = { ...cause, fresh: index >= from && view.phase !== "GAME_OVER" };
    });
    const hit = found as { label: string; detail: string; fresh: boolean } | null;
    result[player.id] = hit
      ? { state: hit.fresh ? "fresh" : "earlier", label: hit.label, detail: hit.detail }
      : { state: "earlier", label: "Gugur †", detail: "Gugur" };
  }
  return result;
}

export interface TimelineItem { icon: "moon" | "sun"; title: string; text: string }

/** The game so far as a chronological list: nights with the moon, days with the sun. */
export function timeline(view: PublicView): TimelineItem[] {
  const name = (id: string | null) => view.players.find((player) => player.id === id)?.name ?? "—";
  const names = (ids: string[]) => ids.map(name).join(", ");
  return view.log.flatMap((entry): TimelineItem[] => {
    switch (entry.type) {
      case "DAWN": return [{ icon: "moon", title: `Malam ${entry.night}`, text: entry.deadPlayerIds.length ? `${names(entry.deadPlayerIds)} ditemukan tewas.` : "Malam berlalu damai, tidak ada korban." }];
      case "EXECUTION": return [{ icon: "sun", title: `Hari ${entry.day}`, text: entry.playerId ? `${name(entry.playerId)} dieksekusi oleh warga.` : "Voting berakhir tanpa eksekusi." }];
      case "HUNTER": return [{ icon: "sun", title: "Pemburu", text: entry.targetId ? `Pemburu menembak ${name(entry.targetId)}.` : "Pemburu tidak menembak siapa pun." }];
      case "AFK_ELIM": return [{ icon: "sun", title: "AFK", text: `${name(entry.playerId)} gugur karena tidak aktif.` }];
      case "PRINCE": return [{ icon: "sun", title: `Hari ${entry.day}`, text: `${name(entry.playerId)} ternyata Pangeran dan selamat dari eksekusi.` }];
    }
  });
}

/** Night 1 can only have a wolf victim if the host turned on "Werewolf memangsa malam 1"; without it, a
    peaceful night 1 is the designed default, not news, so the TV should not narrate it as a notable event.
    A death from some other source (Witch poison, AFK) on that same night is still real news and keeps its banner. */
export function isDesignedPeacefulFirstNight(view: PublicView, dawn: { night: number; deadPlayerIds: string[] }): boolean {
  return dawn.night === 1 && dawn.deadPlayerIds.length === 0 && !view.firstNightKill;
}

export type Faction = "good" | "evil" | "neutral";

/** Colour family of a role: Warga (cyan/emerald), Jahat (rose), Netral (amber). */
export function factionOf(role: ClassicRole): Faction {
  const alignment = CLASSIC_ROLE_INFO[role].alignment;
  return alignment === "VILLAGER" ? "good" : alignment === "WEREWOLF" ? "evil" : "neutral";
}

export const FACTION_LABEL: Record<Faction, string> = { good: "Warga", evil: "Jahat", neutral: "Netral" };

/** Which side the winning faction belongs to, for the hero banner colour. */
export function winnerTone(faction: string): Faction {
  return faction === "VILLAGER" || faction === "LOVERS" ? "good" : faction === "WEREWOLF" || faction === "LONE_WOLF" ? "evil" : "neutral";
}
