import { describe, expect, it } from "vitest";
import { describeExplodingCatSettings } from "./room-settings-editor";

const labels = (profile: string) => describeExplodingCatSettings({ profile, nopeSeconds: 5, turnSeconds: 30 }).map((row) => row.label);

describe("describeExplodingCatSettings", () => {
  it("leaves out the packs Good vs Evil cannot use", () => {
    expect(labels("good-vs-evil").filter((label) => label.startsWith("Paket"))).toEqual([]);
    expect(labels("original").filter((label) => label.startsWith("Paket"))).toEqual(["Paket Imploding", "Paket Streaking", "Paket Barking", "Paket Zombie"]);
  });
});
