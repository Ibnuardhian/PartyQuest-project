import type { ClassicRole, OnuwRole, WinnerFaction } from "@/games/werewolf/contract";
import pack from "@/games/werewolf/voice/voice-pack.json";

/**
 * Werewolf narrator lines.
 * - Static lines come from the voice pack (werewolf-tts-voice-pack.zip): 41 MP3 files generated
 *   once with Microsoft Edge Neural TTS (scripts/generate-werewolf-voice.mjs) and served from public/.
 * - Four daytime announcements name the players involved. They are rendered on demand by the
 *   server's Microsoft Edge TTS route; the pack's generic clip is the fallback.
 * Night turns name roles only: naming the player would reveal who holds the role.
 */

/** A line to speak: a static clip, or dynamic text with an optional static fallback clip. */
export interface VoiceLine { text: string; clip?: string; fallbackClip?: string }

type PackItem = (typeof pack.items)[number];
const PACK = new Map<string, PackItem>(pack.items.map((item) => [item.key, item]));

export type VoicePresetId = keyof typeof pack.presets;
export const VOICE_PRESETS = pack.presets as Record<VoicePresetId, { label: string; rate: string; pitch: string }>;
export const ACTIVE_PRESET = pack.activePreset as VoicePresetId;
export const VOICE_PACK = {
  voice: pack.voice,
  preset: ACTIVE_PRESET,
  ...VOICE_PRESETS[ACTIVE_PRESET],
  dramaticEffects: pack.dramaticEffects,
  bilingual: { strategy: pack.bilingual.strategy, englishVoice: pack.bilingual.englishVoice, multilingualVoice: pack.bilingual.multilingualVoice, sampleKeys: pack.bilingual.sampleKeys },
  items: pack.items,
};

export function isVoicePreset(value: unknown): value is VoicePresetId {
  return typeof value === "string" && Object.hasOwn(VOICE_PRESETS, value);
}

const PACK_TEXTS = new Set(pack.items.map((item) => item.text));
/** True for the exact text of a static voice-pack line. */
export function isPackText(text: string) {
  return PACK_TEXTS.has(text);
}

export function packLine(key: string): VoiceLine {
  const item = PACK.get(key);
  if (!item) throw new Error(`Baris suara "${key}" tidak ada di voice pack.`);
  return { text: item.text, clip: item.file };
}

/**
 * Daytime announcements that name players (subtitle wording from the voice pack spec).
 * `elevenlabs` adds emotion tags ([sad], [sighs], ...) for ElevenLabs v3/v4; Microsoft uses `template`.
 */
export const NAME_LINES = {
  DAWN_SINGLE_KILL: {
    template: "Pagi telah tiba! Warga desa terbangun dengan kabar duka... {victimName} ditemukan tewas semalam.",
    elevenlabs: "[sad] Pagi telah tiba... [sighs] Warga desa terbangun dengan kabar duka... {victimName} ditemukan tewas semalam.",
    fallback: "CLASSIC_DAWN_SINGLE_KILL",
  },
  DAWN_MULTI_KILL: {
    template: "Pagi telah tiba! Tragedi berdarah terjadi semalam... {victimList} ditemukan tewas!",
    elevenlabs: "[sad] Pagi telah tiba... [crying] Tragedi berdarah terjadi semalam... {victimList} ditemukan tewas!",
    fallback: "CLASSIC_DAWN_MULTI_KILL",
  },
  HUNTER_REVENGE: {
    template: "Sang Pemburu, {hunterName}, gugur, namun ia sempat menarik pelatuk senjatanya! {hunterName}... pilih satu targetmu di layar sekarang!",
    elevenlabs: "[dramatic] Sang Pemburu, {hunterName}, gugur, namun ia sempat menarik pelatuk senjatanya! {hunterName}... pilih satu targetmu di layar sekarang!",
    fallback: "CLASSIC_HUNTER_REVENGE",
  },
  EXECUTION_RESULT: {
    template: "Warga desa telah memutuskan... {executedName} dieksekusi hari ini!",
    elevenlabs: "[solemn] Warga desa telah memutuskan... {executedName} dieksekusi hari ini!",
    fallback: "CLASSIC_EXECUTION_RESULT",
  },
  PRINCE_REVEAL: {
    template: "Tunggu! {princeName} ternyata seorang Pangeran... eksekusi dibatalkan!",
    elevenlabs: "[gasps] Tunggu! {princeName} ternyata seorang Pangeran... eksekusi dibatalkan!",
    fallback: "CLASSIC_PRINCE_REVEAL",
  },
  TROUBLEMAKER_DOUBLE: {
    template: "Sang Troublemaker, {troublemakerName}, memakai suara gandanya... satu suara tambahan dihitung hari ini!",
    elevenlabs: "[dramatic] Sang Troublemaker, {troublemakerName}, memakai suara gandanya... satu suara tambahan dihitung hari ini!",
    fallback: "CLASSIC_TROUBLEMAKER_DOUBLE",
  },
  SPELL_SILENCE: {
    template: "Sebuah mantra jatuh semalam... {silencedName} dibungkam dan tidak boleh bicara hari ini.",
    elevenlabs: "[ominous] Sebuah mantra jatuh semalam... {silencedName} dibungkam dan tidak boleh bicara hari ini.",
    fallback: "CLASSIC_SPELL_SILENCE",
  },
  VAMPIRE_DOOM: {
    template: "Gigitan vampir meninggalkan tanda semalam... {doomedName} akan binasa pada voting berikutnya.",
    elevenlabs: "[ominous] Gigitan vampir meninggalkan tanda semalam... {doomedName} akan binasa pada voting berikutnya.",
    fallback: "CLASSIC_VAMPIRE_DOOM",
  },
} as const;

