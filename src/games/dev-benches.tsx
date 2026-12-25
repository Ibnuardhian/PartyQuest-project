"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { DevGameKey } from "@/games/dev-games";

// Client only: a bench starts from the current time and patches `fetch`, so it must not render on the server.
const BENCHES: Record<DevGameKey, ComponentType> = {
  werewolf: dynamic(() => import("@/games/werewolf/dev/dev-sandbox"), { ssr: false }),
  undercover: dynamic(() => import("@/games/undercover/dev/undercover-bench"), { ssr: false }),
  "nine-lives": dynamic(() => import("@/games/nine-lives/dev/nine-lives-bench"), { ssr: false }),
  "flip-7-vengeance": dynamic(() => import("@/games/flip-7-vengeance/dev/flip-7-vengeance-bench"), { ssr: false }),
  "exploding-cat": dynamic(() => import("@/games/exploding-cat/dev/exploding-cat-bench"), { ssr: false }),
};

export default function DevBench({ gameKey }: { gameKey: DevGameKey }) {
  const Bench = BENCHES[gameKey];
  return <Bench />;
}
