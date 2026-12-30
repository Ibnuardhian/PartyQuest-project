"use client";

import { TvQrScanner } from "@/components/tv/tv-qr-scanner";
import { LoadingScreen, StatusScreen } from "@/components/ui/status-screen";
import { QuickJoinRoom } from "@/components/catalog/quick-join-room";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CatalogLink } from "@/components/site/catalog-link";
import { QrCode } from "@/components/site/qr-code";
import { ConnectionNote, SiteHeader } from "@/components/site/site-chrome";
import { createOrder, patchSettings } from "@/components/lobby/room-sync";
import { getGameModule } from "@/games/registry";
import { ensureBrowserGuest } from "@/lib/auth/browser-guest";
import { useRoomEvents, type RoomEventStatus } from "@/lib/realtime/use-room-events";
import { inviteKeyFromSearch, invitePath } from "@/lib/room-code";
import { countsAsReady } from "@/lib/lobby-ready";
import { isPlayerName, PLAYER_NAME_ERROR, PLAYER_NAME_HINT, PLAYER_NAME_MAX } from "@/lib/player-name";
import { useAssetPreload } from "@/components/lobby/use-asset-preload";

interface Member { user_id: string; display_name: string; seat_no: number; is_ready: boolean; is_alive: boolean; online: boolean; returned: boolean; color?: string | null; is_bot?: boolean; }
interface RoomPreview { code: string; hostName: string; playerCount: number; maxPlayers: number; status: string; settings: unknown }
interface RoomData {
  room: { id: string; code: string; gameKey: string; status: "lobby" | "in_progress" | "finished" | "abandoned"; settings: unknown; expiresAt: string; maxPlayers: number; minPlayers?: number };
  members: Member[];
  scores: Record<string, number> | null;
  session: { id: string; round_no: number; status: string; state_version: number; phase: string } | null;
  currentUserId: string;
  hostUserId: string;
  isHost: boolean;
  /** The room's invite token: share links and QR codes carry it as `?k=`. */
  inviteKey: string;
  tvConnected: boolean;
  onlyHostRenames?: boolean;
  /** The game plays computer players, so the host may add them. */
  botsSupported?: boolean;
  /** Color keys the game offers (null when it uses none). */
  memberColors?: string[] | null;
}

/** The invite token this page was opened with (`/room/<code>?k=...` from a link or QR), if any. */
function linkKey() {
  return typeof window === "undefined" ? null : inviteKeyFromSearch(window.location.search);
}

function linkKeyQuery() {
  const key = linkKey();
  return key ? `?k=${encodeURIComponent(key)}` : "";
}

