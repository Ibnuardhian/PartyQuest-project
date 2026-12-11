"use client";

import { useEffect, useState } from "react";
import { HUNTING_ROLES, type ClassicRole } from "@/games/werewolf/contract";
import { roleName, type WerewolfView } from "@/games/werewolf/ui/labels";
import { ROLE_ICONS } from "@/games/werewolf/ui/role-icons";

type Perform = (action: Record<string, unknown>) => Promise<void>;
type Player = WerewolfView["public"]["players"][number];

/** Only a repeated tap in this player's local state confirms the target. */
export function nextDoubleTap(pendingTargetId: string | null, targetId: string) {
  return pendingTargetId === targetId
    ? { pendingTargetId: null, confirmed: true }
    : { pendingTargetId: targetId, confirmed: false };
}

function TargetList({ players, selectedId, marks, agreedIds, disabled, onPick }: { players: Player[]; selectedId?: string | null; marks?: Record<string, number>; /** Tiles the whole wolf pack picked (shown with a red border). */ agreedIds?: ReadonlySet<string>; disabled: boolean; onPick: (id: string) => void }) {
  if (players.length === 0) return <p className="ww-night-hint">Tidak ada target yang dapat dipilih.</p>;
  // Tiles appear one by one (same as the Fake Tap grid, so the two screens cannot be told apart).
  return <div className="ww-targets is-staggered">{players.map((player, index) => <button key={player.id} type="button" style={{ "--i": index } as React.CSSProperties} className={`ww-target${selectedId === player.id ? " is-selected" : ""}${agreedIds?.has(player.id) ? " is-agreed" : ""}`} disabled={disabled} aria-pressed={selectedId === player.id} onClick={() => onPick(player.id)}>
    <span>{player.name}</span>
    {marks?.[player.id] ? <span className="ww-claw" role="img" aria-label={`${marks[player.id]} pilihan kawanan`}>{Array.from({ length: marks[player.id]! }, (_, index) => <svg key={index} viewBox="0 0 512 512" fill="currentColor" aria-hidden="true" focusable="false"><path d={ROLE_ICONS.WEREWOLF.d} /></svg>)}</span> : null}
  </button>)}</div>;
}

const nameOf = (view: WerewolfView, id: string) => view.public.players.find((player) => player.id === id)?.name ?? "Pemain";

