"use client";

import { useEffect, useState } from "react";
import { CARDS, PROFILE_IDS, type ProfileId } from "@/games/exploding-cat/cards";
import { DEFAULT_SETTINGS, type ExplodingCatSettings } from "@/games/exploding-cat/contract";
import { CUSTOM_CARDS, CUSTOM_MAX_HAND, customFrom, customProblem, customRecipe, dealsDefuse, deckSize, RECIPE_BOX, RECIPE_IDS, recipeCopies, recipeFor, RECIPES, type CustomDeck, type Recipe, type RecipeChoice } from "@/games/exploding-cat/recipes";
import { barkingProblem, implodingProblem, inDeck, maxPlayersFor, minPlayersFor, NOPE_SECONDS, streakingProblem, zombieProblem } from "@/games/exploding-cat/rules";
import type { RoomSettingsEditorProps } from "@/games/types";

const PROFILE_LABEL: Record<ProfileId, string> = { original: "Original", "party-pack": "Party Pack", "good-vs-evil": "Good vs Evil", recipes: "Recipes for Disaster" };
const TURN_SECONDS = [20, 30, 45, 60, 90, 0];
const turnLabel = (seconds: number) => (seconds === 0 ? "Tanpa batas (pemula)" : `${seconds} detik`);
/** What sets each edition apart from the basic deck (card counts: docs/TASKS.md). */
export const PROFILE_NOTE: Record<ProfileId, string> = {
  original: "Dek dasar 56 kartu. Edisi lain dibandingkan dengan dek ini.",
  "party-pack": "120 kartu untuk sampai 10 pemain. Tambahannya: Targeted Attack, Alter the Future, Draw from the Bottom, dan Feral Cat.",
  "good-vs-evil": "55 kartu tanpa Skip dan See the Future. Ada Armageddon (adu Godcat lawan Devilcat), Raising Heck, dan Reveal the Future.",
  recipes: "Dek kecil dengan tema sendiri. Isinya ditentukan resep yang dipilih, tanpa paket tambahan.",
};

/** What the pack adds, in one line. */
const IMPLODING_NOTE = "Imploding Cat (tidak bisa dijinakkan), Reverse, Feral Cat, Draw from the Bottom, Alter the Future, Targeted Attack.";

const STREAKING_NOTE = "Streaking Cat (menyimpan Exploding Cat diam-diam), satu Exploding Cat tambahan, Super Skip, lihat dan atur 5 kartu, Swap Top and Bottom, Garbage Collection, Catomic Bomb, Mark, Curse of the Cat Butt.";

const BARKING_NOTE = "Barking Kitten, Bury, Personal Attack, Share the Future, Alter the Future Now, I'll Take That, Potluck, Tower of Power, Super Skip.";

const ZOMBIE_NOTE = "Maksimal 5 pemain. Zombie Kitten menggantikan Defuse dan menghidupkan pemain yang gugur; Attack of the Dead, Grave Robber, Feed the Dead, Shuffle Now, Clone, Dig Deeper, Clairvoyance, Super Skip.";

const seats = (profile: ProfileId, imploding?: boolean, zombie?: boolean, recipe?: RecipeChoice) => `${minPlayersFor(profile, recipe)}-${maxPlayersFor(profile, imploding, zombie, recipe)} pemain`;

/** The recipe in one line: its flavour, the deal, and the Cats at the smallest and largest table. */
function recipeNote(recipe: Recipe) {
  const cats = (players: number) => recipeCopies(recipe, "bomb", players) + recipeCopies(recipe, "imploding", players);
  const hand = `${recipe.hand} kartu${recipe.handAtFive ? ` (5 pemain: ${recipe.handAtFive})` : ""}${dealsDefuse(recipe) ? " + 1 Defuse" : ", tanpa jatah Defuse"}`;
  return `${recipe.note} Tangan awal ${hand}. ${cats(recipe.minPlayers)}-${cats(recipe.maxPlayers)} Cat sesuai jumlah pemain.`;
}

