"use client";

import "./exploding-cat.css";
import "./landing.css";
import { TvDeviceSection } from "@/components/tv/tv-device-section";
import { EXPLODING_CAT_TV_PATH } from "@/games/exploding-cat/paths";
import { useState } from "react";
import { LandingBand, LandingFinal, LandingHero, LandingPage, LandingPlay, LandingRules, LandingSteps } from "@/components/landing/landing";
import { RulesSheet } from "@/components/ui/rules-sheet";
import { DEFAULT_SETTINGS } from "../contract";
import { PROFILE_IDS, type CardType } from "../cards";
import { PROFILES } from "../rules";
import { CardFace } from "./card";
import { QUICK_RULES, RULE_SECTIONS } from "./rules-text";

const NAV_LINKS = [
  { href: "#permainan", label: "Permainan" },
  { href: "#kombo", label: "Kombo" },
  { href: "#cara-main", label: "Cara Bermain" },
];

const MIN_PLAYERS = Math.min(...PROFILE_IDS.map((id) => PROFILES[id].minPlayers));
const MAX_PLAYERS = Math.max(...PROFILE_IDS.map((id) => PROFILES[id].maxPlayers));

const section = (id: string) => RULE_SECTIONS.find((entry) => entry.id === id)!.items;

const fan = (...types: CardType[]) => types.map((type, index) => <CardFace key={index} type={type} small />);

/** The texts are the rules sheet's own sentences, so the page cannot say something the game does not do. */
const STEPS = [
  { title: "Main, lalu tarik", text: QUICK_RULES[0], visual: fan("see-3", "shuffle", "favor") },
  { title: "Lempar Nope", text: section("giliran")[1], visual: fan("attack", "nope", "nope") },
  { title: "Jinakkan ledakan", text: QUICK_RULES[2], visual: fan("bomb", "defuse") },
];

/** Exploding Cat landing and setup page. Edition and timers are set by the host in the lobby. */
export default function ExplodingCatSetup() {
  const [rules, setRules] = useState(false);
  const openRules = () => setRules(true);

  return <LandingPage className="ec-theme ec-setup" icon="exploding-cat" name="Exploding Cat" logo={<Logo />} links={NAV_LINKS}>
    <LandingHero
      logo={<Logo />}
      title={<>Tarik kartu, <em>jangan sampai meledak!</em></>}
      lead={QUICK_RULES[1] + " " + QUICK_RULES[3]}
      primary={{ href: "#cara-main", label: "Cara Bermain" }}
      secondary={{ href: "#kombo", label: "Lihat kombo" }}
      sticker="Satu HP per pemain"
      visual={<div className="ec-lp-fan" aria-hidden="true"><CardFace type="defuse" /><CardFace type="bomb" /><CardFace type="nope" /></div>}
    />

    <LandingPlay
      gameKey="exploding-cat"
      idPrefix="ec"
      kicker="Online Room"
      nameLabel="Nama"
      namePlaceholder="Nama panggilanmu"
      createHint="Edisi dan waktu diatur di lobi."
      errorClass="ec-error"
      createSettings={{ ...DEFAULT_SETTINGS }}
      lead="Setiap pemain memakai HP-nya sendiri. Host membuat room, teman bergabung dengan kode 6 karakter, dan host bisa menambah bot di lobi."
      facts={[`${MIN_PLAYERS}–${MAX_PLAYERS} pemain, tergantung edisi`, `${PROFILE_IDS.length} edisi`, "Bisa main dengan bot"]}
    >
      <TvDeviceSection href={EXPLODING_CAT_TV_PATH} description="Buka halaman ini di laptop atau smart TV untuk menampilkan meja di layar besar. HP pemain tinggal memegang kartu." />
    </LandingPlay>

    <LandingBand id="permainan" tone="alt" title="Main, Nope, bertahan.">
      <LandingSteps steps={STEPS} />
    </LandingBand>

    <LandingBand id="kombo" tone="dark" title="Kombo">
      <ul className="ec-lp-combos">{section("kombo").map((item) => <li key={item}>{item}</li>)}</ul>
    </LandingBand>

    <LandingBand id="cara-main" title="Cara Bermain">
      <LandingRules rules={QUICK_RULES} onReadAll={openRules} />
    </LandingBand>

    <LandingFinal title="Berani tarik kartu berikutnya?" lead="Buat room, ajak teman atau tambah bot, lalu mulai." onReadAll={openRules} />
    {rules && <RulesSheet gameName="Exploding Cat" quick={QUICK_RULES} sections={RULE_SECTIONS} onClose={() => setRules(false)} />}
  </LandingPage>;
}

/** Both lockups (path-only SVG, so they need no font); landing.css shows the one that fits the theme. */
function Logo() {
  /* eslint-disable @next/next/no-img-element -- static SVGs; next/image adds nothing here */
  return <>
    <img className="lp-logo ec-logo-light" src="/icons/exploding-cat/logo.svg" width={516} height={239} alt="Exploding Cat" />
    <img className="lp-logo ec-logo-dark" src="/icons/exploding-cat/logo-dark.svg" width={516} height={239} alt="Exploding Cat" />
  </>;
  /* eslint-enable @next/next/no-img-element */
}
