"use client";

import type { GameCategory } from "@/games/categories";
import "./undercover.css";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { GameCatalogCard } from "@/components/catalog/game-catalog-card";
import { LOCAL_GAME_PATH, readLocalGameSession, type LocalGameSession } from "@/games/undercover/local-session";
import { UNDERCOVER_SETUP_PATH } from "@/games/undercover/paths";

export const UNDERCOVER_ACCENT = { color: "#e11d48", ink: "#fff1f2" } as const;

export function UndercoverCatalogCard({ category }: { category: GameCategory }) {
  const router = useRouter();
  const [savedSession, setSavedSession] = useState<LocalGameSession | null>(null);

  useEffect(() => {
    let cancelled = false;
    void readLocalGameSession().then((session) => { if (!cancelled) setSavedSession(session); });
    return () => { cancelled = true; };
  }, []);

  return <GameCatalogCard
    id="undercover"
    indexLabel="GAME 01"
    title="Undercover"
    tagline="Satu kata yang berbeda di antara kalian"
    genre={category}
    minPlayers={3}
    maxPlayers={12}
    description="Hampir semua pemain memegang kata yang sama. Beri petunjuk bergiliran, lalu voting siapa yang memegang kata lain."
    accentColor={UNDERCOVER_ACCENT.color}
    accentInk={UNDERCOVER_ACCENT.ink}
    bannerClassName="uc-catalog-banner"
    artwork={<>
      <span className="uc-catalog-rings" />
      {/* eslint-disable-next-line @next/next/no-img-element -- a static PNG; next/image adds nothing here */}
      <img className="gcc-art-icon" src="/icons/undercover/icon-192.png" width={192} height={192} alt="" />
    </>}
    action={{ label: savedSession ? "Lanjutkan permainan" : "Pilih game", onClick: () => router.push(savedSession ? `${LOCAL_GAME_PATH}#${savedSession.hash}` : UNDERCOVER_SETUP_PATH) }}
    secondaryAction={savedSession ? { label: "Mulai permainan baru", href: UNDERCOVER_SETUP_PATH } : undefined}
  />;
}
