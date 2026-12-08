import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { lobbySeatCount, lobbyStatus, TvWaitingLobby, type TvLobbyMember } from "@/components/tv/tv-waiting-lobby";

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


  it("uses the theme accent when a game has no room colours, and three seat columns past eight seats", () => {
    const players = Array.from({ length: 9 }, (_, index) => member(`P${index + 1}`, { isHost: index === 0 }));
    const html = renderToStaticMarkup(<TvWaitingLobby code="ABCDEF" members={players} minPlayers={5} maxPlayers={16} caption="Pindai untuk bergabung" />);
    expect(html).not.toContain("--seat");
    expect(html).toContain('class="tvl is-many"');
    expect(html).toContain("LOBI TERBUKA · 5–16 PEMAIN");
    expect(html).toContain("Kursi #10");
    expect(html).not.toContain("Kursi #11");
  });
});
