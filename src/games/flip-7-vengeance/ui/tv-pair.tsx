"use client";

import "./card-face.css";
import "./flip-7-vengeance.css";
import { TvPairScreen } from "@/components/tv/tv-pair-screen";
import { FLIP_7_VENGEANCE_TV_PATH } from "@/games/flip-7-vengeance/paths";

/** TV / laptop pairing for Flip 7: Vengeance: the TV shows a code and QR code for the host's phone (typing is the fallback). */
export default function Flip7VengeanceTvPair() {
  return <TvPairScreen gameKey="flip-7-vengeance" themeClass="f7v-theme" tvPath={FLIP_7_VENGEANCE_TV_PATH}
    description="TV menampilkan papan semua pemain, skor, dan kartu terbuka tanpa menyembunyikan apa pun."
    footerLeft="FLIP 7: VENGEANCE · TV" footerRight="Layar baca-saja" />;
}
