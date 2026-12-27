import { describe, expect, it, vi } from "vitest";
import { createSaver, describeExplodingCatSettings } from "./room-settings-editor";

const labels = (profile: string) => describeExplodingCatSettings({ profile, nopeSeconds: 5, turnSeconds: 30 }).map((row) => row.label);

describe("describeExplodingCatSettings", () => {
  it("leaves out the packs Good vs Evil cannot use", () => {
    expect(labels("good-vs-evil").filter((label) => label.startsWith("Paket"))).toEqual([]);
    expect(labels("original").filter((label) => label.startsWith("Paket"))).toEqual(["Paket Imploding", "Paket Streaking", "Paket Barking", "Paket Zombie"]);
  });
});

describe("createSaver", () => {
  it("sends a run of taps once, never two at a time, and shows the draft until all are saved", async () => {
    vi.useFakeTimers();
    const sent: number[] = [];
    let finish = () => {};
    let shown: number | null = null;
    let busy = false;
    const saver = createSaver<number>({
      save: (next) => { sent.push(next); return new Promise<void>((resolve) => { finish = resolve; }); },
      show: (draft) => { shown = draft; },
      pending: (value) => { busy = value; },
    });
    saver.push(1, 400);
    saver.push(2, 400);
    await vi.advanceTimersByTimeAsync(400);
    expect(sent).toEqual([2]);
    saver.push(3, 400);
    await vi.advanceTimersByTimeAsync(400);
    expect(sent).toEqual([2]);
    finish();
    await vi.advanceTimersByTimeAsync(0);
    expect([sent, shown, busy]).toEqual([[2, 3], 3, true]);
    // A tap still waiting for its pause when the editor closes is sent too.
    saver.push(4, 400);
    finish();
    await vi.advanceTimersByTimeAsync(0);
    expect([shown, busy]).toEqual([4, true]);
    saver.flush();
    finish();
    await vi.advanceTimersByTimeAsync(0);
    expect([sent, shown, busy]).toEqual([[2, 3, 4], null, false]);
    vi.useRealTimers();
  });

  it("sends the newer draft after a failed save, and lets go of the draft when the last one fails too", async () => {
    const sent: number[] = [];
    const fail: Array<() => void> = [];
    let shown: number | null = null;
    let busy = false;
    const saver = createSaver<number>({
      save: (next) => { sent.push(next); return new Promise<void>((_, reject) => { fail.push(() => reject(new Error("offline"))); }); },
      show: (draft) => { shown = draft; },
      pending: (value) => { busy = value; },
    });
    const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
    saver.push(1);
    saver.push(2);
    fail[0]!();
    await settle();
    expect([sent, shown, busy]).toEqual([[1, 2], 2, true]);
    fail[1]!();
    await settle();
    expect([shown, busy]).toEqual([null, false]);
  });
});
