"use client";

import { useState } from "react";
import { PROFILE_IDS, type ProfileId } from "@/games/exploding-cat/cards";
import { DEFAULT_SETTINGS, type ExplodingCatSettings } from "@/games/exploding-cat/contract";
import { implodingProblem, maxPlayersFor, NOPE_SECONDS, PROFILES } from "@/games/exploding-cat/rules";
import type { RoomSettingsEditorProps } from "@/games/types";

const PROFILE_LABEL: Record<ProfileId, string> = { original: "Original", "party-pack": "Party Pack", "good-vs-evil": "Good vs Evil" };
const TURN_SECONDS = [20, 30, 45, 60, 90];
/** What sets each edition apart from the basic deck (card counts: docs/TASKS.md). */
export const PROFILE_NOTE: Record<ProfileId, string> = {
  original: "Dek dasar 56 kartu. Dua edisi lain dibandingkan dengan dek ini.",
  "party-pack": "120 kartu untuk sampai 10 pemain. Tambahannya: Targeted Attack, Alter the Future, Draw from the Bottom, dan Feral Cat.",
  "good-vs-evil": "55 kartu tanpa Skip dan See the Future. Ada Armageddon (adu Godcat lawan Devilcat), Raising Heck, dan Reveal the Future.",
};

/** What the pack adds, in one line. */
const IMPLODING_NOTE = "Imploding Cat (tidak bisa dijinakkan), Reverse, Feral Cat, Draw from the Bottom, Alter the Future, Targeted Attack.";

const seats = (profile: ProfileId, imploding?: boolean) => `${PROFILES[profile].minPlayers}-${maxPlayersFor(profile, imploding)} pemain`;

export function describeExplodingCatSettings(raw: unknown) {
  const { profile, nopeSeconds, turnSeconds, imploding } = (raw as ExplodingCatSettings | null) ?? DEFAULT_SETTINGS;
  return [
    { label: "Edisi", value: `${PROFILE_LABEL[profile]} (${seats(profile, imploding)})` },
    { label: "Paket Imploding", value: imploding ? IMPLODING_NOTE : "Mati" },
    { label: "Isi edisi", value: PROFILE_NOTE[profile] },
    { label: "Jendela Nope", value: `${nopeSeconds} detik` },
    { label: "Waktu giliran", value: `${turnSeconds} detik` },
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
      // An edition the pack does not go with switches it off; the line under the toggle says why.
      void save(implodingProblem(next.profile) ? { ...next, imploding: false } : next);
    }}>
      {options.map(([option, text]) => <option key={option} value={option}>{text}</option>)}
    </select>
  </div>;
  const maxPlayers = maxPlayersFor(value.profile, value.imploding);
  const problem = implodingProblem(value.profile);

  return <div className="lb-editor">
    <div className="lb-set-grid">
      {field("Edisi", "profile", PROFILE_IDS.map((id) => [id, `${PROFILE_LABEL[id]} (${seats(id, value.imploding && !implodingProblem(id))})`]))}
      {field("Jendela Nope", "nopeSeconds", NOPE_SECONDS.map((seconds) => [seconds, `${seconds} detik`]))}
      {field("Waktu giliran", "turnSeconds", TURN_SECONDS.map((seconds) => [seconds, `${seconds} detik`]))}
    </div>
    <p className="lb-hint">{PROFILE_NOTE[value.profile]}</p>
    <label className="toggle-row lb-toggle"><span><strong>Paket Imploding</strong><small>{problem ?? IMPLODING_NOTE}</small></span><input type="checkbox" checked={value.imploding === true} disabled={disabled || saving !== null || problem !== null} onChange={(event) => void save({ ...value, imploding: event.target.checked })} /><span className="toggle-ui" aria-hidden="true" /></label>
    {playerCount > maxPlayers && <p className="lb-hint" role="alert">Pengaturan ini maksimal {maxPlayers} pemain. Pilih Party Pack.</p>}
  </div>;
}
