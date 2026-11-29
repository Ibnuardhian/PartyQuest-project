"use client";

import { VolumeIcon, VolumeOffIcon } from "@/games/werewolf/ui/tv-icons";

/**
 * Mute / unmute button for the moderator voice, shared by the TV and the host's phone. It shows what is happening
 * now (speaker = sound on, crossed speaker = muted) and says what a tap does through its label.
 */
export function SoundToggle({ enabled, onEnable, onDisable }: { enabled: boolean; onEnable: () => void; onDisable: () => void }) {
  const label = enabled ? "Matikan suara moderator" : "Nyalakan suara moderator";
  return <button type="button" className={`ww-sound${enabled ? " is-on" : " is-off"}`} aria-pressed={enabled} aria-label={label} title={label} onClick={enabled ? onDisable : onEnable}>
    {enabled ? <VolumeIcon /> : <VolumeOffIcon />}
  </button>;
}
