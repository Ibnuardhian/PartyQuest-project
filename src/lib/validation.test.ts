import { describe, expect, it } from "vitest";
import { displayNameSchema } from "@/lib/validation";

// Built from code points (not literal escapes) so a source formatter cannot silently normalize
// or drop the invisible/control characters under test.
const hostileCodePoints = [0x0000, 0x001f, 0x007f, 0x0090, 0x200b, 0x200c, 0x200d, 0xfeff, 0x202a, 0x202e, 0x2066, 0x2069];

describe("displayNameSchema", () => {
  it("rejects a name made only of control, zero-width, and bidi characters", () => {
    const hostile = hostileCodePoints.map((code) => String.fromCharCode(code)).join("");
    expect(displayNameSchema.safeParse(hostile).success).toBe(false);
  });

  it("cleans an embedded tab/newline and still passes", () => {
    const tab = String.fromCharCode(0x09);
    const newline = String.fromCharCode(0x0a);
    const result = displayNameSchema.safeParse(`Budi${tab}Santoso${newline}`);
    expect(result.success).toBe(true);
    if (result.success) expect(result.data).toBe("BudiSantoso");
  });

  it("passes a normal name unchanged", () => {
    const result = displayNameSchema.safeParse("Budi Santoso");
    expect(result.success).toBe(true);
    if (result.success) expect(result.data).toBe("Budi Santoso");
  });
});