/** A custom deck, card by card, for players who cannot edit it. */
function customRows(deck: CustomDeck) {
  const cards = CUSTOM_CARDS.filter((type) => deck.cards[type]).map((type) => `${CARDS[type].name} x${deck.cards[type]}`);
  const cats = deck.cards.streaking ? "Sebanyak pemain" : "Pemain dikurangi 1";
  const defuse = `${deck.defuse ? "1 per pemain" : "Tanpa jatah awal"}${deck.spareDefuses ? `, ${deck.spareDefuses} di dek` : ""}`;
  return [
    { label: "Cat", value: `${cats}${deck.implodingCats ? `, sampai ${deck.implodingCats} di antaranya Imploding Cat` : ""}` },
    { label: "Defuse", value: defuse },
    { label: `Kartu lain (${Object.values(deck.cards).reduce((sum, count) => sum + count, 0)})`, value: cards.join(", ") || "Tidak ada" },
  ];
}

export function describeExplodingCatSettings(raw: unknown) {
  const { profile, recipe = "classic", custom, nopeSeconds, turnSeconds, imploding, streaking, barking, zombie } = (raw as ExplodingCatSettings | null) ?? DEFAULT_SETTINGS;
  return [
    { label: "Edisi", value: `${PROFILE_LABEL[profile]} (${seats(profile, imploding, zombie, recipe)})` },
    ...(profile === "recipes" ? [{ label: "Resep", value: `${recipeFor(recipe, custom)!.name}. ${recipeNote(recipeFor(recipe, custom)!)}` }] : []),
    ...(profile === "recipes" && recipe === "custom" ? customRows(custom!) : []),
    // A pack the edition cannot use is left out, not shown as off.
    ...(implodingProblem(profile) ? [] : [{ label: "Paket Imploding", value: imploding ? IMPLODING_NOTE : "Mati" }]),
    ...(streakingProblem(profile) ? [] : [{ label: "Paket Streaking", value: streaking ? STREAKING_NOTE : "Mati" }]),
    ...(barkingProblem(profile) ? [] : [{ label: "Paket Barking", value: barking ? BARKING_NOTE : "Mati" }]),
    ...(zombieProblem(profile) ? [] : [{ label: "Paket Zombie", value: zombie ? ZOMBIE_NOTE : "Mati" }]),
    { label: "Isi edisi", value: PROFILE_NOTE[profile] },
    ...(inDeck({ profile, recipe, custom }, "nope") ? [{ label: "Jendela Nope", value: `${nopeSeconds} detik` }] : []),
    { label: "Waktu giliran", value: turnLabel(turnSeconds) },
  ];
}

/** One counted line of the custom deck. */
function Count({ label, count, min = 0, max, step = 1, disabled, onChange }: { label: string; count: number; min?: number; max: number; step?: number; disabled: boolean; onChange: (next: number) => void }) {
  return <li className={count > 0 ? "ec-qty is-in" : "ec-qty"}>
    <span>{label}</span>
    <button type="button" aria-label={`Kurangi ${label}`} disabled={disabled || count <= min} onClick={() => onChange(count - step)}>−</button>
    <output aria-label={`Jumlah ${label}`}>{count}</output>
    <button type="button" aria-label={`Tambah ${label}`} disabled={disabled || count >= max} onClick={() => onChange(count + step)}>+</button>
  </li>;
}

