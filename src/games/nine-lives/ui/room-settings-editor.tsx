"use client";

import { useEffect, useRef, useState } from "react";
import type { RoomSettingsEditorProps } from "@/games/types";
import { DEFAULT_PLAYER_SECONDS, RAPID_PLAYER_SECONDS, UNTIMED_PLAYER_SECONDS } from "@/games/nine-lives/contract";

/** Clock lengths the host can pick (seconds per player for the whole game, K3); all inside 60–900. */
export const PLAYER_SECONDS_OPTIONS = [UNTIMED_PLAYER_SECONDS, RAPID_PLAYER_SECONDS, 60, 120, 300, 600] as const;
export const formatPlayerSeconds = (seconds: number) => seconds === UNTIMED_PLAYER_SECONDS ? "Santai (tanpa waktu)" : seconds === RAPID_PLAYER_SECONDS ? "Rapid (3 menit per pemain)" : `${seconds / 60} menit`;

/** Host-only lobby editor: the chess-clock length per player. Saves by itself after a short pause, like the other games. */
export function NineLivesRoomSettingsEditor({ settings, disabled, onSave, onPendingChange }: RoomSettingsEditorProps) {
  const initial = (settings as { playerSeconds?: number } | null)?.playerSeconds ?? DEFAULT_PLAYER_SECONDS;
  const [playerSeconds, setPlayerSeconds] = useState(initial);
  const [edited, setEdited] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<"idle" | "saved" | "failed">("idle");
  const initialRef = useRef(initial);
  useEffect(() => { initialRef.current = initial; }, [initial]);
  const saveRef = useRef(onSave);
  const pendingRef = useRef(onPendingChange);
  useEffect(() => { saveRef.current = onSave; pendingRef.current = onPendingChange; }, [onSave, onPendingChange]);
  const dirty = playerSeconds !== initial;
  const pending = saving || (edited && dirty);
  useEffect(() => { pendingRef.current?.(pending); }, [pending]);
  useEffect(() => () => pendingRef.current?.(false), []);

  useEffect(() => {
    if (!edited || !dirty || disabled || saving) return;
    const timer = window.setTimeout(async () => {
      setSaving(true);
      try {
        await saveRef.current({ playerSeconds });
        setStatus("saved");
        setEdited(false);
      } catch {
        setStatus("failed");
        setPlayerSeconds(initialRef.current);
        setEdited(false);
      } finally {
        setSaving(false);
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [edited, dirty, disabled, saving, playerSeconds]);

  const label = saving ? "Menyimpan…" : status === "failed" ? "Gagal menyimpan; pilihan dikembalikan, coba lagi" : dirty && edited ? "Menyimpan perubahan…" : status === "saved" ? "Tersimpan ✓" : "Perubahan tersimpan otomatis";

  return <div className="lb-editor">
    <div className="lb-set-grid">
      <div className="form-field">
        <label className="field-label" htmlFor="nl-player-seconds">Waktu bermain per pemain</label>
        <select id="nl-player-seconds" value={playerSeconds} disabled={disabled} onChange={(event) => { setPlayerSeconds(Number(event.target.value)); setEdited(true); setStatus("idle"); }}>
          {PLAYER_SECONDS_OPTIONS.map((seconds) => <option key={seconds} value={seconds}>{formatPlayerSeconds(seconds)}</option>)}
        </select>
        <small className="lb-hint">Santai (bawaan): tanpa jam. Rapid: jam catur 3 menit per pemain, hanya berjalan di gilirannya; habis = kartu terendah dimainkan otomatis.</small>
      </div>
    </div>
    <p className={status === "saved" && !dirty && !saving ? "lb-saved on" : "lb-saved"} role="status">{label}</p>
  </div>;
}
