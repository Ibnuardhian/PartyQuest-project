"use client";

import { useState } from "react";
import { PROFILE_IDS, type ProfileId } from "@/games/exploding-cat/cards";
import { DEFAULT_SETTINGS, type ExplodingCatSettings } from "@/games/exploding-cat/contract";
import { barkingProblem, implodingProblem, maxPlayersFor, NOPE_SECONDS, PROFILES, streakingProblem, zombieProblem } from "@/games/exploding-cat/rules";
import type { RoomSettingsEditorProps } from "@/games/types";

const PROFILE_LABEL: Record<ProfileId, string> = { original: "Original", "party-pack": "Party Pack", "good-vs-evil": "Good vs Evil" };
const TURN_SECONDS = [20, 30, 45, 60, 90, 0];
const turnLabel = (seconds: number) => (seconds === 0 ? "Tanpa batas (pemula)" : `${seconds} detik`);
/** What sets each edition apart from the basic deck (card counts: docs/TASKS.md). */
export const PROFILE_NOTE: Record<ProfileId, string> = {
  original: "Dek dasar 56 kartu. Dua edisi lain dibandingkan dengan dek ini.",
  "party-pack": "120 kartu untuk sampai 10 pemain. Tambahannya: Targeted Attack, Alter the Future, Draw from the Bottom, dan Feral Cat.",
  "good-vs-evil": "55 kartu tanpa Skip dan See the Future. Ada Armageddon (adu Godcat lawan Devilcat), Raising Heck, dan Reveal the Future.",
};

/** What the pack adds, in one line. */
const IMPLODING_NOTE = "Imploding Cat (tidak bisa dijinakkan), Reverse, Feral Cat, Draw from the Bottom, Alter the Future, Targeted Attack.";

const STREAKING_NOTE = "Streaking Cat (menyimpan Exploding Cat diam-diam), satu Exploding Cat tambahan, Super Skip, lihat dan atur 5 kartu, Swap Top and Bottom, Garbage Collection, Catomic Bomb, Mark, Curse of the Cat Butt.";

const BARKING_NOTE = "Barking Kitten, Bury, Personal Attack, Share the Future, Alter the Future Now, I'll Take That, Potluck, Tower of Power, Super Skip.";

const ZOMBIE_NOTE = "Maksimal 5 pemain. Zombie Kitten menggantikan Defuse dan menghidupkan pemain yang gugur; Attack of the Dead, Grave Robber, Feed the Dead, Shuffle Now, Clone, Dig Deeper, Clairvoyance, Super Skip.";

const seats = (profile: ProfileId, imploding?: boolean, zombie?: boolean) => `${PROFILES[profile].minPlayers}-${maxPlayersFor(profile, imploding, zombie)} pemain`;

export function describeExplodingCatSettings(raw: unknown) {
  const { profile, nopeSeconds, turnSeconds, imploding, streaking, barking, zombie } = (raw as ExplodingCatSettings | null) ?? DEFAULT_SETTINGS;
  return [
    { label: "Edisi", value: `${PROFILE_LABEL[profile]} (${seats(profile, imploding, zombie)})` },
    // A pack the edition cannot use is left out, not shown as off.
    ...(implodingProblem(profile) ? [] : [{ label: "Paket Imploding", value: imploding ? IMPLODING_NOTE : "Mati" }]),
    ...(streakingProblem(profile) ? [] : [{ label: "Paket Streaking", value: streaking ? STREAKING_NOTE : "Mati" }]),
    ...(barkingProblem(profile) ? [] : [{ label: "Paket Barking", value: barking ? BARKING_NOTE : "Mati" }]),
    ...(zombieProblem(profile) ? [] : [{ label: "Paket Zombie", value: zombie ? ZOMBIE_NOTE : "Mati" }]),
    { label: "Isi edisi", value: PROFILE_NOTE[profile] },
    { label: "Jendela Nope", value: `${nopeSeconds} detik` },
    { label: "Waktu giliran", value: turnLabel(turnSeconds) },
  ];
}

/** Host-only lobby editor; every change is saved at once. */
export function ExplodingCatRoomSettingsEditor({ settings, playerCount, disabled, onSave, onPendingChange }: RoomSettingsEditorProps) {
  const saved = (settings as ExplodingCatSettings | null) ?? DEFAULT_SETTINGS;
  const [saving, setSaving] = useState<ExplodingCatSettings | null>(null);
  const value = saving ?? saved;
  async function save(next: ExplodingCatSettings) {
    setSaving(next);
    onPendingChange?.(true);
    try {
      await onSave(next);
    } catch {
      // The lobby already shows why; the fields fall back to what is saved.
    } finally {
      setSaving(null);
      onPendingChange?.(false);
    }
  }
  const field = (label: string, key: "profile" | "nopeSeconds" | "turnSeconds", options: Array<[string | number, string]>) => <div className="form-field">
    <label className="field-label" htmlFor={`ec-${key}`}>{label}</label>
    <select id={`ec-${key}`} value={value[key]} disabled={disabled || saving !== null} onChange={(event) => {
      const next = { ...value, [key]: key === "profile" ? event.target.value : Number(event.target.value) } as ExplodingCatSettings;
      // An edition the packs do not go with switches them off, and their toggles leave the list.
      void save({ ...next, ...(implodingProblem(next.profile) && { imploding: false }), ...(streakingProblem(next.profile) && { streaking: false }), ...(barkingProblem(next.profile) && { barking: false }), ...(zombieProblem(next.profile) && { zombie: false }) });
    }}>
      {options.map(([option, text]) => <option key={option} value={option}>{text}</option>)}
    </select>
  </div>;
  const maxPlayers = maxPlayersFor(value.profile, value.imploding, value.zombie);
  const pack = (name: string, key: "imploding" | "streaking" | "barking" | "zombie", note: string, problem: string | null) => problem === null && <label className="toggle-row lb-toggle"><span><strong>{name}</strong><small>{note}</small></span><input type="checkbox" checked={value[key] === true} disabled={disabled || saving !== null} onChange={(event) => void save({ ...value, [key]: event.target.checked })} /><span className="toggle-ui" aria-hidden="true" /></label>;

  return <div className="lb-editor ec-editor">
    <div className="lb-set-grid">
      {field("Edisi", "profile", PROFILE_IDS.map((id) => [id, `${PROFILE_LABEL[id]} (${seats(id, value.imploding && !implodingProblem(id), value.zombie && !zombieProblem(id))})`]))}
      {field("Jendela Nope", "nopeSeconds", NOPE_SECONDS.map((seconds) => [seconds, `${seconds} detik`]))}
      {field("Waktu giliran", "turnSeconds", TURN_SECONDS.map((seconds) => [seconds, turnLabel(seconds)]))}
    </div>
    <p className="lb-hint">{PROFILE_NOTE[value.profile]}</p>
    {pack("Paket Imploding", "imploding", IMPLODING_NOTE, implodingProblem(value.profile))}
    {pack("Paket Streaking", "streaking", STREAKING_NOTE, streakingProblem(value.profile))}
    {pack("Paket Barking", "barking", BARKING_NOTE, barkingProblem(value.profile))}
    {pack("Paket Zombie", "zombie", ZOMBIE_NOTE, zombieProblem(value.profile))}
    {playerCount > maxPlayers && <p className="lb-hint" role="alert">Pengaturan ini maksimal {maxPlayers} pemain. {value.zombie ? "Matikan Paket Zombie atau keluarkan sebagian pemain." : "Pilih Party Pack."}</p>}
  </div>;
}
