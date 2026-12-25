"use client";

import { useState } from "react";
import { PROFILE_IDS, type ProfileId } from "@/games/exploding-cat/cards";
import { DEFAULT_SETTINGS, type ExplodingCatSettings } from "@/games/exploding-cat/contract";
import { NOPE_SECONDS, PROFILES } from "@/games/exploding-cat/rules";
import type { RoomSettingsEditorProps } from "@/games/types";

const PROFILE_LABEL: Record<ProfileId, string> = { original: "Original", "party-pack": "Party Pack", "good-vs-evil": "Good vs Evil" };
const TURN_SECONDS = [20, 30, 45, 60, 90];

export function describeExplodingCatSettings(raw: unknown) {
  const { profile, nopeSeconds, turnSeconds } = (raw as ExplodingCatSettings | null) ?? DEFAULT_SETTINGS;
  return [
    { label: "Edisi", value: `${PROFILE_LABEL[profile]} (${PROFILES[profile].minPlayers}-${PROFILES[profile].maxPlayers} pemain)` },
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
  const field = (label: string, key: keyof ExplodingCatSettings, options: Array<[string | number, string]>) => <div className="form-field">
    <label className="field-label" htmlFor={`ec-${key}`}>{label}</label>
    <select id={`ec-${key}`} value={value[key]} disabled={disabled || saving !== null} onChange={(event) => void save({ ...value, [key]: key === "profile" ? event.target.value : Number(event.target.value) })}>
      {options.map(([option, text]) => <option key={option} value={option}>{text}</option>)}
    </select>
  </div>;
  const limits = PROFILES[value.profile];

  return <div className="lb-editor">
    <div className="lb-set-grid">
      {field("Edisi", "profile", PROFILE_IDS.map((id) => [id, `${PROFILE_LABEL[id]} (${PROFILES[id].minPlayers}-${PROFILES[id].maxPlayers} pemain)`]))}
      {field("Jendela Nope", "nopeSeconds", NOPE_SECONDS.map((seconds) => [seconds, `${seconds} detik`]))}
      {field("Waktu giliran", "turnSeconds", TURN_SECONDS.map((seconds) => [seconds, `${seconds} detik`]))}
    </div>
    {playerCount > limits.maxPlayers && <p className="lb-hint" role="alert">Edisi ini maksimal {limits.maxPlayers} pemain. Pilih Party Pack.</p>}
  </div>;
}
