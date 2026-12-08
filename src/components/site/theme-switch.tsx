"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { parsePreference, resolveTheme, THEME_STORAGE_KEY, type ThemePreference } from "@/lib/theme";

const LIGHT_QUERY = "(prefers-color-scheme: light)";
const listeners = new Set<() => void>();

function readPreference(): ThemePreference {
  return parsePreference(document.documentElement.dataset.themePref);
}

function apply(preference: ThemePreference) {
  const root = document.documentElement;
  root.dataset.themePref = preference;
  root.dataset.theme = resolveTheme(preference, window.matchMedia(LIGHT_QUERY).matches);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

const OPTIONS: Array<{ value: ThemePreference; label: string; icon: ReactNode }> = [
  { value: "light", label: "Terang", icon: <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></svg> },
  { value: "dark", label: "Gelap", icon: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" /></svg> },
  { value: "system", label: "Ikuti sistem", icon: <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></svg> },
];

/** Light → dark → system → light. */
const NEXT: Record<ThemePreference, ThemePreference> = { light: "dark", dark: "system", system: "light" };

/** One button that cycles light, dark, and system for the platform pages; the choice is remembered on this device. */
export function ThemeSwitch() {
  const preference = useSyncExternalStore(subscribe, readPreference, () => "system" as ThemePreference);

  // While following the system, flip with it live (e.g. the phone's evening dark mode).
  useEffect(() => {
    if (preference !== "system") return;
    const query = window.matchMedia(LIGHT_QUERY);
    const onChange = () => apply("system");
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, [preference]);

  function cycle() {
    const value = NEXT[preference];
    try { localStorage.setItem(THEME_STORAGE_KEY, value); } catch { /* private mode: still applies for this visit */ }
    apply(value);
  }

  const current = OPTIONS.find((option) => option.value === preference) ?? OPTIONS[2]!;
  const next = OPTIONS.find((option) => option.value === NEXT[preference])!;
  return <button type="button" className="theme-switch" aria-label={`Tema: ${current.label}. Ketuk untuk beralih ke ${next.label}`} title={`Tema: ${current.label} (ketuk untuk ${next.label})`} onClick={cycle}>
    {current.icon}<span className="theme-switch-label">{current.label}</span>
  </button>;
}
