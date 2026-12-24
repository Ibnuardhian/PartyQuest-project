"use client";

import "./nine-lives.css";
import "./landing.css";
import { useState } from "react";
import { LandingBand, LandingFinal, LandingHero, LandingPage, LandingPlay, LandingRules, LandingSteps } from "@/components/landing/landing";
import { TvDeviceSection } from "@/components/tv/tv-device-section";
import { CARD_VARIANTS, DECK_SIZE } from "@/games/nine-lives/deck";
import { NINE_LIVES_TV_PATH } from "@/games/nine-lives/paths";
import { QUICK_RULES, RULE_SECTIONS } from "@/games/nine-lives/rules";
import { TOTAL_ZONES, totalZone } from "@/games/nine-lives/theme";
import { CardFace } from "@/games/nine-lives/ui/card-face";
import { RulesSheet } from "@/games/nine-lives/ui/rules-sheet";

const NAV_LINKS = [
  { href: "#permainan", label: "Permainan" },
  { href: "#cara-main", label: "Cara Main" },
  { href: "#kartu", label: "Kartu" },
];

/** A card of the real deck by its number in the master data. */
const card = (no: number) => CARD_VARIANTS.find((variant) => variant.no === no)!;

const HERO_CARDS = [card(1), card(11), card(4), card(29)];

/** One sample per kind for the flip gallery. */
const GALLERY = [1, 17, 26, 3, 11, 12, 28, 29].map(card);

/** The special cards of the dark panel, explained by the rules sheet's own "NAME: text" items. */
const SPECIAL_CARD_NO: Record<string, number> = { REVERSE: 3, SKIP: 11, "SET KE 0": 28, "SET KE 9": 29, "CURI 9": 4 };
const SPECIALS = RULE_SECTIONS.find((section) => section.id === "kartu-khusus")!.items.map((item) => {
  const at = item.indexOf(": ");
  const name = item.slice(0, at);
  return { name, text: item.slice(at + 2), card: card(SPECIAL_CARD_NO[name]) };
});

/** Table totals 0 to 9, then one step over the limit, colored by the same zones as the game. */
const METER = Array.from({ length: 11 }, (_, total) => total);

const STEPS = [
  {
    title: "Mainkan",
    text: "Pilih satu kartu dari tanganmu dan buang ke Pot. Kalau totalnya masih aman, ambil 1 kartu dari Deck.",
    visual: <><CardFace card={card(17)} size="sm" /><CardFace card={card(20)} size="sm" /></>,
  },
  {
    title: "Jaga total",
    text: "Total meja harus tetap 9 atau kurang. Kartu minus menurunkannya, dan SET KE 0 mengosongkannya.",
    visual: <span className="nl-lp-total" style={{ borderColor: TOTAL_ZONES.warning.color, background: TOTAL_ZONES.warning.background, color: TOTAL_ZONES.warning.text }}><b>7</b>{TOTAL_ZONES.warning.label}</span>,
  },
  {
    title: "Curi poin",
    text: "Total 10 atau lebih berarti meledak. Pemain sebelummu mengambil 4 kartu poinmu dan seluruh isi Pot.",
    visual: <span className="nl-lp-loot"><i /><i /><i /><i /><b>+4</b></span>,
  },
];