/** Platform lobby shared by every Online Room game. Game-specific labels come from the game module. */
export default function RoomLobby({ code, initialGameKey = null }: { code: string; initialGameKey?: string | null }) {
  const router = useRouter();
  const [room, setRoom] = useState<RoomData | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Kept apart from `error`: a later successful load must not erase why an action was refused.
  const [loadError, setLoadError] = useState("");
  const [order] = useState(createOrder);
  const [connection, setConnection] = useState("Menghubungkan…");
  const [tvCode, setTvCode] = useState<{ code: string; minutes: number } | null>(null);
  const [tvOpen, setTvOpen] = useState(false);
  const [tvLinkCode, setTvLinkCode] = useState("");
  const [tvScanning, setTvScanning] = useState(false);
  const [gameKey, setGameKey] = useState<string | null>(initialGameKey);
  const [copied, setCopied] = useState<"code" | "link" | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [settingsPending, setSettingsPending] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hostNotice, setHostNotice] = useState(false);
  const [preview, setPreview] = useState<RoomPreview | null>(null);
  const [roomGone, setRoomGone] = useState(false);
  const [renaming, setRenaming] = useState<{ userId: string; value: string } | null>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const guardOn = useRef(true);
  const sheetClose = useRef<HTMLButtonElement>(null);
  const sheetRow = useRef<HTMLButtonElement>(null);
  const wasHost = useRef<boolean | null>(null);
  const returnSent = useRef<string | null>(null);
  const [returnRetry, setReturnRetry] = useState(0);
  const isMember = Boolean(room);

  const load = useCallback(async (redirect = true) => {
    const claim = order.start(redirect);
    try {
      const response = await fetch(`/api/rooms/${code}${linkKeyQuery()}`, { cache: "no-store" });
      const payload = await response.json() as { data?: RoomData; error?: { message?: string; code?: string; gameKey?: string; preview?: RoomPreview } };
      const follow = claim();
      if (!follow) return;
      if (!response.ok || !payload.data) {
        setRoom(null);
        // The game key is public (anyone with the code can join), so the join form can wear the game's theme.
        if (payload.error?.gameKey) setGameKey(payload.error.gameKey);
        setPreview(payload.error?.preview ?? null);
        setRoomGone(payload.error?.code === "room_not_found" || payload.error?.code === "room_expired" || payload.error?.preview?.status === "abandoned");
        if (payload.error?.code === "not_a_member") setLoadError("");
        else setLoadError(payload.error?.message ?? "Room belum dapat dimuat.");
        setConnection("Belum terhubung");
        return;
      }
      setRoom(payload.data);
      setGameKey(payload.data.room.gameKey);
      setLoadError("");
      // Members see the shareable address (with the invite token), so copying it from the address bar works like "Salin Tautan".
      const sharePath = invitePath(payload.data.room.code, payload.data.inviteKey);
      if (window.location.pathname + window.location.search !== sharePath) window.history.replaceState(null, "", sharePath);
      if (follow.redirect && payload.data.session?.status === "in_progress") router.replace(`/room/${code}/play?session=${payload.data.session.id}`);
    } catch {
      setConnection("Menyambungkan ulang…");
    }
  }, [code, router, order]);

  useEffect(() => {
    void ensureBrowserGuest().then(() => load()).catch((cause: unknown) => setLoadError(cause instanceof Error ? cause.message : "Sesi tamu belum siap."));
    // Slow fallback for networks that block streaming responses.
    const interval = window.setInterval(() => void load(), 15000);
    return () => window.clearInterval(interval);
  }, [load]);

  const onEventStatus = useCallback((status: RoomEventStatus) => setConnection(status === "live" ? "Terhubung" : status === "connecting" ? "Menghubungkan…" : "Menyambungkan ulang…"), []);
  const refresh = useCallback(() => void load(), [load]);
  useRoomEvents(room ? code : null, refresh, onEventStatus);

  async function joinRoom(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      await ensureBrowserGuest();
      const response = await fetch("/api/rooms/join", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, displayName, ...(linkKey() ? { key: linkKey() } : {}) }) });
      const payload = await response.json() as { error?: { message?: string } };
      if (!response.ok) throw new Error(payload.error?.message ?? "Belum dapat bergabung ke room.");
      await load(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Belum dapat bergabung ke room.");
    } finally { setBusy(false); }
  }

  async function removeBot(userId: string) {
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/rooms/${code}/bots`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId }) });
      if (!response.ok) throw new Error(((await response.json()) as { error?: { message?: string } }).error?.message ?? "Bot belum dapat dihapus.");
      await load(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Bot belum dapat dihapus.");
    } finally {
      setBusy(false);
    }
  }

  async function roomAction(path: string, body?: unknown) {
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/rooms/${code}/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) });
      const payload = await response.json() as { error?: { message?: string }; data?: { sessionId?: string } };
      if (!response.ok) throw new Error(payload.error?.message ?? "Aksi belum berhasil.");
      if (payload.data?.sessionId) { router.push(`/room/${code}/play?session=${payload.data.sessionId}`); return; }
      if (path === "leave") { router.push("/"); return; }
      await load(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Aksi belum berhasil.");
      await load(false);
    } finally { setBusy(false); }
  }

  async function saveSettings(settings: unknown) {
    setError("");
    try {
      const saved = await patchSettings(code, settings);
      // Shown at once, so the editor never falls back to the old settings while the reload is slow or lost.
      order.supersede();
      setRoom((current) => current && { ...current, room: { ...current.room, settings: saved } });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Pengaturan belum tersimpan.");
      throw cause;
    }
    await load(false);
  }

  /** A player renames themselves; where only the host renames (Werewolf), the host renames anyone. */
  async function renameMember(userId: string, displayName: string) {
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/rooms/${code}/members/${userId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ displayName }) });
      const payload = await response.json() as { error?: { message?: string } };
      if (!response.ok) throw new Error(payload.error?.message ?? "Nama belum dapat diganti.");
      setRenaming(null);
      await load(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Nama belum dapat diganti.");
    } finally { setBusy(false); }
  }

  async function createTvCode() {
    setError("");
    const response = await fetch(`/api/rooms/${code}/tv/pairing`, { method: "POST" });
    const payload = await response.json() as { data?: { code: string; minutes: number }; error?: { message?: string } };
    if (!response.ok || !payload.data) { setError(payload.error?.message ?? "Kode TV belum dapat dibuat."); return; }
    setTvCode(payload.data);
  }

  /** Links a TV that shows its own code (device-code pairing): the host types the code shown on the TV or scans its QR. */
  async function claimTvLink(event: FormEvent) {
    event.preventDefault();
    if (tvLinkCode.length === 6) await claimTvCode(tvLinkCode);
  }

  async function claimTvCode(linkCode: string) {
    setTvScanning(false);
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/tv/link/claim", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: linkCode, roomCode: code }) });
      const payload = await response.json() as { error?: { message?: string } };
      if (!response.ok) { setError(payload.error?.message ?? "TV belum dapat dihubungkan."); return; }
      setTvLinkCode("");
      setTvOpen(false);
    } catch {
      setError("TV belum dapat dihubungkan.");
    } finally { setBusy(false); }
  }

  async function copyText(kind: "code" | "link", text: string) {
    try { await navigator.clipboard.writeText(text); setCopied(kind); window.setTimeout(() => setCopied(null), 1800); }
    catch { setError(`Salin manual: ${text}`); }
  }

  async function confirmLeave() {
    guardOn.current = false;
    setLeaveOpen(false);
    await roomAction("leave");
    guardOn.current = true;
  }

  // Opening the lobby of a finished room is what "back in the lobby" means; the server opens it once everyone is back.
  const finishedMe = room?.room.status === "finished" ? room.members.find((member) => member.user_id === room.currentUserId) : undefined;
  const needsReturn = Boolean(finishedMe && !finishedMe.returned);
  const roundKey = room?.session?.id ?? "";
  useEffect(() => {
    if (!needsReturn || returnSent.current === roundKey) return;
    returnSent.current = roundKey;
    const retryLater = () => { returnSent.current = null; window.setTimeout(() => setReturnRetry((count) => count + 1), 3000); };
    void fetch(`/api/rooms/${code}/return`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" })
      .then((response) => { if (response.ok) return load(false); retryLater(); })
      .catch(retryLater);
  }, [needsReturn, roundKey, code, load, returnRetry]);

  // The host role moves when the host leaves; tell the player who just received it.
  const isHostNow = room?.isHost;
  useEffect(() => {
    if (isHostNow === undefined) { wasHost.current = null; return; }
    if (wasHost.current === false && isHostNow) {
      const timer = window.setTimeout(() => setHostNotice(true), 0);
      wasHost.current = true;
      return () => window.clearTimeout(timer);
    }
    wasHost.current = isHostNow;
  }, [isHostNow]);

  // Back button / tab close inside an active room asks first instead of silently dropping the player.
  useEffect(() => {
    if (!isMember) return;
    if (!(window.history.state as { lobbyGuard?: boolean } | null)?.lobbyGuard) window.history.pushState({ lobbyGuard: true }, "", window.location.href);
    const onPop = () => {
      if (!guardOn.current) return;
      window.history.pushState({ lobbyGuard: true }, "", window.location.href);
      setLeaveOpen(true);
    };
    const onUnload = (event: BeforeUnloadEvent) => {
      if (!guardOn.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("popstate", onPop);
    window.addEventListener("beforeunload", onUnload);
    return () => { window.removeEventListener("popstate", onPop); window.removeEventListener("beforeunload", onUnload); };
  }, [isMember]);

  const game = gameKey ? getGameModule(gameKey) : null;
  const assets = useAssetPreload(game);
  const assetLabel = `MEMUAT ASET ${assets.done}/${assets.total}`;

  // The settings sheet takes focus once when it opens, closes on Escape from anywhere, and hands focus back.
  useEffect(() => {
    if (!settingsOpen) return;
    const row = sheetRow.current;
    sheetClose.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setSettingsOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      row?.focus({ preventScroll: true });
    };
  }, [settingsOpen]);
  const showJoin = !room;
  useEffect(() => {
    // Desktop: ready to type straight away. Touch devices keep the keyboard closed until tapped.
    if (showJoin && nameInput.current && window.matchMedia("(pointer: fine)").matches) nameInput.current.focus();
  }, [showJoin, roomGone, preview?.code]);
  const me = room?.members.find((member) => member.user_id === room.currentUserId);
  // Colors only when both sides agree: the adapter offers the keys and the game module labels them.
  const colorChoices = (game?.memberColorOptions ?? []).filter((choice) => room?.memberColors?.includes(choice.key));
  const colorOf = (key: string | null | undefined) => game?.memberColorOptions?.find((choice) => choice.key === key)?.hex;
  // Readable text on a swatch: dark on light colors (yellow, lime, cyan), white on dark ones.
  const inkOn = (hex: string) => { const [r, g, b] = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16)); return (r! * 299 + g! * 587 + b! * 114) / 1000 > 150 ? "#0f172a" : "#ffffff"; };
  // Per game and stored on the room (Nine Lives plays with 2); older rooms fall back to 3.
  const minPlayers = room?.room.minPlayers ?? 3;
  const isReady = (member: Member) => countsAsReady(member, room?.hostUserId ?? "");
  const notReady = room?.members.filter((member) => !isReady(member)) ?? [];
  const readyTally = room ? `${room.members.length - notReady.length}/${room.members.length}` : "";
  const status = room?.room.status;
  // The database wants every member ready, so starting marks the host ready first.
  const hostBlocker = !room ? "" : settingsPending ? "MENYIMPAN PENGATURAN…" : room.members.length < minPlayers ? `BUTUH MINIMAL ${minPlayers} PEMAIN (${room.members.length}/${minPlayers})` : "";
  const hostCanStart = Boolean(room) && !hostBlocker && notReady.length === 0;
  async function startAsHost() {
    if (!me?.is_ready) await roomAction("ready", { ready: true });
    await roomAction("start");
  }
  const showInvite = status === "lobby" || status === "finished";
  // Offline members cannot come back, so they neither block the lobby nor count toward the wait.
  const waitingMembers = room?.members.filter((member) => member.returned || member.online) ?? [];
  const returnedCount = waitingMembers.filter((member) => member.returned).length;
  const settingsItems = room ? (game?.describeRoomSettings?.(room.room.settings) ?? []) : [];
  const editable = Boolean(room?.isHost && status === "lobby" && game?.RoomSettingsEditor);
  // The phone's one-glance summary leaves out what is switched off and the long explanations.
  const summaryItems = settingsItems.filter((item) => String(item.value) !== "Mati" && String(item.value).length <= 28);

  const themeClass = game?.themeClass ? ` ${game.themeClass}` : "";
  if (!room) {
    const joinable = preview ? preview.status !== "in_progress" && preview.playerCount < preview.maxPlayers : true;
    const pill = !preview ? null : preview.status === "in_progress" ? { tone: "warn", text: "Sedang bermain" } : preview.playerCount >= preview.maxPlayers ? { tone: "full", text: "Room penuh" } : preview.status === "finished" ? { tone: "ok", text: "Ronde selesai · bisa bergabung" } : { tone: "ok", text: "Menunggu di lobi" };
    const modeLabel = preview ? game?.roomModeLabel?.(preview.settings) ?? null : null;
    // Until the first answer arrives there is nothing to join yet, so no form is shown.
    if (!preview && !roomGone && !loadError) return <main className={`page-shell${themeClass || " catalog-page"}`}><SiteHeader icon={game?.key} /><LoadingScreen icon={game?.key} title={`Membuka room ${code}…`} hint={connection} back={{ href: "/", label: "Ke katalog" }} /></main>;
    // Platform colours here: the code form follows the site theme, which a one-theme game would clash with.
    if (roomGone) return <main className="page-shell catalog-page"><SiteHeader />
      <StatusScreen title="Room ini tidak ditemukan" text="Kodenya mungkin salah ketik, atau room sudah berakhir. Minta kode baru ke host.">
        <QuickJoinRoom inline />
        <CatalogLink className="st-button is-quiet">Kembali ke katalog</CatalogLink>
      </StatusScreen></main>;
    return <main className={`page-shell${themeClass}`}><SiteHeader icon={game?.key}><ConnectionNote label={connection} /></SiteHeader>
      <section className="lj-page">
        <div className="lj-crumbs"><CatalogLink className="lj-back">← Kembali ke katalog</CatalogLink><span>ONLINE ROOM{game ? ` · ${game.title.toUpperCase()}` : ""}</span></div>
        <div className="lj-card">
          <h1 className="lj-title">Gabung Room <span className="lj-code">{code}</span></h1>
          {preview && pill && <div className="lj-meta">
            <div className="lj-meta-row"><span className={`lj-pill ${pill.tone}`}>● {pill.text}</span>{modeLabel && <span className="lj-mode">{modeLabel}</span>}</div>
            <div className="lj-meta-row"><span className="lj-host">👑 Host: <b>{preview.hostName || "—"}</b></span><span className="lj-count">👥 <b>{preview.playerCount}/{preview.maxPlayers}</b> pemain</span></div>
          </div>}
          {(error || loadError) && <p className="error-message" role="alert">{error || loadError}</p>}
          <form className="lj-form" onSubmit={joinRoom}>
            <label className="lj-label" htmlFor="lobby-name">Nama tampilan · {PLAYER_NAME_HINT}</label>
            <input id="lobby-name" ref={nameInput} className="lj-input" maxLength={PLAYER_NAME_MAX} autoComplete="nickname" value={displayName} disabled={!joinable} onChange={(event) => setDisplayName(event.target.value)} placeholder="Nama yang dilihat teman" />
            <button className="lj-cta" disabled={busy || !isPlayerName(displayName) || !joinable}>{joinable ? "Gabung →" : preview?.status === "in_progress" ? "Permainan sedang berjalan" : "Room penuh"}</button>
          </form>
        </div>
      </section></main>;
  }

  // The lobby wears the game's own theme so it matches its catalog card and in-game screens.
  return <main className={`page-shell${game?.themeClass ? ` ${game.themeClass}` : ""}`}><SiteHeader icon={game?.key}><ConnectionNote label={connection} /></SiteHeader>
    <section className="lb-wrap">
      <div className="lb-bar"><span className="section-kicker">ONLINE ROOM{game ? ` · ${game.title.toUpperCase()}` : ""}</span>{room && <span className="lb-state">{status === "finished" ? "Ronde selesai" : status === "in_progress" ? "Permainan berjalan" : "Menunggu pemain"}</span>}</div>
      {!room || status !== "lobby" ? null : <section className="setup-card lb-card lb-guide" aria-labelledby="lb-guide-title">
        <div>
          <h2 id="lb-guide-title">Baru di sini?</h2>
          <p className="lb-note">Bagikan kode atau tautan room, lalu setiap teman bergabung dari HP masing-masing dan menekan Siap. {room.isHost ? "Setelah semua siap, tekan Mulai Permainan." : "Host memulai permainan setelah semua siap."}</p>
        </div>
        {game && <a href={`${game.setupHref}#cara-main`} target="_blank" rel="noreferrer" aria-label={`Cara Main ${game.title} (tab baru)`}><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7" /><path d="M12 17h.01" /></svg>Cara Main</a>}
      </section>}
      {!room ? null
        : <div className="lb-grid">
          {/* Phones: the editor is a bottom sheet opened from the row above the start button. It stays mounted, so a save in flight is not lost when it closes. */}
          {editable && settingsOpen && <div className="lb-sheet-shade" aria-hidden="true" onClick={() => setSettingsOpen(false)} />}
          <section className={`setup-card lb-card lb-settings${editable ? " is-sheet" : ""}${editable && settingsOpen ? " is-open" : ""}`} aria-label="Pengaturan ronde" role={settingsOpen ? "dialog" : undefined} aria-modal={settingsOpen || undefined}>
            <div className="lb-card-head"><span className="section-kicker">{editable ? "PENGATURAN RONDE" : "ATURAN RONDE AKTIF"}</span>{!room.isHost && <span className="lb-badge">Diatur oleh Host</span>}{editable && <button type="button" className="secondary-button lb-sheet-close" ref={sheetClose} onClick={() => setSettingsOpen(false)}>Simpan</button>}</div>
            {editable && game?.RoomSettingsEditor
              ? <game.RoomSettingsEditor settings={room.room.settings} playerCount={room.members.length} disabled={busy} onSave={saveSettings} onPendingChange={setSettingsPending} />
              : <>
                <div className="lb-stats">{settingsItems.map((item) => <div className="lb-stat" key={item.label}><small>{item.label}</small><strong>{item.value}</strong></div>)}</div>
                {status === "finished" && room.isHost && <p className="lb-callout">Pengaturan bisa diubah setelah semua pemain yang online kembali ke lobi. Pemain offline tidak ditunggu, atau tekan Buka lobi sekarang.</p>}
              </>}
            {/* The page's own error line sits behind the open sheet. */}
            {settingsOpen && error && <p className="error-message lb-sheet-error" role="alert">{error}</p>}
            <p className="lb-note">Setiap pemain menerima informasi rahasia sendiri. Jangan bagikan layar saat kartu dibuka.</p>
          </section>
          <section className="setup-card lb-card lb-people" aria-label="Kode room dan daftar pemain">
            {showInvite ? <div className="lb-invite">
              <button type="button" className="lb-qr" onClick={() => setQrOpen(true)} aria-label="Perbesar kode QR"><QrCode path={invitePath(room.room.code, room.inviteKey)} label="Pindai untuk bergabung" /></button>
              <div className="lb-invite-main"><span className="section-kicker">KODE ROOM</span><strong className="lb-code">{room.room.code}</strong>
                <div className="lb-invite-actions"><button type="button" className="secondary-button" onClick={() => void copyText("code", room.room.code)}>{copied === "code" ? "Tersalin ✓" : "Salin Kode"}</button><button type="button" className="secondary-button" onClick={() => void copyText("link", `${window.location.origin}${invitePath(room.room.code, room.inviteKey)}`)}>{copied === "link" ? "Tersalin ✓" : "Salin Tautan"}</button></div></div>
            </div> : <div className="lb-invite-main"><span className="section-kicker">KODE ROOM</span><strong className="lb-code">{room.room.code}</strong></div>}
            <p className="lb-count"><span>Pemain</span><b>{room.members.length}/{room.room.maxPlayers}</b></p>
            <div className="lb-roster">{room.members.map((member) => <div className={member.user_id === room.currentUserId ? "lb-row is-me" : "lb-row"} key={member.user_id} aria-label={member.user_id === room.currentUserId ? `${member.display_name} (kamu)` : undefined}>
              <span className="lb-avatar" style={colorOf(member.color) ? { background: colorOf(member.color), color: inkOn(colorOf(member.color)!) } : undefined}>{member.display_name.slice(0, 1).toUpperCase()}<i className={member.online ? "lb-online on" : "lb-online"} role="img" aria-label={member.online ? "Online" : "Offline"} /></span>
              {renaming?.userId === member.user_id
                ? <form className="lb-rename" onSubmit={(event) => { event.preventDefault(); void renameMember(member.user_id, renaming.value); }}>
                  <input className="lb-rename-input" value={renaming.value} maxLength={PLAYER_NAME_MAX} autoFocus aria-label={`Nama baru untuk ${member.display_name}`} onChange={(event) => setRenaming({ userId: member.user_id, value: event.target.value })} onKeyDown={(event) => { if (event.key === "Escape") setRenaming(null); }} />
                  <button type="submit" className="lb-rename-save" disabled={busy || !isPlayerName(renaming.value) || renaming.value.trim() === member.display_name}>Simpan</button>
                  <button type="button" className="lb-rename-cancel" disabled={busy} onClick={() => setRenaming(null)} aria-label="Batal ganti nama">✕</button>
                  {!isPlayerName(renaming.value) && <small className="lb-rename-hint">{PLAYER_NAME_ERROR}</small>}
                </form>
                : <span className="lb-name">{member.display_name}{member.user_id === room.hostUserId && <small className="lb-chip host">♛ Host</small>}{member.is_bot && <small className="lb-chip">BOT</small>}</span>}
              {(room.onlyHostRenames ? room.isHost : member.user_id === room.currentUserId) && (status === "lobby" || status === "finished") && renaming?.userId !== member.user_id && <button type="button" className="lb-edit" disabled={busy} aria-label={`Ganti nama ${member.display_name}`} title="Ganti nama" onClick={() => setRenaming({ userId: member.user_id, value: member.display_name })}><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg></button>}
              {room.isHost && member.is_bot && (status === "lobby" || status === "finished") && <button type="button" className="lb-edit" disabled={busy} aria-label={`Hapus ${member.display_name}`} title="Hapus bot" onClick={() => void removeBot(member.user_id)}>✕</button>}
              {room.scores && <span className="lb-score" aria-label={`Skor ${room.scores[member.user_id] ?? 0}`}>🏆 {room.scores[member.user_id] ?? 0}</span>}
              {status === "finished"
                ? <span className={member.returned ? "lb-pill ready" : "lb-pill"}>{member.returned ? "Di lobi ✓" : member.online ? "Belum kembali" : "Offline"}</span>
                : <span className={isReady(member) ? "lb-pill ready" : "lb-pill"}>{isReady(member) ? "Siap ✓" : "Belum siap"}</span>}
            </div>)}
            {room.members.length < minPlayers && Array.from({ length: Math.min(2, minPlayers - room.members.length) }, (_, index) => <div className="lb-row lb-empty" key={`empty-${index}`}>Menunggu pemain lain…</div>)}</div>
            {room.isHost && room.botsSupported && (status === "lobby" || status === "finished") && room.members.length < room.room.maxPlayers && <button type="button" className="secondary-wide" disabled={busy} onClick={() => void roomAction("bots")}>+ Tambah bot</button>}
            {colorChoices.length > 0 && me && (status === "lobby" || status === "finished") && <div className="lb-colors" role="radiogroup" aria-label="Warna kartumu">
              <span className="field-label">Warna kartumu</span>
              <div className="lb-color-row">{colorChoices.map((choice) => {
                const holder = room.members.find((member) => member.color === choice.key);
                const mine = holder?.user_id === me.user_id;
                return <button key={choice.key} type="button" role="radio" aria-checked={mine} className={mine ? "lb-color on" : "lb-color"} style={{ background: choice.hex, color: inkOn(choice.hex) }} disabled={busy || Boolean(holder && !mine)} aria-label={holder && !mine ? `${choice.label} (dipakai ${holder.display_name})` : choice.label} title={holder && !mine ? `Dipakai ${holder.display_name}` : choice.label} onClick={() => { if (!mine) void roomAction("color", { color: choice.key }); }}>{mine ? "✓" : holder ? "🔒" : ""}</button>;
              })}</div>
            </div>}
            <div className="lb-actions">
              {editable && <button type="button" ref={sheetRow} className="lb-settings-row" aria-haspopup="dialog" onClick={() => setSettingsOpen(true)}>
                <span className="lb-settings-sum"><b>Pengaturan game</b><small>{settingsPending ? "Menyimpan…" : summaryItems.map((item) => `${item.label}: ${item.value}`).join(" · ")}</small></span>
                <span className="lb-settings-change">Ubah</span>
              </button>}
              {status === "lobby" && !room.isHost && <button className={me?.is_ready ? "lb-btn lb-ready on" : "lb-btn lb-ready"} disabled={busy || (!me?.is_ready && !assets.ready)} onClick={() => void roomAction("ready", { ready: !me?.is_ready })}>{me?.is_ready ? "BATAL SIAP" : assets.ready || !assets.total ? "SIAP" : assetLabel}</button>}
              {status === "lobby" && room.isHost && (hostCanStart
                ? <button className="lb-btn lb-start" disabled={busy || !assets.ready} onClick={() => void startAsHost()}>{assets.ready || !assets.total ? "MULAI PERMAINAN →" : assetLabel}</button>
                : hostBlocker
                  ? <button className="lb-btn lb-start" disabled>{hostBlocker}</button>
                  : <p className="status-note" role="status">{notReady.length === 1 ? `${notReady[0]!.display_name} belum siap (${readyTally})` : `${readyTally} pemain siap`}</p>)}
              {status === "lobby" && assets.failed > 0 && <p className="status-note" role="status">Sebagian aset belum termuat. Permainan tetap bisa dimulai.</p>}
              {status === "finished" && room.isHost && <>
                <button className="lb-btn lb-start" disabled>{`MENUNGGU SEMUA KEMBALI KE LOBI (${returnedCount}/${waitingMembers.length})`}</button>
                <button type="button" className="secondary-wide" disabled={busy} onClick={() => void roomAction("return", { force: true })}>Buka lobi sekarang</button>
              </>}
              {status === "finished" && !room.isHost && <p className="status-note">Menunggu semua pemain kembali ke lobi ({returnedCount}/{waitingMembers.length}). Setelah itu host dapat mengubah pengaturan dan memulai ronde baru.</p>}
              {room.isHost && game?.tvSetupHref && <div className="tv-pairing">
                {room.tvConnected ? <p className="status-note">Layar TV terhubung ✓ · suara moderator diputar di TV</p> : !tvOpen ? <button className="secondary-wide" disabled={busy} onClick={() => setTvOpen(true)}>Hubungkan layar TV (opsional)</button> : <form className="tv-link-form" onSubmit={(event) => void claimTvLink(event)}>
                  <p className="tv-link-help">Di TV, buka halaman game ini lalu pilih <strong>Jadikan device ini TV</strong>. TV menampilkan kode dan QR: pindai QR-nya dari sini, atau ketik kodenya.</p>
                  {tvScanning ? <TvQrScanner onCode={(linkCode) => void claimTvCode(linkCode)} onClose={() => setTvScanning(false)} />
                    : <button type="button" className="secondary-wide tv-scan-open" disabled={busy} onClick={() => { setError(""); setTvScanning(true); }}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8V6a2 2 0 0 1 2-2h2" /><path d="M16 4h2a2 2 0 0 1 2 2v2" /><path d="M20 16v2a2 2 0 0 1-2 2h-2" /><path d="M8 20H6a2 2 0 0 1-2-2v-2" /><path d="M7 12h10" /></svg>Pindai QR di TV</button>}
                  <label className="tv-link-label" htmlFor="tv-link-code">Kode di layar TV</label>
                  <div className="tv-link-row">
                    <input id="tv-link-code" className="tv-link-input" inputMode="numeric" autoComplete="off" maxLength={6} value={tvLinkCode} onChange={(event) => setTvLinkCode(event.target.value.replace(/[^0-9]/g, "").slice(0, 6))} placeholder="123456" />
                    <button className="lb-btn lb-start tv-link-submit" disabled={busy || tvLinkCode.length !== 6}>Hubungkan</button>
                  </div>
                  {tvCode ? <p className="status-note">Atau di TV pilih <strong>Ketik kode dari HP host</strong> (halaman <strong>{typeof window === "undefined" ? game.tvSetupHref : `${window.location.origin}${game.tvSetupHref}`}</strong>), lalu masukkan kode room <strong>{room.room.code}</strong> dan kode TV <strong className="tv-code">{tvCode.code}</strong> (berlaku {tvCode.minutes} menit).</p>
                    : <button type="button" className="tv-link-alt" disabled={busy} onClick={() => void createTvCode()}>TV tidak bisa menampilkan kode? Buat kode untuk diketik di TV</button>}
                </form>}
              </div>}
            </div>
            <div className="lb-leave-zone"><button type="button" className="lb-exit" disabled={busy} onClick={() => setLeaveOpen(true)}><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="M16 17l5-5-5-5" /><path d="M21 12H9" /></svg>Keluar dari Room</button></div>
            {(error || loadError) && <p className="error-message" role="alert">{error || loadError}</p>}
          </section>
        </div>}
    </section>
    {hostNotice && <div className="lb-modal" role="alertdialog" aria-modal="true" aria-labelledby="lb-host-title" onClick={() => setHostNotice(false)}><div className="lb-modal-card lb-confirm lb-host-notice" onClick={(event) => event.stopPropagation()}>
      <span className="lb-host-icon" aria-hidden="true">♛</span>
      <h2 id="lb-host-title">Kamu adalah Host sekarang</h2>
      <p>Host sebelumnya keluar dari room. Kamu kini mengatur pengaturan ronde dan memulai permainan.</p>
      <div className="lb-confirm-actions"><button type="button" className="lb-btn lb-start" autoFocus onClick={() => setHostNotice(false)}>Mengerti</button></div>
    </div></div>}
    {leaveOpen && room && <div className="lb-modal" role="alertdialog" aria-modal="true" aria-labelledby="lb-leave-title" onClick={() => setLeaveOpen(false)}><div className="lb-modal-card lb-confirm" onClick={(event) => event.stopPropagation()}>
      <h2 id="lb-leave-title">Keluar dari room?</h2>
      <p>{room.isHost ? (room.members.length > 1 ? "Kamu host. Jika keluar, peran host pindah ke pemain lain dan room tetap berjalan untuk mereka." : "Kamu pemain terakhir. Jika keluar, room ini ditutup.") : "Kamu akan keluar dari room ini dan kembali ke katalog."}</p>
      <div className="lb-confirm-actions"><button type="button" className="secondary-button" onClick={() => setLeaveOpen(false)}>Tetap di room</button><button type="button" className="lb-btn lb-danger" disabled={busy} onClick={() => void confirmLeave()}>Ya, keluar</button></div>
    </div></div>}
    {qrOpen && room && <div className="lb-modal" role="dialog" aria-modal="true" aria-label="Kode QR room" onClick={() => setQrOpen(false)}><div className="lb-modal-card" onClick={(event) => event.stopPropagation()}><QrCode path={invitePath(room.room.code, room.inviteKey)} label={`Room ${room.room.code}`} /><button type="button" className="secondary-button" onClick={() => setQrOpen(false)}>Tutup</button></div></div>}
    </main>;
}
