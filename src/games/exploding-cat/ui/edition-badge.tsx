import type { ProfileId } from "../cards";

/** One entry per base edition: the words stacked in the box, the name read aloud, and the box and text colours. */
const EDITIONS: Record<ProfileId, { words: string[]; name: string; box: string; ink: string }> = {
  original: { words: ["BASE"], name: "Original", box: "var(--ek-primary)", ink: "var(--ek-on-primary)" },
  "party-pack": { words: ["PARTY"], name: "Party Pack", box: "var(--ek-primary)", ink: "var(--ek-on-primary)" },
  "good-vs-evil": { words: ["GOD", "VS", "EVIL"], name: "Good vs Evil", box: "var(--ek-primary)", ink: "var(--ek-on-primary)" },
};

export function EditionBadge({ profile }: { profile: ProfileId }) {
  const { words, name, box, ink } = EDITIONS[profile];
  return <p className="ec-edition" style={{ "--ec-edition": box, "--ec-edition-ink": ink } as React.CSSProperties}>
    <span className="ec-sr">Edisi: {name}</span>
    {words.map((word) => <span key={word} aria-hidden="true">{word}</span>)}
  </p>;
}
