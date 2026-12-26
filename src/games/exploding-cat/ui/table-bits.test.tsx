import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CharmStrip } from "./table-bits";

describe("CharmStrip", () => {
  it("names a charm on the playmat and leaves a nameless slot for a missing one", () => {
    const html = renderToStaticMarkup(<CharmStrip playmat={[{ type: "gold-charm" }]} />);
    expect(html).toContain("<b>Godcat</b>");
    expect(html).not.toContain("<b>Devilcat</b>");
    expect(html).toContain("Devilcat tidak ada di alas");
  });
});
