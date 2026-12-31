"use client";

import "./card-face.css";
import "./lucky-7.css";
import { TvPairScreen } from "@/components/tv/tv-pair-screen";
import { LUCKY_7_TV_PATH } from "@/games/lucky-7/paths";

/** TV / laptop pairing for Lucky 7: the TV shows a code and QR code for the host's phone (typing is the fallback). */
export default function Lucky7TvPair() {
  return <TvPairScreen gameKey="lucky-7" themeClass="l7-theme" tvPath={LUCKY_7_TV_PATH}
    description="TV menampilkan papan semua pemain, skor, dan kartu terbuka tanpa menyembunyikan apa pun."
    footerLeft="LUCKY 7 · TV" footerRight="Layar baca-saja" />;
}