function CustomDeckEditor({ deck, playerCount, disabled, onChange }: { deck: CustomDeck; playerCount: number; disabled: boolean; onChange: (next: CustomDeck) => void }) {
  // A lobby still filling up is checked at the smallest table.
  const players = Math.min(5, Math.max(2, playerCount));
  const recipe = customRecipe(deck);
  const problem = customProblem(deck, players);
  const cats = recipeCopies(recipe, "bomb", players);
  const imploding = recipeCopies(recipe, "imploding", players);
  return <>
    <p className="lb-hint" role="status">Total {deckSize(recipe, players)} kartu untuk {players} pemain, termasuk {cats} Exploding Cat{imploding ? ` dan ${imploding} Imploding Cat` : ""}. Jumlah Cat otomatis: {deck.cards.streaking ? "sebanyak pemain (karena Streaking Cat)" : "pemain dikurangi 1"}.</p>
    {problem && <p className="lb-hint ec-deck-problem" role="alert">{problem}</p>}
    <label className="toggle-row lb-toggle"><span><strong>Defuse untuk tiap pemain</strong><small>Dibagikan satu per orang di awal.</small></span><input type="checkbox" checked={deck.defuse} disabled={disabled} onChange={(event) => onChange({ ...deck, defuse: event.target.checked })} /><span className="toggle-ui" aria-hidden="true" /></label>
    <ul className="ec-cardlist" aria-label="Pembagian dan Cat">
      <Count label="Kartu awal per pemain" count={deck.hand} min={1} max={CUSTOM_MAX_HAND} disabled={disabled} onChange={(hand) => onChange({ ...deck, hand })} />
      <Count label="Defuse cadangan di dek" count={deck.spareDefuses} max={RECIPE_BOX.defuse} disabled={disabled} onChange={(spareDefuses) => onChange({ ...deck, spareDefuses })} />
      <Count label="Imploding Cat" count={deck.implodingCats} max={RECIPE_BOX.imploding} disabled={disabled} onChange={(implodingCats) => onChange({ ...deck, implodingCats })} />
    </ul>
    <ul className="ec-cardlist" aria-label="Isi dek">
      {CUSTOM_CARDS.map((type) => <Count key={type} label={CARDS[type].name} count={deck.cards[type] ?? 0} max={RECIPE_BOX[type]} step={type === "barking" ? 2 : 1} disabled={disabled} onChange={(count) => onChange({ ...deck, cards: { ...deck.cards, [type]: count } })} />)}
    </ul>
  </>;
}

/** A run of taps on the custom deck is sent as one save. */
const DECK_SAVE_DELAY_MS = 400;

/**
 * One save at a time, the latest draft wins. The draft stays on show (and the lobby holds its start button) until
 * nothing is waiting or in flight; only then does the editor fall back to what is saved.
 */
export function createSaver<T>(io: { save(next: T): Promise<void>; show(draft: T | null): void; pending(busy: boolean): void }) {
  let next: { value: T } | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running = false;
  async function drain() {
    if (running) return;
    running = true;
    while (next && !timer) {
      const { value } = next;
      next = null;
      // The lobby shows why a save failed; the next draft, or the saved deck, takes its place.
      await io.save(value).catch(() => {});
    }
    running = false;
    if (next) return;
    io.show(null);
    io.pending(false);
  }
  /** Sends what is waiting now. */
  function flush() {
    clearTimeout(timer);
    timer = undefined;
    if (next) void drain();
  }
  function push(value: T, delay = 0) {
    next = { value };
    io.show(value);
    io.pending(true);
    clearTimeout(timer);
    timer = delay ? setTimeout(flush, delay) : undefined;
    if (!delay) void drain();
  }
  return { push, flush };
}

