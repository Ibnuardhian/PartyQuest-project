import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { TvLobbyMember } from "@/components/tv/tv-waiting-lobby";
import { TvLobby } from "@/games/nine-lives/ui/tv-lobby";

const member = (name: string, extra: Partial<TvLobbyMember> = {}): TvLobbyMember => ({ name, online: true, ready: false, color: null, isHost: false, ...extra });

describe("Nine Lives TV waiting lobby", () => {
  it("shows the code once, each player's colour and the host badge, and the free seats", () => {
    const html = renderToStaticMarkup(<TvLobby code="XLRYKE" members={[member("Ayu", { isHost: true, color: "ungu" }), member("Budi", { color: "biru", ready: true })]} minPlayers={2} maxPlayers={8} />);
    expect(html.match(/XLRYKE<\/strong>/g)).toHaveLength(1);
    expect(html).toContain("LOBI TERBUKA · 2–8 PEMAIN");
    expect(html).toContain("Pemain bergabung <span>(2 / 8)</span>");
    expect(html).toContain("--seat:#7C3AED");
    expect(html).toContain("HOST");
    expect(html).toContain("Menunggu pemain");
    expect(html).toContain("<span class=\"tvl-seatno\">Kursi #3</span>");
    expect(html).toContain("<span class=\"tvl-seatno\">Kursi #4</span>");
    expect(html).not.toContain("Kursi #5");
    expect(html).toContain("Scan QR pakai kamera HP untuk ambil 4 kartumu");
    expect(html).toContain('nl-tvl-corner is-tl" aria-hidden="true">0</span>');
  });
});
