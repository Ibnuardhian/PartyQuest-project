"use client";

import "./werewolf.css";
import { TvPairScreen } from "@/components/tv/tv-pair-screen";
import { WEREWOLF_TV_PATH } from "@/games/werewolf/paths";

/** TV / laptop pairing: the TV shows a code and QR code for the host's phone (typing the host's codes is the fallback). */
export default function WerewolfTvPair() {
  return <TvPairScreen gameKey="werewolf" themeClass="werewolf-theme" tvPath={WEREWOLF_TV_PATH}
    description="Setelah terhubung, suara moderator diputar di TV dan HP host diam. TV tidak menampilkan role siapa pun."
    footerLeft="WEREWOLF · TV" footerRight="Layar baca-saja: tidak menampilkan role" />;
}