/** The `GILIRANMU` panel: shown only to the alive holder(s) of the active night role. */
export function NightActionPanel({ view, busy, perform, onResultSettled }: { view: WerewolfView; busy: boolean; perform: Perform; /** Called a few seconds after a result (Seer's reading, Doctor's protection, ...) first appears, so the parent can drop back to Fake Tap before the real turn window ends. */ onResultSettled?: () => void }) {
  const [cupidPick, setCupidPick] = useState<string[]>([]);
  const [wolfFirst, setWolfFirst] = useState<string | null>(null);
  const [wolfSecond, setWolfSecond] = useState<string | null>(null);
  const [wolfTargetPick, setWolfTargetPick] = useState<string | null>(null);
  const [convert, setConvert] = useState<boolean | null>(null);
  // Shared by every single-target night action below (Dire Wolf, Sorcerer, Spellcaster, Vampire, Seer, Doctor, Witch
  // poison): a first tap only selects a tile, tapping that same tile again fires the action.
  const [targetPick, setTargetPick] = useState<string | null>(null);
  // Armed by a first tap on the Witch's heal button; a second tap while armed fires it (same idea, no target to re-tap).
  const [healArmed, setHealArmed] = useState(false);
  const me = view.you.playerId;
  const alive = view.public.players.filter((player) => player.alive);
  const others = alive.filter((player) => player.id !== me);
  const skip = <button type="button" className={`ww-button${view.skippedThisTurn ? " is-selected" : ""}`} aria-pressed={view.skippedThisTurn} disabled={busy} onClick={() => void perform({ type: "night-action", actionType: "SKIP" })}>Lewati giliran</button>;
  // Tapping a tile only stages it (so the grid still matches the Fake Tap screen exactly, no extra button that would
  // give away a real turn); tapping the already-selected tile again fires the action.
  const pickAndConfirm = (hint: string, actionType: string, players: Player[] = others) => <>
    <p className="ww-night-hint">{hint} Tap 2x untuk konfirmasi.</p>
    <TargetList players={players} selectedId={targetPick} disabled={busy} onPick={(id) => id === targetPick ? void perform({ type: "night-action", actionType, targetId: id }) : setTargetPick(id)} />
    {skip}
  </>;
  // The Dire Wolf and the other pack roles share the Werewolf turn, so the panel follows the turn, not only the role.
  const turn = view.public.activeNightRole ?? view.you.role;

  // A result message (Dire Wolf's partner, Sorcerer/Seer's reading, Doctor's protection, Cupid's pair) says exactly
  // what the player just did; left on screen it outs a real turn as surely as an extra button would. Tell the parent
  // a few seconds after it first appears, so it can swap the whole screen (including the "GILIRANMU" badge) for Fake Tap.
  const resultSignature =
    turn === "DIRE_WOLF" ? (view.direPartnerId ? `dire:${view.direPartnerId}` : null) :
    turn === "WEREWOLF" ? (() => {
      // Recognition has no action or server-side pick to signal completion; hold the intro briefly before Fake Tap returns.
      if (!view.public.canHunt) return `wolf-meet:${view.public.nightNumber}`;
      // No result text here (the pack's vote keeps the same tile grid up, cakar marks and all), but a cast vote
      // is just as telling as Doctor/Seer's result line, so it gets the same 3s hold before the Fake Tap swap.
      if (view.doubleAttack) {
        const first = view.wolfTargets?.[me];
        const second = view.wolfSecondTargets?.[me];
        return first !== undefined && second !== undefined ? `wolf2:${first},${second}` : null;
      }
      const mine = view.wolfTargets?.[me];
      return mine !== undefined ? `wolf:${mine}` : null;
    })() :
    turn === "SORCERER" ? (() => { const tonight = view.sorcererResults.find((result) => result.night === view.public.nightNumber); return tonight ? `sorcerer:${view.public.nightNumber}` : null; })() :
    turn === "DOCTOR" ? (view.doctor?.tonight ? `doctor:${view.doctor.tonight}` : null) :
    turn === "SEER" ? (() => { const tonight = view.seerResults.find((result) => result.night === view.public.nightNumber); return tonight ? `seer:${view.public.nightNumber}` : null; })() :
    turn === "CUPID" ? (view.lovers ? `cupid:${view.lovers.join(",")}` : null) :
    null;
  useEffect(() => {
    if (!resultSignature || !onResultSettled) return;
    const timer = window.setTimeout(onResultSettled, 3000);
    return () => window.clearTimeout(timer);
  }, [resultSignature, onResultSettled]);

  switch (turn) {
    case "DIRE_WOLF": {
      if (view.direPartnerId) return <p className="ww-result" role="status">Rekan rahasiamu: <strong>{nameOf(view, view.direPartnerId)}</strong>. Jika ia mati, kamu ikut gugur.</p>;
      return pickAndConfirm("Pilih satu pemain sebagai rekan rahasiamu. Jika ia mati, kamu langsung ikut tereliminasi.", "DIRE_PARTNER");
    }
    case "WEREWOLF": {
      // A first night without attacks: the pack only meets (like the Masons).
      if (!view.public.canHunt) {
        const pack = Object.entries(view.knownRoles).filter(([id, role]) => id !== me && (HUNTING_ROLES as readonly string[]).concat(["DREAM_WOLF"]).includes(role)).map(([id, role]) => `${nameOf(view, id)} (${roleName(role as ClassicRole)})`);
        return <p className="ww-result">Malam pertama: kawanan hanya saling mengenal, belum memangsa. {pack.length > 0 ? <>Rekan Werewolf kamu: <strong>{pack.join(", ")}</strong>.</> : "Kamu satu-satunya Werewolf yang bangun."}</p>;
      }
      if (view.werewolvesDiseased) return <p className="ww-night-hint">Kawananmu tertular penyakit dan tidak dapat berburu malam ini.</p>;
      const marks: Record<string, number> = {};
      for (const target of Object.values(view.wolfTargets ?? {})) if (target) marks[target] = (marks[target] ?? 0) + 1;
      for (const target of Object.values(view.wolfSecondTargets ?? {})) if (target) marks[target] = (marks[target] ?? 0) + 1;
      const pack = new Set(["WEREWOLF", "ALPHA_WOLF", "WOLF_CUB", "DIRE_WOLF", "DREAM_WOLF", "LONE_WOLF"]);
      const prey = others.filter((player) => !pack.has(view.knownRoles[player.id] ?? ""));
      const teammates = Object.entries(view.knownRoles)
        .filter(([id, role]) => id !== me && (HUNTING_ROLES as readonly string[]).concat(["DREAM_WOLF"]).includes(role))
        .map(([id]) => nameOf(view, id));
      // Every living hunting wolf on the same name means the pack agrees (also true for a lone wolf's own pick).
      const packIds = alive.filter((player) => (HUNTING_ROLES as readonly string[]).includes(view.knownRoles[player.id] ?? "")).map((player) => player.id);
      const agreedOn = (picks: Record<string, string | null> | null) => {
        const first = packIds.length > 0 ? picks?.[packIds[0]!] : null;
        return new Set<string>(first && packIds.every((id) => picks?.[id] === first) ? [first] : []);
      };
      const alpha = view.alpha;
      const converting = convert ?? alpha?.converting ?? false;
      const alphaToggle = alpha?.available ? <label className="ww-night-hint"><input type="checkbox" checked={converting} disabled={busy} onChange={(event) => setConvert(event.target.checked)} /> Ubah korban jadi Werewolf (1x per permainan)</label> : null;
      if (view.doubleAttack) {
        const first = wolfFirst ?? view.wolfTargets?.[me] ?? null;
        const second = wolfSecond ?? view.wolfSecondTargets?.[me] ?? null;
        return <>
          <p className="ww-night-hint">Wolf Cub gugur, kawanan murka: pilih dua korban berbeda. Tanda cakar menunjukkan pilihan rekanmu.</p>
          <p className="ww-night-hint">Korban pertama</p>
          <TargetList players={prey} selectedId={first} marks={marks} agreedIds={agreedOn(view.wolfTargets)} disabled={busy} onPick={setWolfFirst} />
          <p className="ww-night-hint">Korban kedua</p>
          <TargetList players={prey.filter((player) => player.id !== first)} selectedId={second} marks={marks} agreedIds={agreedOn(view.wolfSecondTargets)} disabled={busy} onPick={setWolfSecond} />
          {alphaToggle}
          <button type="button" className="ww-button ww-primary" disabled={busy || !first || !second || first === second} onClick={() => void perform({ type: "wolf-target", targetId: first, secondTargetId: second, convert: converting })}>Kunci dua korban</button>
        </>;
      }
      // Keep the visible selection in sync with this player's saved vote, but only this device's local first tap
      // arms the second tap. Teammates' live claw marks (and a previous server-saved pick) must never count as
      // this player's confirmation.
      const wolfChosen = wolfTargetPick ?? view.wolfTargets?.[me] ?? null;
      return <>
        <p className="ww-night-hint">{teammates.length > 0 ? <>Kawanan: <strong>{teammates.join(", ")}</strong>. Tap 2x kunci mangsa (🐾 = rekan, seri = batal).</> : "Tap 2x target untuk kunci mangsa."}</p>
        <TargetList players={prey} selectedId={wolfChosen} marks={marks} agreedIds={agreedOn(view.wolfTargets)} disabled={busy} onPick={(id) => {
          const tap = nextDoubleTap(wolfTargetPick, id);
          if (!tap.confirmed) {
            setWolfTargetPick(tap.pendingTargetId);
            return;
          }
          setWolfTargetPick(null);
          void perform({ type: "wolf-target", targetId: id, convert: converting });
        }} />
        {alphaToggle}
        <button type="button" className="ww-button" disabled={busy} onClick={() => void perform({ type: "wolf-target", targetId: null, convert: false })}>Tidak memangsa</button>
      </>;
    }
    case "SORCERER": {
      const tonight = view.sorcererResults.find((result) => result.night === view.public.nightNumber);
      if (tonight) return <p className="ww-result" role="status"><strong>{nameOf(view, tonight.targetId)}</strong> {tonight.isSeer ? "adalah Seer" : "bukan Seer"}.</p>;
      return pickAndConfirm("Pilih satu pemain. Kamu hanya akan tahu apakah dia Seer atau bukan.", "SORCERER_INSPECT");
    }
    case "SPELLCASTER": return pickAndConfirm("Pilih satu pemain untuk dibungkam: ia tidak boleh berbicara selama diskusi siang berikutnya.", "SPELLCASTER_SILENCE");
    case "VAMPIRE": return pickAndConfirm("Pilih satu pemain untuk digigit. Ia akan binasa setelah voting siang berikutnya, kecuali dilindungi malam ini.", "VAMPIRE_BITE");
    case "DOCTOR": {
      // Once tonight's protection lands server-side, show it as a plain result (same as Seer/Sorcerer) instead of a locked button.
      if (view.doctor?.tonight) return <p className="ww-result" role="status">Kamu melindungi <strong>{nameOf(view, view.doctor.tonight)}</strong> malam ini.</p>;
      const allowed = alive.filter((player) => player.id !== view.doctor?.lastTarget);
      return pickAndConfirm("Pilih satu pemain untuk dilindungi malam ini. Kamu tidak boleh melindungi pemain yang sama dua malam berturut-turut.", "DOCTOR_PROTECT", allowed);
    }
    case "SEER": {
      const tonight = view.seerResults.find((result) => result.night === view.public.nightNumber);
      if (tonight) return <p className="ww-result" role="status"><strong>{nameOf(view, tonight.targetId)}</strong> terbaca sebagai <strong>{tonight.appearsAs === "WEREWOLF" ? "Werewolf" : "warga"}</strong>.</p>;
      return pickAndConfirm("Pilih satu pemain untuk diterawang.", "SEER_INSPECT");
    }
    case "WITCH": {
      const witch = view.witch!;
      const victim = view.public.players.find((player) => player.id === witch.victimId);
      return <>
        <p className="ww-night-hint">{victim ? <>Korban serangan malam ini: <strong>{victim.name}</strong>.</> : "Tidak ada korban serangan malam ini."}</p>
        {witch.healAvailable && victim && <button type="button" className={`ww-button ww-lock${healArmed ? " is-confirming" : ""}`} disabled={busy} onClick={() => { if (healArmed) { setHealArmed(false); void perform({ type: "night-action", actionType: "WITCH_HEAL" }); } else setHealArmed(true); }}>{healArmed ? "Tekan lagi untuk memastikan" : "Pakai Ramuan Penyelamat"}</button>}
        {witch.poisonAvailable && pickAndConfirm("Ramuan Racun: pilih satu pemain untuk dieliminasi.", "WITCH_POISON")}
        {!witch.healAvailable && !witch.poisonAvailable && <p className="ww-night-hint">Kedua ramuanmu sudah habis.</p>}
        {!witch.poisonAvailable && skip}
      </>;
    }
    case "CUPID": {
      // Once the pair lands server-side, show it as a plain result (same as Seer/Doctor) instead of a locked button.
      if (view.lovers) return <p className="ww-result" role="status">Pasangan terkunci: <strong>{nameOf(view, view.lovers[0])}</strong> &amp; <strong>{nameOf(view, view.lovers[1])}</strong>.</p>;
      // First tap on a name stages it; a second tap once both are staged fires the match (no separate button).
      // Tapping a staged tile while only one is picked just deselects it, so a mis-tap can still be undone.
      const toggle = (id: string) => {
        if (cupidPick.includes(id)) {
          if (cupidPick.length === 2) { void perform({ type: "night-action", actionType: "CUPID_LINK", targetId: cupidPick[0], secondaryTargetId: cupidPick[1] }); return; }
          setCupidPick(cupidPick.filter((item) => item !== id));
          return;
        }
        setCupidPick([...cupidPick, id].slice(-2));
      };
      return <>
        <p className="ww-night-hint">Pilih dua pemain yang akan menjadi sepasang kekasih (boleh dirimu sendiri). Tap 2x untuk konfirmasi.</p>
        <div className="ww-targets is-staggered">{alive.map((player, index) => <button key={player.id} type="button" style={{ "--i": index } as React.CSSProperties} className={`ww-target${cupidPick.includes(player.id) ? " is-selected" : ""}`} aria-pressed={cupidPick.includes(player.id)} disabled={busy} onClick={() => toggle(player.id)}>{player.name}</button>)}</div>
        {cupidPick.length === 1 && <p key={cupidPick[0]} className="ww-toast ww-fade" role="status">Pilih 1 pemain lagi</p>}
        {skip}
      </>;
    }
    case "MASON": {
      // Same wording as the Werewolves' meeting: only the partners, each with their role, in bold.
      const partners = Object.entries(view.knownRoles).filter(([id, role]) => id !== me && role === "MASON").map(([id, role]) => `${nameOf(view, id)} (${roleName(role as ClassicRole)})`);
      return <p className="ww-result">Rekan Mason kamu: <strong>{partners.join(", ")}</strong>. Saling lindungi saat diskusi siang agar kalian tetap hidup.</p>;
    }
    default:
      return null;
  }
}