/** Host-only lobby editor; changes save themselves (the custom deck after a short pause). */
export function ExplodingCatRoomSettingsEditor({ settings, playerCount, disabled, onSave, onPendingChange }: RoomSettingsEditorProps) {
  const saved = (settings as ExplodingCatSettings | null) ?? DEFAULT_SETTINGS;
  const [draft, setDraft] = useState<ExplodingCatSettings | null>(null);
  const value = draft ?? saved;
  // The first callbacks serve for good: the lobby's only depend on the room code.
  const [saver] = useState(() => createSaver<ExplodingCatSettings>({ save: onSave, show: setDraft, pending: (busy) => onPendingChange?.(busy) }));
  // Leaving the editor does not lose a deck still waiting for its pause.
  useEffect(() => saver.flush, [saver]);
  const recipe = value.recipe ?? "classic";
  const field = (label: string, key: "profile" | "recipe" | "nopeSeconds" | "turnSeconds", options: Array<[string | number, string]>) => <div className="form-field">
    <label className="field-label" htmlFor={`ec-${key}`}>{label}</label>
    <select id={`ec-${key}`} value={key === "recipe" ? recipe : value[key]} disabled={disabled} onChange={(event) => {
      const next = { ...value, [key]: key === "profile" || key === "recipe" ? event.target.value : Number(event.target.value) } as ExplodingCatSettings;
      // A custom deck starts from the preset chosen before it.
      if (key === "recipe") next.custom = next.recipe === "custom" ? customFrom(recipeFor(recipe, value.custom)!, playerCount) : undefined;
      // An edition the packs do not go with switches them off, and their toggles leave the list.
      saver.push({ ...next, ...(implodingProblem(next.profile) && { imploding: false }), ...(streakingProblem(next.profile) && { streaking: false }), ...(barkingProblem(next.profile) && { barking: false }), ...(zombieProblem(next.profile) && { zombie: false }) });
    }}>
      {options.map(([option, text]) => <option key={option} value={option}>{text}</option>)}
    </select>
  </div>;
  const maxPlayers = maxPlayersFor(value.profile, value.imploding, value.zombie, recipe);
  const minPlayers = minPlayersFor(value.profile, recipe);
  const pack = (name: string, key: "imploding" | "streaking" | "barking" | "zombie", note: string, problem: string | null) => problem === null && <label className="toggle-row lb-toggle"><span><strong>{name}</strong><small>{note}</small></span><input type="checkbox" checked={value[key] === true} disabled={disabled} onChange={(event) => saver.push({ ...value, [key]: event.target.checked })} /><span className="toggle-ui" aria-hidden="true" /></label>;

  return <div className="lb-editor ec-editor">
    <div className="lb-set-grid">
      {field("Edisi", "profile", PROFILE_IDS.map((id) => [id, `${PROFILE_LABEL[id]} (${seats(id, value.imploding && !implodingProblem(id), value.zombie && !zombieProblem(id), recipe)})`]))}
      {value.profile === "recipes" && field("Resep", "recipe", [...RECIPE_IDS.map((id): [string, string] => [id, `${RECIPES[id].name} (${seats("recipes", false, false, id)})`]), ["custom", "Buat sendiri (2-5 pemain)"]])}
      {inDeck({ profile: value.profile, recipe, custom: value.custom }, "nope") && field("Jendela Nope", "nopeSeconds", NOPE_SECONDS.map((seconds) => [seconds, `${seconds} detik`]))}
      {field("Waktu giliran", "turnSeconds", TURN_SECONDS.map((seconds) => [seconds, turnLabel(seconds)]))}
    </div>
    <p className="lb-hint">{value.profile === "recipes" ? recipeNote(recipeFor(recipe, value.custom)!) : PROFILE_NOTE[value.profile]}</p>
    {value.profile === "recipes" && recipe === "custom" && value.custom && <CustomDeckEditor deck={value.custom} playerCount={playerCount} disabled={disabled} onChange={(custom) => saver.push({ ...value, custom }, DECK_SAVE_DELAY_MS)} />}
    {pack("Paket Imploding", "imploding", IMPLODING_NOTE, implodingProblem(value.profile))}
    {pack("Paket Streaking", "streaking", STREAKING_NOTE, streakingProblem(value.profile))}
    {pack("Paket Barking", "barking", BARKING_NOTE, barkingProblem(value.profile))}
    {pack("Paket Zombie", "zombie", ZOMBIE_NOTE, zombieProblem(value.profile))}
    {playerCount > maxPlayers && <p className="lb-hint" role="alert">Pengaturan ini maksimal {maxPlayers} pemain. {value.zombie ? "Matikan Paket Zombie atau keluarkan sebagian pemain." : value.profile === "recipes" ? "Pilih resep lain atau Party Pack." : "Pilih Party Pack."}</p>}
    {value.profile === "recipes" && playerCount < minPlayers && <p className="lb-hint" role="alert">Resep ini perlu minimal {minPlayers} pemain.</p>}
  </div>;
}
