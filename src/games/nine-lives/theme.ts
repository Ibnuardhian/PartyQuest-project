/**
 * Nine Lives theme tokens (docs/03 §1.1, TASK-1.1): bright white and colorful. Shared by the catalog card,
 * lobby, TV, and phone screens so no screen hardcodes its own colors. CSS reads them as custom properties
 * through `themeCssVariables()`.
 */
export const NINE_LIVES_THEME = {
  canvas: "#F8FAFC",
  surface: "#FFFFFF",
  border: "#E2E8F0",
  borderStrong: "#CBD5E1",
  text: "#0F172A",
  textMuted: "#475569",
  accent: "#7C3AED",
  accentInk: "#FFFFFF",
  rainbow: ["#7C3AED", "#2563EB", "#16A34A", "#F59E0B", "#EF4444"],
  shadow: "0 8px 24px rgba(15, 23, 42, 0.08)",
} as const;

export type TotalZone = "safe" | "warning" | "critical" | "danger" | "bust";

/** Pill colors for the table total (docs/03 §1.1 and §2.2). */
export const TOTAL_ZONES: Record<TotalZone, { label: string; color: string; background: string; text: string }> = {
  safe: { label: "Aman", color: "#10B981", background: "#ECFDF5", text: "#047857" },
  warning: { label: "Waspada", color: "#F59E0B", background: "#FFFBEB", text: "#B45309" },
  critical: { label: "Kritis", color: "#F97316", background: "#FFF7ED", text: "#C2410C" },
  danger: { label: "Batas 9", color: "#EF4444", background: "#FEF2F2", text: "#B91C1C" },
  bust: { label: "MELEDAK!", color: "#EF4444", background: "#EF4444", text: "#FFFFFF" },
};

/** Safe -2…5, warning 6-7, critical 8, danger 9, bust above 9. Totals below -2 still count as safe. */
export function totalZone(total: number): TotalZone {
  if (total > 9) return "bust";
  if (total === 9) return "danger";
  if (total === 8) return "critical";
  if (total >= 6) return "warning";
  return "safe";
}

/** K2: six PRD colors plus Cyan and Lime (no red: red means bust). One per player, no duplicates in a room. */
export const PLAYER_COLORS = [
  { key: "ungu", label: "Ungu", hex: "#7C3AED" },
  { key: "biru", label: "Biru", hex: "#2563EB" },
  { key: "hijau", label: "Hijau", hex: "#16A34A" },
  { key: "kuning", label: "Kuning", hex: "#EAB308" },
  { key: "oranye", label: "Oranye", hex: "#F97316" },
  { key: "pink", label: "Pink", hex: "#EC4899" },
  { key: "cyan", label: "Cyan", hex: "#06B6D4" },
  { key: "lime", label: "Lime", hex: "#84CC16" },
] as const;

export type PlayerColorKey = (typeof PLAYER_COLORS)[number]["key"];

/** Hex of a room color key; slate for a player without a color. */
export function playerColorHex(key: string | null | undefined): string {
  return PLAYER_COLORS.find((color) => color.key === key)?.hex ?? "#64748B";
}

/** CSS custom properties for the theme root; the platform UI kit only reads --game-accent / --game-accent-ink. */
export function themeCssVariables(): Record<string, string> {
  return {
    "--game-accent": NINE_LIVES_THEME.accent,
    "--game-accent-ink": NINE_LIVES_THEME.accentInk,
    "--nl-canvas": NINE_LIVES_THEME.canvas,
    "--nl-surface": NINE_LIVES_THEME.surface,
    "--nl-border": NINE_LIVES_THEME.border,
    "--nl-border-strong": NINE_LIVES_THEME.borderStrong,
    "--nl-text": NINE_LIVES_THEME.text,
    "--nl-text-muted": NINE_LIVES_THEME.textMuted,
    "--nl-shadow": NINE_LIVES_THEME.shadow,
  };
}