/** Nine Lives landing and setup page. The chess-clock length is set by the host in the lobby; colors are picked there too. */
export default function NineLivesSetup() {
  const [rules, setRules] = useState(false);
  const openRules = () => setRules(true);

  return <LandingPage className="nine-lives-theme nl-setup" icon="nine-lives" name="Nine Lives" logo={<Logo />} links={NAV_LINKS}>
    <LandingHero
      logo={<Logo />}
      title={<>Hitung sampai 9, <em>jangan sampai meledak!</em></>}
      lead="Mainkan satu kartu tiap giliran dan jaga total meja tetap 9 ke bawah. Yang membuat total lewat 9 meledak, dan kartu poinnya dicuri."
      primary={{ href: "#cara-main", label: "Cara main" }}
      secondary={{ href: "#kartu", label: "Lihat kartunya" }}
      sticker="Edisi Indonesia: HP + TV"
      visual={<div className="nl-lp-nine" aria-hidden="true">
        <b>9</b>
        {HERO_CARDS.map((sample) => <span key={sample.no}><CardFace card={sample} /></span>)}
      </div>}
    />

    <LandingPlay
      gameKey="nine-lives"
      idPrefix="nl"
      kicker="ONLINE ROOM"
      nameLabel="Nama panggilan"
      namePlaceholder="Masukkan nama panggilan…"
      createHint="Host mengatur waktu bermain per pemain di lobi. Semua pemain memilih warna kartunya di lobi."
      errorClass="nl-error"
      lead="Satu HP per pemain. Host membuat room, teman bergabung dengan kode 6 karakter, dan layar TV bisa dipakai sebagai meja bersama."
      facts={["2–8 pemain", "15–20 menit", `${DECK_SIZE} kartu taktis`, "Satu HP per pemain"]}
    >
      <TvDeviceSection href={NINE_LIVES_TV_PATH} description="Buka halaman ini di laptop atau smart TV untuk menampilkan meja dan skor di layar besar. Kodenya diberikan HP host dari lobi." />
    </LandingPlay>

    <LandingBand id="permainan" tone="alt" title="Mainkan, jaga total, curi poin." lead="Kumpulkan kartu poin sebanyak mungkin. Poin hanya bertambah lewat curian.">
      <LandingSteps steps={STEPS} />
    </LandingBand>

    <LandingBand id="aksi" tone="dark" title="Aman? Tunggu kartu berikutnya." lead="Lima kartu spesial bisa membalik arah, melewati pemain, atau mengunci total di angka 9.">
      <ul className="nl-lp-specials">
        {SPECIALS.map((special) => <li key={special.name}>
          <span aria-hidden="true"><CardFace card={special.card} /></span>
          <div><h3 className="lp-h3">{special.name}</h3><p>{special.text}</p></div>
        </li>)}
      </ul>
      <figure className="nl-lp-meter">
        <figcaption><b>Ilustrasi</b> batas total meja</figcaption>
        <ol>
          {METER.map((total) => {
            const zone = TOTAL_ZONES[totalZone(total)];
            // White on the bust red is too faint for small text, so that cell uses the danger ink as its fill.
            const paint = total > 9 ? { background: TOTAL_ZONES.danger.text, color: zone.text } : { background: zone.background, color: zone.text };
            return <li key={total} style={paint}>{total > 9 ? "10+" : total}</li>;
          })}
        </ol>
        <p>0–5 {TOTAL_ZONES.safe.label}, 6–7 {TOTAL_ZONES.warning.label}, 8 {TOTAL_ZONES.critical.label}, 9 {TOTAL_ZONES.danger.label}, 10 ke atas {TOTAL_ZONES.bust.label}</p>
      </figure>
    </LandingBand>

    <LandingBand id="kartu" title="Contoh kartu" lead={`Ketuk kartu untuk membaca efeknya. Ini contoh, bukan seluruh ${DECK_SIZE} kartu.`}>
      <ul className="nl-lp-gallery">{GALLERY.map((sample) => <li key={sample.no}><FlipCard sample={sample} /></li>)}</ul>
    </LandingBand>

    <LandingBand id="cara-main" tone="alt" title="Cara main">
      <LandingRules rules={QUICK_RULES} onReadAll={openRules} />
    </LandingBand>

    <LandingFinal title="Siapa yang berani menaikkan total ke 9?" lead="Ajak minimal satu teman, buat room, dan mulai dari total 0." onReadAll={openRules} />
    {rules && <RulesSheet onClose={() => setRules(false)} />}
  </LandingPage>;
}

/** The production lockup for light grounds (docs/logo-games): path-only SVG, so it needs no font. */
function Logo() {
  // eslint-disable-next-line @next/next/no-img-element -- a static SVG; next/image adds nothing here
  return <img className="lp-logo" src="/icons/nine-lives/logo.svg" width={533} height={274} alt="Nine Lives" />;
}

function FlipCard({ sample }: { sample: (typeof CARD_VARIANTS)[number] }) {
  const [flipped, setFlipped] = useState(false);
  return <button type="button" className={flipped ? "nl-lp-flip is-flipped" : "nl-lp-flip"} aria-pressed={flipped} onClick={() => setFlipped(!flipped)}>
    <span className="nl-lp-flip-inner">
      <span className="nl-lp-flip-front" aria-hidden={flipped}><CardFace card={sample} size="lg" /></span>
      <span className="nl-lp-flip-back" aria-hidden={!flipped}><b>{sample.indonesianTitle}</b>{sample.indonesianDesc}</span>
    </span>
  </button>;
}
