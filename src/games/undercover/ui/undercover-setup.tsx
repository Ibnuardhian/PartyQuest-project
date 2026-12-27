"use client";

import "./undercover.css";
import "./landing.css";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { LandingBand, LandingFinal, LandingHero, LandingPage, LandingPlayBand, LandingRules, LandingSteps, RoomForm } from "@/components/landing/landing";
import { GameButton, GameCardHeading, GameCardSection, GameTabs } from "@/components/ui/game-ui";
import { RulesSheet } from "@/components/ui/rules-sheet";
import { SwapPanel } from "@/components/ui/swap-panel";
import { DEFAULT_CLUE_MINUTES, type Category } from "@/games/undercover/contract";
import { undercoverGame } from "@/games/undercover/engine";
import { createLocalGameSession, LOCAL_GAME_PATH, writeLocalGameSession } from "@/games/undercover/local-session";
import { UNDERCOVER_ONLINE_SETUP_PATH, UNDERCOVER_SETUP_PATH } from "@/games/undercover/paths";
import { QUICK_RULES, RULE_SECTIONS } from "@/games/undercover/rules";
import { CategorySelect } from "@/games/undercover/ui/category-select";
import { isPlayerName, PLAYER_NAME_HINT } from "@/lib/player-name";

type SetupMode = "local" | "online";

const { minPlayers: MIN_PLAYERS, maxPlayers: MAX_PLAYERS } = undercoverGame;

const NAV_LINKS = [
  { href: "#permainan", label: "Permainan" },
  { href: "#cara-main", label: "Cara Main" },
  { href: "#peran", label: "Peran" },
];

const MODE_TABS: ReadonlyArray<{ key: SetupMode; label: string }> = [{ key: "local", label: "Pass-and-Play" }, { key: "online", label: "Online Room" }];

/** What a new room starts with; the host changes category and roles in the lobby. */
const ROOM_SETTINGS = { category: "campuran", undercoverCount: 1, mrWhiteEnabled: false, clueMinutes: DEFAULT_CLUE_MINUTES };

const section = (id: string) => RULE_SECTIONS.find((entry) => entry.id === id)!;
const VOTING_RULES = [section("voting"), section("mr-white")];

/** The role cards, explained by the rules sheet's own "NAME: text" items. */
const ROLES = section("peran").items.map((item, index) => {
  const at = item.indexOf(": ");
  return { name: item.slice(0, at), text: item.charAt(at + 2).toUpperCase() + item.slice(at + 3), tone: ["civilian", "undercover", "white"][index]! };
});

const STEPS = [
  {
    title: "Lihat kata",
    text: "Setiap pemain membuka kartunya sendiri dan menghafal katanya. Mr. White tidak mendapat kata.",
    visual: <StepIcon><rect x="12" y="6" width="24" height="36" rx="2" /><path className="uc-lp-bar" d="M17 24h14" /></StepIcon>,
  },
  {
    title: "Beri petunjuk",
    text: "Ceritakan katamu secara lisan tanpa menyebutnya. Terlalu jelas membantu penyamar, terlalu kabur membuatmu dicurigai.",
    visual: <StepIcon><path d="M5 9h28v19H18l-7 7v-7H5z" /><path d="M38 18h5v17h-3v6l-7-6H22v-3" /><path d="M13 18.5h.5M19 18.5h.5M25 18.5h.5" /></StepIcon>,
  },
  {
    title: "Voting",
    text: "Cari siapa yang memegang kata lain. Pemain dengan suara terbanyak tereliminasi.",
    visual: <StepIcon><path d="M8 26h32v16H8z" /><path d="M16 26V8h16v18M20 16l3 3 6-7M4 42h40" /></StepIcon>,
  },
];

