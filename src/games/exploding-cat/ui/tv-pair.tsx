"use client";

import "./exploding-cat.css";
import { TvPairScreen } from "@/components/tv/tv-pair-screen";
import { EXPLODING_CAT_TV_PATH } from "@/games/exploding-cat/paths";

/** TV / laptop pairing for Exploding Cat: the TV shows a code and QR code for the host's phone (typing is the fallback). */
export default function ExplodingCatTvPair() {
  return <TvPairScreen gameKey="exploding-cat" themeClass="ec-theme" tvPath={EXPLODING_CAT_TV_PATH}
    description="TV menampilkan meja: giliran, tumpukan tarik dan buang, serta pemain. Kartu di tangan tetap di HP."
    footerLeft="EXPLODING CAT · TV" footerRight="Layar baca-saja" />;
}