/** Only ElevenLabs v3/v4 understand audio tags; other models would read them aloud. */
export function supportsAudioTags(modelId: string) {
  return /^eleven_v[34]\b/.test(modelId);
}

export function stripAudioTags(text: string) {
  return text.replace(/\[[^\]]{1,40}\]\s*/g, "").trim();
}

const PACK_EMOTIONAL = new Map(pack.items.flatMap((item) => "elevenlabsText" in item && typeof item.elevenlabsText === "string" ? [[item.text, item.elevenlabsText] as const] : []));

/**
 * The ElevenLabs version of a validated narrator line: the emotional pack text, or the named
 * template's emotional wording with the same player names. Unknown text is returned unchanged.
 */
export function elevenLabsText(text: string): string {
  const packed = PACK_EMOTIONAL.get(text);
  if (packed) return packed;
  for (const line of Object.values(NAME_LINES)) {
    const names: string[] = [];
    const pattern = line.template.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\\\{(\w+)\\\}/g, (_, name: string) => { names.push(name); return "(.+?)"; });
    const match = new RegExp(`^${pattern}$`, "u").exec(text);
    if (!match) continue;
    const values = new Map(names.map((name, index) => [name, match[index + 1]!]));
    return line.elevenlabs.replace(/\{(\w+)\}/g, (_, name: string) => values.get(name) ?? "");
  }
  return text;
}
export type NameLineKey = keyof typeof NAME_LINES;

export const NAME_VARIABLES = ["victimName", "victimList", "hunterName", "executedName", "princeName", "troublemakerName", "silencedName", "doomedName"] as const;
export type TemplateVars = Partial<Record<(typeof NAME_VARIABLES)[number], string>>;

/** Fills {placeholders}; throws if one is missing or not allowed, so a broken line is never spoken. */
export function renderLine(template: string, vars: TemplateVars = {}) {
  return template.replace(/\{(\w+)\}/g, (_, name: string) => {
    if (!(NAME_VARIABLES as readonly string[]).includes(name)) throw new Error(`Variabel suara "${name}" tidak diizinkan.`);
    const value = vars[name as keyof TemplateVars];
    if (!value) throw new Error(`Variabel suara "${name}" belum diisi.`);
    return value;
  });
}

export function nameLine(key: NameLineKey, vars: TemplateVars): VoiceLine {
  const line = NAME_LINES[key];
  return { text: renderLine(line.template, vars), fallbackClip: packLine(line.fallback).clip };
}

/** Joins names the way Indonesian speech does: "A, B, dan C". */
export function joinNames(names: readonly string[]) {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")}, dan ${names.at(-1)}`;
}

// ---------- Classic ----------

const TURN_KEYS: Partial<Record<ClassicRole, string>> = {
  CUPID: "CLASSIC_TURN_CUPID", MASON: "CLASSIC_TURN_MASON", WEREWOLF: "CLASSIC_TURN_WEREWOLF",
  DOCTOR: "CLASSIC_TURN_DOCTOR", SEER: "CLASSIC_TURN_SEER", WITCH: "CLASSIC_TURN_WITCH",
  SPELLCASTER: "CLASSIC_TURN_SPELLCASTER", VAMPIRE: "CLASSIC_TURN_VAMPIRE", APPRENTICE_SEER: "CLASSIC_TURN_APPRENTICE_SEER",
  SORCERER: "CLASSIC_TURN_SORCERER", DIRE_WOLF: "CLASSIC_TURN_DIRE_WOLF",
};
const WIN_KEYS: Record<WinnerFaction, string> = {
  VILLAGER: "CLASSIC_WIN_VILLAGER", WEREWOLF: "CLASSIC_WIN_WEREWOLF", TANNER: "CLASSIC_WIN_TANNER", LOVERS: "CLASSIC_WIN_LOVERS", LONE_WOLF: "CLASSIC_WIN_LONE_WOLF", VAMPIRE: "CLASSIC_WIN_VAMPIRE",
};

/**
 * The two morning announcements for a night's outcome. They never name anyone and, when the Guardian Angel is in
 * the room at all (alive or already dead), the dead-victim versions mention the Guardian, so the line never reveals
 * whether the Guardian is still alive. Zero victims: safe; one: single; two or more: several.
 */
