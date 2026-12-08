import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { lobbySeatCount, lobbyStatus, TvLobby, type TvLobbyMember } from "@/games/nine-lives/ui/tv-lobby";

const member = (name: string, extra: Partial<TvLobbyMember> = {}): TvLobbyMember => ({ name, online: true, ready: false, color: null, isHost: false, ...extra });

describe("TV waiting lobby", () => {
  it("draws at least 4 seats, one free seat after the last player, and never more than the room holds", () => {
    expect(lobbySeatCount(0, 8)).toBe(4);
    expect(lobbySeatCount(3, 8)).toBe(4);
    expect(lobbySeatCount(4, 8)).toBe(5);
    expect(lobbySeatCount(8, 8)).toBe(8);
    expect(lobbySeatCount(2, 3)).toBe(3);
  });

  it("names what still blocks the start: players, then readiness, then the host's button", () => {
    expect(lobbyStatus([member("Ayu", { isHost: true })], 2)).toEqual({ tone: "wait", text: "Butuh 1 pemain lagi untuk mulai" });
    expect(lobbyStatus([member("Ayu", { isHost: true, ready: true }), member("Budi")], 2)).toEqual({ tone: "wait", text: "Menunggu semua pemain menekan Tandai Siap (1/2 siap)" });
    expect(lobbyStatus([member("Ayu", { isHost: true, ready: true }), member("Budi", { ready: true })], 2)).toEqual({ tone: "ready", text: "Siap dimulai. Ayu tinggal menekan Mulai Permainan di HP-nya." });
  });

  it("shows the code once, each player's colour and the host badge, and the free seats", () => {
    const html = renderToStaticMarkup(<TvLobby code="XLRYKE" members={[member("Ayu", { isHost: true, color: "ungu" }), member("Budi", { color: "biru", ready: true })]} minPlayers={2} maxPlayers={8} />);
    expect(html.match(/XLRYKE<\/strong>/g)).toHaveLength(1);
    expect(html).toContain("LOBI TERBUKA · 2–8 PEMAIN");
    expect(html).toContain("Pemain bergabung <span>(2 / 8)</span>");
    expect(html).toContain("--seat:#7C3AED");
    expect(html).toContain("HOST");
    expect(html).toContain("+ Menunggu pemain · Kursi #3");
    expect(html).toContain("+ Menunggu pemain · Kursi #4");
    expect(html).not.toContain("Kursi #5");
    expect(html).toContain("Scan QR pakai kamera HP untuk ambil 4 kartumu");
  });
});
