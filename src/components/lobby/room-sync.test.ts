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
    expect(second()).toBe(true);
    expect(first()).toBe(false);
  });

  it("accepts answers in order, and refuses one sent before a save", () => {
    const order = createOrder();
    const first = order.start();
    const second = order.start();
    expect(first()).toBe(true);
    order.supersede();
    expect(second()).toBe(false);
    expect(order.start()()).toBe(true);
  });
});
