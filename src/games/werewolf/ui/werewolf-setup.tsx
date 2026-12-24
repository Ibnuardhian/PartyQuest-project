"use client";

import "./werewolf.css";
import "./landing.css";
import { useState } from "react";
import { LandingBand, LandingFinal, LandingHero, LandingPage, LandingPlayBand, LandingRules, LandingSteps, RoomForm } from "@/components/landing/landing";
import { TvDeviceSection } from "@/components/tv/tv-device-section";
import { AccentPill, GameCardHeading, GameCardSection, GameLinkButton } from "@/components/ui/game-ui";
import { RulesSheet } from "@/components/ui/rules-sheet";
import { CLASSIC_MAX_PLAYERS, CLASSIC_MIN_PLAYERS } from "@/games/werewolf/contract";
import { WEREWOLF_ONUW_PATH, WEREWOLF_TV_PATH, WEREWOLF_VOICE_PILOT_PATH } from "@/games/werewolf/paths";
import { CLASSIC_ROLE_INFO } from "@/games/werewolf/roles";
import { QUICK_RULES, RULE_SECTIONS } from "@/games/werewolf/rules";
import { RoleFlipGrid, SIDES } from "@/games/werewolf/ui/role-flip-grid";

const NAV_LINKS = [
  { href: "#permainan", label: "Permainan" },
  { href: "#cara-main", label: "Cara Main" },
  { href: "#role", label: "Role" },
];

const ROLES = Object.values(CLASSIC_ROLE_INFO);
/** The three sides of the role dialog, counted from the roster. */
const FACTIONS = SIDES.map((side) => {
  const roles = ROLES.filter((role) => role.alignment === side.alignment);
  return { ...side, count: roles.length, examples: roles.slice(0, 3).map((role) => role.name).join(", ") };
});

const STEPS = [
  {
    title: "Malam",
    text: "Narator memanggil role satu per satu. Werewolf memilih mangsa, dan role warga memakai kemampuannya.",
    visual: <StepIcon><path d="M29 6a17 17 0 1 0 13 27A14 14 0 0 1 29 6z" /></StepIcon>,
  },
  {
    title: "Diskusi",
    text: "Pagi datang dan narator mengumumkan yang tersingkir. Semua yang masih hidup berdiskusi mencari Werewolf.",
    visual: <StepIcon><path d="M6 9h26v18H18l-8 7v-7H6z" /><path d="M36 18h6v18h-3v6l-8-6H21v-4" /></StepIcon>,
  },
  {
    title: "Voting",
    text: "Setiap pemain hidup memilih satu nama atau abstain. Pilihan dibuka bersamaan, dan suara terbanyak dieksekusi.",
    visual: <StepIcon><path d="M8 26h32v16H8z" /><path d="M16 26V8h16v18M20 16l3 3 6-7M4 42h40" /></StepIcon>,
  },
];

