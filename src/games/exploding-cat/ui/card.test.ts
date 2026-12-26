import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { bombArt } from "./card";

describe("bombArt", () => {
  it("maps every card id to a picture that exists", () => {
    for (let number = 0; number < 200; number++) expect(existsSync(join(process.cwd(), "public", bombArt(`c${number}`)))).toBe(true);
  });
});
