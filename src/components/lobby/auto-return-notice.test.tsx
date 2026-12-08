import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AUTO_RETURN_SECONDS, AutoReturnNotice } from "@/components/lobby/auto-return-notice";

describe("AutoReturnNotice", () => {
  it("starts the countdown at 5 seconds and has no button", () => {
    expect(AUTO_RETURN_SECONDS).toBe(5);
    const html = renderToStaticMarkup(<AutoReturnNotice onReturn={() => undefined} />);
    expect(html).toContain("Kembali ke lobi otomatis dalam 5 detik");
    expect(html).not.toContain("<button");
  });
});