/** Undercover landing and setup page: a noir dossier. One card holds the Pass-and-Play form and the Online Room. */
export default function UndercoverSetup() {
  const router = useRouter();
  const [setupMode, setSetupMode] = useState<SetupMode>("local");
  // The Online Room form mounts on first use (it creates the guest session) and then stays, so switching keeps what was typed.
  const [onlineOpened, setOnlineOpened] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [namesInput, setNamesInput] = useState("Alya\nBima\nCitra");
  const [category, setCategory] = useState<Category>("campuran");
  const [undercoverCount, setUndercoverCount] = useState(1);
  const [mrWhiteEnabled, setMrWhiteEnabled] = useState(false);
  const [error, setError] = useState("");
  const openRules = () => setRulesOpen(true);

  function showMode(mode: SetupMode) {
    setSetupMode(mode);
    if (mode === "online") setOnlineOpened(true);
  }

  useEffect(() => {
    const syncMode = () => showMode(new URLSearchParams(window.location.search).get("mode") === "online" ? "online" : "local");
    const initial = window.setTimeout(() => {
      syncMode();
      // A link to the Online Room lands on the form, which sits below the hero.
      if (window.location.search.includes("mode=online") && window.scrollY === 0) document.getElementById("main-online")?.scrollIntoView({ behavior: "instant" });
    }, 0);
    window.addEventListener("popstate", syncMode);
    return () => { window.clearTimeout(initial); window.removeEventListener("popstate", syncMode); };
  }, []);

  const playerCount = useMemo(() => namesInput.split(/\r?\n/).map((name) => name.trim()).filter(Boolean).length, [namesInput]);

  async function startLocalGame() {
    setError("");
    try {
      const names = namesInput.split(/\r?\n/).map((name) => name.trim()).filter(Boolean);
      const wrong = names.find((name) => !isPlayerName(name));
      if (wrong) { setError(`Nama "${wrong}" harus ${PLAYER_NAME_HINT}.`); return; }
      const session = await createLocalGameSession(undercoverGame.createInitialState(names, { category, undercoverCount, mrWhiteEnabled }));
      if (!writeLocalGameSession(session)) {
        setError("Browser tidak dapat menyimpan progres; Pass-and-Play memerlukan penyimpanan sesi tab.");
        return;
      }
      router.push(`${LOCAL_GAME_PATH}#${session.hash}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Permainan belum dapat dimulai.");
    }
  }

  function changeSetupMode(mode: SetupMode) {
    showMode(mode);
    setError("");
    // In-place tab switch: keep the URL in sync without a navigation, a flash, or a scroll reset.
    window.history.replaceState(null, "", mode === "online" ? UNDERCOVER_ONLINE_SETUP_PATH : UNDERCOVER_SETUP_PATH);
  }

  return <LandingPage className="undercover-theme uc-setup" icon="undercover" name="Undercover" logo={<Logo />} links={NAV_LINKS} playLabel="MAIN">
    <LandingHero
      logo={<Logo />}
      title={<>Seberapa jago<br />kamu <em>menyamar?</em></>}
      lead="Civilian memegang kata yang sama, Undercover memegang kata yang mirip, dan Mr. White tidak memegang kata apa pun. Beri petunjuk lisan tanpa menyebut katamu, lalu voting siapa yang berbeda."
      primary={{ href: "#cara-main", label: "Cara main" }}
      secondary={{ href: "#peran", label: "Lihat peran" }}
      sticker="Bisa satu HP untuk semua"
      visual={<Dossier />}
    />

    <LandingPlayBand
      fit
      title="Main sekarang"
      lead="Gilir satu HP di meja dengan Pass-and-Play, atau buat Online Room supaya tiap pemain memakai HP sendiri."
      facts={[`${MIN_PLAYERS}–${MAX_PLAYERS} pemain`, "15–30 menit", setupMode === "local" ? "Satu perangkat" : "Perangkat masing-masing"]}
      aria-label="Siapkan permainan"
    >
      <GameTabs id="uc-mode" label="Pilih mode permainan" tabs={MODE_TABS} value={setupMode} onChange={changeSetupMode} />
      <SwapPanel swapKey={setupMode} id="uc-mode-panel" role="tabpanel" aria-labelledby={`uc-mode-${setupMode}`}>
        <div hidden={setupMode !== "local"}>
          <GameCardSection className="uc-local">
            <GameCardHeading kicker="MODE LOKAL" title="Siapkan permainan" />
            <div>
              <label className="field-label" htmlFor="player-names">Nama pemain <span>· satu nama per baris, {PLAYER_NAME_HINT}</span></label>
              <textarea id="player-names" className="names-input" value={namesInput} onChange={(event) => setNamesInput(event.target.value)} rows={3} maxLength={360} placeholder={"Alya\nBima\nCitra"} />
              <div className="input-caption"><span>Minimal {MIN_PLAYERS}, maksimal {MAX_PLAYERS} pemain</span><span className={playerCount >= MIN_PLAYERS && playerCount <= MAX_PLAYERS ? "count-ok" : "count-warning"}>{playerCount}/{MAX_PLAYERS}</span></div>
            </div>
            <div className="form-row">
              <div className="form-field"><label className="field-label" htmlFor="category">Kategori kata</label><CategorySelect id="category" value={category} onChange={setCategory} /></div>
              <div className="form-field"><label className="field-label" htmlFor="undercover-count">Undercover</label><select id="undercover-count" value={undercoverCount} onChange={(event) => setUndercoverCount(Number(event.target.value))}>{Array.from({ length: Math.min(4, Math.max(1, playerCount - Number(mrWhiteEnabled) - 2)) }, (_, index) => index + 1).map((count) => <option key={count} value={count}>{count} orang</option>)}</select></div>
            </div>
            <label className="toggle-row"><span><strong>Tambahkan Mr. White</strong><small>Tanpa kata; menang jika menebak kata Civilian.</small></span><input type="checkbox" checked={mrWhiteEnabled} onChange={(event) => setMrWhiteEnabled(event.target.checked)} /><span className="toggle-ui" aria-hidden="true" /></label>
            <GameButton variant="primary" wide type="button" onClick={() => void startLocalGame()}>Mulai permainan</GameButton>
            {error && <p className="error-message" role="alert">{error}</p>}
            <p className="gx-hint">Kata akan dibuka bergiliran di perangkat ini. Pastikan pemain lain tidak mengintip.</p>
          </GameCardSection>
        </div>
        {onlineOpened && <div hidden={setupMode !== "online"}>
          <GameCardSection>
            <RoomForm
              gameKey="undercover"
              idPrefix="uc-online"
              kicker="MODE ONLINE"
              nameLabel="Nama tampilan"
              namePlaceholder="Nama yang dilihat teman"
              createHint="Atur kategori & role di lobi setelah room dibuat."
              errorClass="error-message"
              createSettings={ROOM_SETTINGS}
            />
            <p className="gx-hint">Sesi tamu tidak memakai email atau kata sandi.</p>
          </GameCardSection>
        </div>}
      </SwapPanel>
    </LandingPlayBand>

    <LandingBand id="permainan" tone="alt" title="Lihat, beri petunjuk, voting." lead="Petunjuk dan voting berulang sampai salah satu pihak menang.">
      <LandingSteps steps={STEPS} />
    </LandingBand>

    <LandingBand id="voting" tone="dark" title="Satu nama harus keluar." lead="Di Online Room voting dilakukan di HP masing-masing. Di Pass-and-Play, sepakati secara lisan lalu konfirmasi pemainnya di aplikasi.">
      <div className="uc-lp-vote">
        <figure>
          <Verdict />
          <figcaption>Ilustrasi: tiga suara mengarah ke satu kartu tertutup.</figcaption>
        </figure>
        <div>
          {VOTING_RULES.map((rules) => <section key={rules.id}>
            <h3 className="lp-h3">{rules.title}</h3>
            <ul>{rules.items.map((item) => <li key={item}>{item}</li>)}</ul>
          </section>)}
        </div>
      </div>
    </LandingBand>

    <LandingBand id="peran" title="Tiga peran" lead="Ketuk kartu untuk membaca perannya. Mr. White hanya ikut kalau dinyalakan.">
      <ul className="uc-lp-roles">{ROLES.map((role) => <li key={role.name}><RoleCard role={role} /></li>)}</ul>
    </LandingBand>

    <LandingBand id="cara-main" tone="alt" title="Cara main">
      <LandingRules rules={QUICK_RULES} onReadAll={openRules} />
    </LandingBand>

    <LandingFinal title="Siapa yang sedang menyamar?" lead={`Kumpulkan minimal ${MIN_PLAYERS} pemain, lalu bagikan katanya.`} playLabel="MAIN" onReadAll={openRules} />
    {rulesOpen && <RulesSheet gameName="Undercover" quick={QUICK_RULES} sections={RULE_SECTIONS} onClose={() => setRulesOpen(false)} />}
  </LandingPage>;
}

/** The production lockup for dark grounds (docs/logo-games): path-only SVG, so it needs no font. */
function Logo() {
  // eslint-disable-next-line @next/next/no-img-element -- a static SVG; next/image adds nothing here
  return <img className="lp-logo" src="/icons/undercover/logo-dark.svg" width={542} height={214} alt="Undercover" />;
}

function RoleCard({ role }: { role: (typeof ROLES)[number] }) {
  const [flipped, setFlipped] = useState(false);
  return <button type="button" className={`uc-lp-role is-${role.tone}${flipped ? " is-flipped" : ""}`} aria-pressed={flipped} onClick={() => setFlipped(!flipped)}>
    <span className="uc-lp-role-inner">
      <span className="uc-lp-role-front" aria-hidden={flipped}><i aria-hidden="true" /><b>{role.name}</b><small>Ketuk untuk membaca</small></span>
      <span className="uc-lp-role-back" aria-hidden={!flipped}><b>{role.name}</b>{role.text}</span>
    </span>
  </button>;
}

/** Original scene: three closed word cards tied by a red thread, under clue bubbles. No word or role is shown. */
function Dossier() {
  return <svg className="uc-lp-dossier" viewBox="0 0 400 320" aria-hidden="true">
    <path className="uc-lp-bubble" d="M58 18h88v42h-52l-16 16V60H58z" />
    <path className="uc-lp-bubble" d="M254 34h88v42h-20v16l-16-16h-52z" />
    <g className="uc-lp-dots"><circle cx="84" cy="39" r="4" /><circle cx="102" cy="39" r="4" /><circle cx="120" cy="39" r="4" /><circle cx="280" cy="55" r="4" /><circle cx="298" cy="55" r="4" /><circle cx="316" cy="55" r="4" /></g>
    <g transform="rotate(-10 92 208)">
      <path className="uc-lp-paper" d="M36 126h112v164H36z" />
      <path className="uc-lp-rule" d="M50 148h50M50 250h84M50 266h62" />
      <path className="uc-lp-ink" d="M50 192h84v20H50z" />
    </g>
    <g transform="rotate(10 308 208)">
      <path className="uc-lp-paper" d="M252 126h112v164H252z" />
      <path className="uc-lp-rule" d="M266 148h50M266 250h84M266 266h62" />
      <path className="uc-lp-ink" d="M266 192h84v20h-84z" />
    </g>
    <path className="uc-lp-paper" d="M140 104h120v180H140z" />
    <path className="uc-lp-rule" d="M156 128h56M156 248h88M156 264h64" />
    <path className="uc-lp-redacted" d="M156 180h88v22h-88z" />
    <path className="uc-lp-thread" d="M92 134 200 112l108 22" />
    <g className="uc-lp-pins"><circle cx="92" cy="134" r="6" /><circle cx="200" cy="112" r="6" /><circle cx="308" cy="134" r="6" /></g>
    <g transform="rotate(-7 200 226)">
      <path className="uc-lp-stamp" d="M158 214h84v24h-84z" />
      <text className="uc-lp-stamp-text" x="200" y="231" textAnchor="middle">RAHASIA</text>
    </g>
  </svg>;
}

/** Original scene for the voting panel: three seats whose threads meet on one closed card. */
function Verdict() {
  return <svg className="uc-lp-verdict" viewBox="0 0 320 240" aria-hidden="true">
    <path className="uc-lp-thread" d="M56 60 160 120M264 60 160 120M160 214v-94" />
    <g className="uc-lp-seat"><circle cx="56" cy="60" r="26" /><circle cx="264" cy="60" r="26" /><circle cx="160" cy="210" r="26" /></g>
    <path className="uc-lp-paper" d="M124 70h72v100h-72z" />
    <path className="uc-lp-redacted" d="M136 134h48v13h-48z" />
    <text className="uc-lp-unknown" x="160" y="118" textAnchor="middle">?</text>
  </svg>;
}

function StepIcon({ children }: { children: React.ReactNode }) {
  return <svg className="uc-lp-icon" viewBox="0 0 48 48" width="56" height="56">{children}</svg>;
}
