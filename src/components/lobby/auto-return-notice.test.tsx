import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AUTO_RETURN_SECONDS, AutoReturnContext, AutoReturnNotice } from "@/components/lobby/auto-return-notice";

describe("AutoReturnNotice", () => {
  it("starts the countdown at 5 seconds and has no button", () => {
    expect(AUTO_RETURN_SECONDS).toBe(5);
    const html = renderToStaticMarkup(<AutoReturnNotice onReturn={() => undefined} />);
    expect(html).toContain("Kembali ke lobi otomatis dalam 5 detik");
    expect(html).not.toContain("<button");
  });

  it("stays put inside the dev sandbox, where the bench drives the game", () => {
    const html = renderToStaticMarkup(<AutoReturnContext.Provider value={false}><AutoReturnNotice onReturn={() => undefined} /></AutoReturnContext.Provider>);
    expect(html).toContain("kembali ke lobi otomatis dimatikan");
    expect(html).not.toContain("dalam 5 detik");
  });
});
