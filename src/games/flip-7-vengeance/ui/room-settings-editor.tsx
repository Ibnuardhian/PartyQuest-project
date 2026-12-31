"use client";

import { useEffect, useRef, useState } from "react";
import type { RoomSettingsEditorProps } from "@/games/types";
import { DEFAULT_BRUTAL_MODE, DEFAULT_TARGET_SCORE, type Flip7Settings } from "@/games/flip-7-vengeance/contract";

/** Target scores the lobby offers (enforced server-side by `flip7SettingsSchema`). */
export const TARGET_SCORE_OPTIONS = [150, 200, 250] as const;

type StoredSettings = Partial<Flip7Settings> | null;

/** Human-readable room settings for the lobby's settings summary. */
export function describeFlip7Settings(raw: unknown): Array<{ label: string; value: string }> {
  const settings = raw as StoredSettings;
  const targetScore = settings?.targetScore ?? DEFAULT_TARGET_SCORE;
  const brutalMode = settings?.brutalMode ?? DEFAULT_BRUTAL_MODE;
  const entries = [{ label: "Target skor", value: `${targetScore} poin` }];
  if (brutalMode) entries.push({ label: "Mode", value: "Brutal Mode aktif" });
  return entries;
}

/** Host-only lobby editor: target score and Brutal Mode. Saves by itself after a short pause, like Nine Lives'. */
export function Flip7RoomSettingsEditor({ settings, disabled, onSave, onPendingChange }: RoomSettingsEditorProps) {
  const stored = settings as StoredSettings;
  const initialTargetScore = stored?.targetScore ?? DEFAULT_TARGET_SCORE;
  const initialBrutalMode = stored?.brutalMode ?? DEFAULT_BRUTAL_MODE;
  const [targetScore, setTargetScore] = useState(initialTargetScore);
  const [brutalMode, setBrutalMode] = useState(initialBrutalMode);
  const [edited, setEdited] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<"idle" | "saved" | "failed">("idle");
  const initialRef = useRef<Flip7Settings>({ targetScore: initialTargetScore, brutalMode: initialBrutalMode });
  useEffect(() => { initialRef.current = { targetScore: initialTargetScore, brutalMode: initialBrutalMode }; }, [initialTargetScore, initialBrutalMode]);
  const saveRef = useRef(onSave);
  const pendingRef = useRef(onPendingChange);
  useEffect(() => { saveRef.current = onSave; pendingRef.current = onPendingChange; }, [onSave, onPendingChange]);
  const currentRef = useRef({ targetScore, brutalMode });
  useEffect(() => { currentRef.current = { targetScore, brutalMode }; }, [targetScore, brutalMode]);
  const dirty = targetScore !== initialTargetScore || brutalMode !== initialBrutalMode;
  const pending = saving || (edited && dirty);
  useEffect(() => { pendingRef.current?.(pending); }, [pending]);
  useEffect(() => () => pendingRef.current?.(false), []);

  useEffect(() => {
    if (!edited || !dirty || disabled || saving) return;
    const snapshot = { targetScore, brutalMode };
    const timer = window.setTimeout(async () => {
      setSaving(true);
      try {
        await saveRef.current(snapshot);
        setStatus("saved");
        // Only clear `edited` if nothing changed while this save was in flight; otherwise the newer edit (still
        // sitting in state with `dirty` true) would never get its own save scheduled, since the effect below
        // only runs again once `edited` flips back to true.
        const stillMatches = currentRef.current.targetScore === snapshot.targetScore && currentRef.current.brutalMode === snapshot.brutalMode;
        if (stillMatches) setEdited(false);
      } catch {
        setStatus("failed");
        setTargetScore(initialRef.current.targetScore);
        setBrutalMode(initialRef.current.brutalMode);
        setEdited(false);
      } finally {
        setSaving(false);
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [edited, dirty, disabled, saving, targetScore, brutalMode]);

  const label = saving ? "Menyimpan…" : status === "failed" ? "Gagal menyimpan; pengaturan dikembalikan, coba lagi" : dirty && edited ? "Menyimpan perubahan…" : status === "saved" ? "Tersimpan" : "Perubahan tersimpan otomatis";

  return <div className="lb-editor">
    <div className="f7v-set">
      <div className="form-field">
        <label className="field-label" htmlFor="f7v-target-score">Target skor</label>
        <select id="f7v-target-score" value={targetScore} disabled={disabled} onChange={(event) => { setTargetScore(Number(event.target.value)); setEdited(true); setStatus("idle"); }}>
          {TARGET_SCORE_OPTIONS.map((score) => <option key={score} value={score}>{score} poin</option>)}
        </select>
        <small className="lb-hint">Game berakhir begitu skor total seorang pemain mencapai target ini (atau lebih, lewat bonus Flip 7).</small>
      </div>
      <label className="f7v-check">
        <input type="checkbox" checked={brutalMode} disabled={disabled} onChange={(event) => { setBrutalMode(event.target.checked); setEdited(true); setStatus("idle"); }} />
        Brutal Mode
      </label>
      <small className="lb-hint f7v-check-hint">Tanpa batas skor 0: Negative Modifier bisa menyasar pemain yang sudah BUST, dan bonus Flip 7 boleh dipakai untuk menyerang lawan (-15) selain diri sendiri (+15).</small>
    </div>
    <p className={status === "saved" && !dirty && !saving ? "f7v-saved lb-saved on" : "f7v-saved lb-saved"} role="status">{label}</p>
  </div>;
}