/** Werewolf landing and setup page: a village at night. Composition and timers are set by the host in the lobby. */
export default function WerewolfSetup({ showVoicePilot = false }: { showVoicePilot?: boolean }) {
  const [rulesOpen, setRulesOpen] = useState(false);
  const openRules = () => setRulesOpen(true);

  return <LandingPage className="werewolf-theme ww-setup" icon="werewolf" name="Werewolf" logo={<Logo />} links={NAV_LINKS}>
    <LandingHero
      logo={<Logo />}
      title={<>Desa ini <em>menyimpan rahasia.</em></>}
      lead="Setiap pemain punya role rahasia di HP-nya. Werewolf bersembunyi di antara warga, dan narator suara memandu malam dari HP host atau TV."
      primary={{ href: "#cara-main", label: "Cara main" }}
      secondary={{ href: "#role", label: "Lihat role" }}
      sticker="Tidak perlu moderator"
      visual={<Village />}
    />

    <LandingPlayBand
      fit
      title="Main online sekarang"
      lead="Setiap pemain beraksi dari HP sendiri. Host membuat room, teman bergabung dengan kode 6 karakter."
      facts={[`${CLASSIC_MIN_PLAYERS}–${CLASSIC_MAX_PLAYERS} pemain`, "Satu HP per pemain", "Narator suara di HP host atau TV"]}
      aria-labelledby="ww-setup-title"
      aside={<>
        <TvDeviceSection href={WEREWOLF_TV_PATH} description="Putar narator & status lobi di layar besar (Mode 1)." />
        <GameCardSection>
          <GameCardHeading kicker="MODE 2 · ONUW" description="1 HP + kartu fisik untuk memandu malam dengan suara." />
          <GameLinkButton wide href={WEREWOLF_ONUW_PATH} icon={<PhoneIcon />}>Main ONUW</GameLinkButton>
        </GameCardSection>
      </>}
    >
      <RoomForm
        gameKey="werewolf"
        idPrefix="ww"
        kicker="MODE 1 · HYBRID CLASSIC"
        nameLabel="Nama tampilan"
        namePlaceholder="Nama yang dilihat teman"
        createHint="Host atur role, eliminasi, & durasi di lobi."
        errorClass="ww-alert"
      />
    </LandingPlayBand>

    <LandingBand id="permainan" tone="alt" title="Malam, diskusi, voting." lead="Tiga hal itu berulang sampai salah satu pihak menang.">
      <LandingSteps steps={STEPS} />
    </LandingBand>

    <LandingBand id="narator" tone="dark" title="Saat malam, semua layar sama gelapnya." lead="Gerak-gerik di meja tidak boleh membocorkan role siapa pun.">
      <div className="ww-lp-night">
        <figure>
          <span className="ww-lp-phones" aria-hidden="true"><i /><i /><i /></span>
          <figcaption>Ilustrasi: tiga HP di malam hari terlihat sama.</figcaption>
        </figure>
        <ul>
          <li>Narator suara berbunyi dari HP host, atau dari TV kalau tersambung.</li>
          <li>Pemain yang tidak dipanggil mengetuk mini-game di layar yang sama.</li>
          <li>Giliran sebuah role tetap berjalan walaupun pemegangnya sudah tersingkir, jadi lamanya malam tidak membocorkan siapa yang masih hidup.</li>
        </ul>
      </div>
      {/* Hidden for now: the default narrator is the ElevenLabs pack. Set WEREWOLF_VOICE_PILOT=1 to show the voice page link. */}
      {showVoicePilot && <AccentPill href={WEREWOLF_VOICE_PILOT_PATH}><SpeakerIcon /> Coba suara moderator <span aria-hidden="true">→</span></AccentPill>}
    </LandingBand>

    <LandingBand id="role" title={`Tiga kubu, ${ROLES.length} role`} lead="Role bertwist hanya ikut kalau host menyalakan mode lanjutan di lobi.">
      <ul className="ww-lp-factions">
        {FACTIONS.map((faction) => <li key={faction.tone} className={`is-${faction.tone}`}>
          <p className="ww-lp-count"><b>{faction.count}</b> role</p>
          <h3 className="lp-h3">{faction.title}</h3>
          <p>{faction.note}.</p>
          <p className="ww-lp-examples">Contoh: {faction.examples}.</p>
        </li>)}
      </ul>
      <RoleFlipGrid />
    </LandingBand>

    <LandingBand id="cara-main" tone="alt" title="Cara main">
      <LandingRules rules={QUICK_RULES} onReadAll={openRules} />
    </LandingBand>

    <LandingFinal title="Bulan sudah naik. Siapa yang kamu percaya?" lead={`Kumpulkan minimal ${CLASSIC_MIN_PLAYERS} pemain, lalu mulai malam pertama.`} onReadAll={openRules} />
    {rulesOpen && <RulesSheet gameName="Werewolf" quick={QUICK_RULES} sections={RULE_SECTIONS} onClose={() => setRulesOpen(false)} />}
  </LandingPage>;
}

/** The production lockup for dark grounds (docs/logo-games): path-only SVG, so it needs no font. */
function Logo() {
  // eslint-disable-next-line @next/next/no-img-element -- a static SVG; next/image adds nothing here
  return <img className="lp-logo" src="/icons/werewolf/logo-dark.svg" width={551} height={248} alt="Werewolf" />;
}

/** Original line-and-shape scene: stars over village roofs and pine trees. No moon: the logo beside it has one. Decorative. */
function Village() {
  return <svg className="ww-lp-village" viewBox="0 0 400 360" aria-hidden="true">
    <g className="ww-lp-stars"><circle cx="52" cy="54" r="2" /><circle cx="326" cy="38" r="2.5" /><circle cx="354" cy="142" r="2" /><circle cx="36" cy="168" r="1.5" /><circle cx="296" cy="96" r="1.5" /><circle cx="104" cy="28" r="1.5" /></g>
    <path className="ww-lp-roofs" d="M0 360V274l42-34 42 34v-18l30-24 8 6v-40h14v51l32 26v-30l36-44 36 44v22l24-18 46 36v-24h12v-20h14v30l32-24 32 26v128z" />
    <g className="ww-lp-windows"><path d="M34 286h12v16H34zM198 262h12v18h-12zM312 306h11v14h-11z" /></g>
    <path className="ww-lp-trees" d="M0 360v-48l14-30 14 30h-6l16 32h-9l11 16zm72 0 22-44h-9l19-38 19 38h-9l22 44zm150 0 17-34h-8l16-32 16 32h-8l17 34zm108 0 20-42h-9l19-40 19 40h-9l20 30v12z" />
  </svg>;
}

function StepIcon({ children }: { children: React.ReactNode }) {
  return <svg className="ww-lp-icon" viewBox="0 0 48 48" width="56" height="56">{children}</svg>;
}

function SpeakerIcon() {
  return <svg className="gx-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" /><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /></svg>;
}

function PhoneIcon() {
  return <svg className="gx-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2" /><path d="M11 18.5h2" /></svg>;
}
