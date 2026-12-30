"use client";

import "./bot-tag.css";
import { createContext, useContext, type ReactNode } from "react";

const Context = createContext<readonly string[]>([]);

/** The absent players a bot is playing for right now (`standIns` of the view), for every `BotTag` below. */
export function StandIns({ ids, children }: { ids?: readonly string[]; children: ReactNode }) {
  return <Context.Provider value={ids ?? []}>{children}</Context.Provider>;
}

/** Sits beside a player's name while a bot stands in for them. */
export function BotTag({ id }: { id: string }) {
  return useContext(Context).includes(id) ? <span className="bot-tag" role="img" aria-label="diwakili bot" title="Diwakili bot">BOT</span> : null;
}
