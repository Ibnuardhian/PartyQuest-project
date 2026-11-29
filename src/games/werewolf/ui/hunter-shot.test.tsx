import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HunterShot, type HunterShotProps } from "@/games/werewolf/ui/hunter-shot";

const player = (id: string, name: string) => ({ id, name, alive: true, hasAfkPenalty: false, death: null, canVote: true }) as never;
const names: Record<string, string> = { p1: "Ayu", p2: "Budi", p3: "Citra", p4: "Dimas" };

function render(overrides: Partial<HunterShotProps> = {}) {
  return renderToStaticMarkup(<HunterShot
    meId="p1"
    targets={[player("p2", "Budi"), player("p3", "Citra"), player("p4", "Dimas")]}
    votes={[{ voterId: "p2", targetId: "p1", weight: 1 }, { voterId: "p3", targetId: "p1", weight: 1 }, { voterId: "p4", targetId: null, weight: 1 }]}
    nameOf={(id) => (id ? names[id] ?? "—" : "—")}
    busy={false}
    onShoot={async () => {}}
    secondsLeft={8}
    windowSeconds={15}
    {...overrides}
  />);
}

describe("HunterShot", () => {
  it("replaces the generic eliminated card with a compact banner and keeps the shot button disabled until a target is picked", () => {
    const html = render();
    expect(html).toContain("NAPAS TERAKHIR PEMBURU");
    expect(html).toContain("Pilih satu pemain untuk ikut gugur bersamamu sebelum waktu habis.");
    expect(html).not.toContain("KAMU TELAH TERELIMINASI");
    expect(html).toMatch(/<button type="button"[^>]*disabled=""[^>]*>Pilih target dulu<\/button>/);
    expect(html).not.toContain("is-selected");
  });

  it("tucks the vote breakdown into a closed accordion and marks the players who voted against the Hunter", () => {
    const html = render();
    expect(html).toContain("Lihat rincian voting");
    expect(html).not.toMatch(/<details[^>]*open/);
    expect(html.match(/Memilihmu/g)).toHaveLength(2);
    expect(html).toContain("tidak memilih");
  });

  it("shows the night result instead when the Hunter fell overnight", () => {
    const html = render({ votes: null, nightResult: "Korban semalam: Ayu." });
    expect(html).toContain("Korban semalam: Ayu.");
    expect(html).not.toContain("Lihat rincian voting");
    expect(html).not.toContain("Memilihmu");
  });

  it("shrinks the red bar with the time left, and keeps it full while the narrator is still talking", () => {
    expect(render({ secondsLeft: 8, windowSeconds: 16 })).toContain("width:50.0%");
    expect(render({ secondsLeft: 3, windowSeconds: 15, speaking: true })).toContain("width:100.0%");
  });

  it("says so when nobody can be targeted", () => {
    expect(render({ targets: [] })).toContain("Tidak ada target yang dapat dipilih.");
  });
});
