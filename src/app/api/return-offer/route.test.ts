import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/return-offer/route";
import { declineReturn, findReturnOffer, restoreDroppedMember } from "@/lib/rooms/repository";

vi.mock("@/lib/auth/require-guest", () => ({ requireGuest: async () => ({ userId: "u1" }) }));
vi.mock("@/lib/rooms/repository", () => ({
  declineReturn: vi.fn(), dropAbsentMembers: vi.fn(), findReturnOffer: vi.fn(async () => null), listOpenRoomsOf: vi.fn(async () => []), restoreDroppedMember: vi.fn(),
}));

const answer = (accept: boolean) => POST(new Request("http://test/api/return-offer", { method: "POST", body: JSON.stringify({ accept, code: "ABC234" }) }));

beforeEach(() => vi.clearAllMocks());

describe("return offer answers", () => {
  it("saves a no even when the room can no longer be entered", async () => {
    expect((await answer(false)).status).toBe(200);
    expect(declineReturn).toHaveBeenCalledWith("u1", "ABC234");
  });

  it("restores only the room that was asked about", async () => {
    expect((await answer(true)).status).toBe(409);
    expect(findReturnOffer).toHaveBeenCalledWith("u1", "ABC234");
    expect(restoreDroppedMember).not.toHaveBeenCalled();
  });
});