export function morningKeys(victimCount: number, guardianInRoom: boolean): readonly [string, string] {
  if (victimCount <= 0) return ["CLASSIC_MORNING_SAFE_01", "CLASSIC_MORNING_SAFE_02"];
  const kind = victimCount === 1 ? "1DEAD" : "MULTIDEAD";
  const who = guardianInRoom ? "GA" : "STD";
  return [`CLASSIC_MORNING_${kind}_${who}_01`, `CLASSIC_MORNING_${kind}_${who}_02`];
}

const HUNTER_FIRE_KEYS = ["CLASSIC_HUNTER_FIRE_01", "CLASSIC_HUNTER_FIRE_02", "CLASSIC_HUNTER_FIRE_03"] as const;

const LOVERS_HEARTBREAK_KEYS = ["CLASSIC_LOVERS_HEARTBREAK_01", "CLASSIC_LOVERS_HEARTBREAK_02"] as const;

export const classicVoice = {
  /** The Troublemaker called a second vote (static, nameless clip). */
  troublemakerDouble: () => packLine("CLASSIC_TROUBLEMAKER_DOUBLE"),
  /** Right after the morning announcement, when one of last night's dead was a lover and the partner followed. */
  loversMorning: () => packLine("CLASSIC_LOVERS_MORNING_01"),
  /** A lover was executed by the vote and the partner fell with them. */
  loversDayVote: () => packLine("CLASSIC_LOVERS_DAY_VOTE_01"),
  /** A lover's partner died of heartbreak after some other death (e.g. the Hunter's shot); two variants. */
  loversHeartbreak: (random: () => number = Math.random): VoiceLine => packLine(LOVERS_HEARTBREAK_KEYS[random() < 0.5 ? 0 : 1]),
  /** A Prince survived the vote and is revealed (named line, with the static clip as its fallback). */
  princeReveal: (princeName: string) => nameLine("PRINCE_REVEAL", { princeName }),
  /** The Hunter's shot has been fired (three dramatic variants, picked at random). */
  hunterFire: (random: () => number = Math.random): VoiceLine => packLine(HUNTER_FIRE_KEYS[Math.min(HUNTER_FIRE_KEYS.length - 1, Math.floor(random() * HUNTER_FIRE_KEYS.length))]!),
  hunterFireVariants: (): VoiceLine[] => HUNTER_FIRE_KEYS.map((key) => packLine(key)),
  /** Both morning variants for an outcome (used to size the wait before the discussion clock). */
  morningVariants: (victimCount: number, guardianInRoom: boolean): VoiceLine[] => morningKeys(victimCount, guardianInRoom).map((key) => packLine(key)),
  /** One morning announcement, picked at random between the two variants. */
  morning: (victimCount: number, guardianInRoom: boolean, random: () => number = Math.random): VoiceLine => packLine(morningKeys(victimCount, guardianInRoom)[random() < 0.5 ? 0 : 1]),
  nightIntro: () => packLine("CLASSIC_NIGHT_INTRO"),
  /** Night 1 without attacks: the pack only meets (spoken instead of the hunting call). */
  werewolfMeeting: () => packLine("CLASSIC_TURN_WEREWOLF_MEET"),
  turnStart: (role: ClassicRole) => packLine(TURN_KEYS[role] ?? "CLASSIC_TURN_END"),
  turnEnd: () => packLine("CLASSIC_TURN_END"),
  dawnNoKill: () => packLine("CLASSIC_DAWN_NO_KILL"),
  dawnKills: (victims: readonly string[]): VoiceLine => victims.length === 1
    ? nameLine("DAWN_SINGLE_KILL", { victimName: victims[0]! })
    : nameLine("DAWN_MULTI_KILL", { victimList: joinNames(victims) }),
  hunter: (hunterName: string) => nameLine("HUNTER_REVENGE", { hunterName }),
  dayStart: () => packLine("CLASSIC_DAY_DISCUSSION_START"),
  dayOneMinuteLeft: () => packLine("CLASSIC_DAY_ONE_MINUTE_LEFT"),
  votingStart: () => packLine("CLASSIC_VOTING_START"),
  voteTie: () => packLine("CLASSIC_VOTING_TIE"),
  execution: (executedName: string) => nameLine("EXECUTION_RESULT", { executedName }),
  noExecution: () => packLine("CLASSIC_EXECUTION_NONE"),
  win: (faction: WinnerFaction) => packLine(WIN_KEYS[faction]),
};

// ---------- ONUW (voice-only night; open -> countdown -> close) ----------

export const onuwVoice = {
  intro: () => packLine("ONUW_ONUW_INTRO"),
  open: (role: OnuwRole) => packLine(`ONUW_${role}_OPEN`),
  close: (role: OnuwRole) => packLine(`ONUW_${role}_CLOSE`),
  dayStart: () => packLine("ONUW_ONUW_DAY_START"),
  voteCountdown: () => packLine("ONUW_ONUW_VOTE_COUNTDOWN"),
};
