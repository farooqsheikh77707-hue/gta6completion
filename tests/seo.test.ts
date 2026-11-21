import { describe, expect, it } from "vitest";

import { clipDescription, DESCRIPTION_LIMIT, homeTitle } from "../lib/seo";

describe("description clipping", () => {
  it("leaves a short description alone", () => {
    expect(clipDescription("Short and done.")).toBe("Short and done.");
  });

  it("collapses whitespace", () => {
    expect(clipDescription("  two   spaces\nand a line  ")).toBe(
      "two spaces and a line",
    );
  });

  it("ends on a sentence where one is close enough to the limit", () => {
    // Two sentences, the second ending at 119 — past the 60% floor, so it is
    // worth keeping whole.
    const text =
      "Also listed as Geographies of Trash. " +
      "A hundred and twelve pieces spread across eleven kinds of object. " +
      "A third sentence that would push this past the limit and get cut.";

    const clipped = clipDescription(text);

    expect(clipped).toBe(
      "Also listed as Geographies of Trash. " +
        "A hundred and twelve pieces spread across eleven kinds of object.",
    );
    expect(clipped.endsWith("…")).toBe(false);
  });

  it("falls to a word boundary when the only sentence end is too early", () => {
    // One sentence ending at 58, below the floor, so keeping it whole would
    // throw away most of a usable description.
    const text =
      "A hundred and twelve pieces across eleven kinds of object. " +
      "A second sentence long enough to carry the whole thing well past the " +
      "one hundred and sixty character limit, with no full stop of its own " +
      "anywhere before the cut.";

    expect(text.length).toBeGreaterThan(DESCRIPTION_LIMIT);

    const clipped = clipDescription(text);

    expect(clipped.endsWith("…")).toBe(true);
    expect(clipped.length).toBeGreaterThan(100);
  });

  it("ends on a word with an ellipsis when no sentence end is usable", () => {
    const text = `${"word ".repeat(60)}end`;
    const clipped = clipDescription(text);

    expect(clipped.length).toBeLessThanOrEqual(DESCRIPTION_LIMIT + 1);
    expect(clipped.endsWith("…")).toBe(true);
    // Never cut mid-word: a broken word is what people judge the page by.
    expect(clipped).not.toMatch(/wo…$/);
  });

  it("ignores a sentence end too early to be worth keeping", () => {
    // A full stop at character 5 would leave a useless description, so the
    // word-boundary path should win instead.
    const text = `Yes. ${"a".repeat(40)} ${"b".repeat(40)} ${"c".repeat(100)}`;
    const clipped = clipDescription(text);

    expect(clipped).not.toBe("Yes.");
    // Clipped at the last space before the limit, which here is before a very
    // long unbroken run, so 87 is the honest best available.
    expect(clipped.length).toBeGreaterThan(80);
  });

  it("never exceeds the limit by more than the ellipsis", () => {
    for (const length of [160, 161, 200, 500]) {
      const clipped = clipDescription("x ".repeat(length));
      expect(clipped.length).toBeLessThanOrEqual(DESCRIPTION_LIMIT + 1);
    }
  });

  it("respects a custom limit", () => {
    expect(clipDescription("a".repeat(50), 20).length).toBeLessThanOrEqual(21);
  });
});

describe("the home page title", () => {
  it("stays inside what a search result shows", () => {
    const title = homeTitle("2026-11-21");

    // Google shows roughly 65 characters.
    expect(title.length).toBeLessThanOrEqual(65);
  });

  it("carries the month and year, not a day nobody searches for", () => {
    expect(homeTitle("2026-11-21")).toContain("Nov 2026");
    expect(homeTitle("2026-11-21")).not.toContain("21");
  });

  it("falls back to the plain title on an unparseable date", () => {
    expect(homeTitle("not-a-date")).toBe(
      "GTA 6 100% Completion Tracker & Checklist",
    );
  });
});
