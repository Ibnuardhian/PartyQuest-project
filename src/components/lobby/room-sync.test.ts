import { describe, expect, it } from "vitest";
import { createOrder, patchSettings } from "@/components/lobby/room-sync";

const answer = (status: number, body: string) => (async () => new Response(body, { status })) as typeof fetch;

describe("patchSettings", () => {
  it("returns what the server saved", async () => {
    await expect(patchSettings("ABC", { a: 1 }, answer(200, '{"data":{"settings":{"a":2}}}'))).resolves.toEqual({ a: 2 });
  });

  it("throws a readable message for a refusal, a dropped connection, and a proxy's HTML page", async () => {
    await expect(patchSettings("ABC", {}, answer(409, '{"error":{"message":"Hanya host."}}'))).rejects.toThrow("Hanya host.");
    const offline = (async () => { throw new TypeError("Failed to fetch"); }) as typeof fetch;
    await expect(patchSettings("ABC", {}, offline)).rejects.toThrow("Pengaturan belum tersimpan. Cek koneksi lalu ulangi.");
    await expect(patchSettings("ABC", {}, answer(502, "<html>Bad gateway</html>"))).rejects.toThrow("Cek koneksi");
  });
});

describe("createOrder", () => {
  it("refuses an answer that a newer one has overtaken", () => {
    const order = createOrder();
    const first = order.start();
    const second = order.start();
    expect(second()).toEqual({ redirect: false });
    expect(first()).toBeNull();
  });

  it("accepts answers in order, and refuses one sent before a save", () => {
    const order = createOrder();
    const first = order.start();
    const second = order.start();
    expect(first()).not.toBeNull();
    order.supersede();
    expect(second()).toBeNull();
    expect(order.start()()).not.toBeNull();
  });

  it("keeps the wish to follow a started game when a newer request overtakes it", () => {
    const order = createOrder();
    const poll = order.start(true);
    const after = order.start();
    expect(after()).toEqual({ redirect: true });
    expect(poll()).toBeNull();
    expect(order.start()()).toEqual({ redirect: false });
  });

  it("does not use up the wish on an answer that was sent before it", () => {
    const order = createOrder();
    const early = order.start();
    const poll = order.start(true);
    expect(early()).toEqual({ redirect: true });
    expect(poll()).toEqual({ redirect: true });
  });

  it("keeps the wish of a request a save has outdated", () => {
    const order = createOrder();
    const poll = order.start(true);
    order.supersede();
    expect(poll()).toBeNull();
    expect(order.start()()).toEqual({ redirect: true });
  });
});
