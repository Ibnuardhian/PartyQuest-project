"use client";

import "./nine-lives.css";
import { TvPairScreen } from "@/components/tv/tv-pair-screen";
import { NINE_LIVES_TV_PATH } from "@/games/nine-lives/paths";

/** TV / laptop pairing for Nine Lives: the TV shows a code and QR code for the host's phone (typing is the fallback). */
export default function NineLivesTvPair() {
  return <TvPairScreen gameKey="nine-lives" themeClass="nine-lives-theme" tvPath={NINE_LIVES_TV_PATH}
    description="TV menampilkan total meja, tumpukan, dan skor tanpa membuka kartu siapa pun."
    footerLeft="NINE LIVES · TV" footerRight="Layar baca-saja: tidak menampilkan kartu tangan" />;
}
