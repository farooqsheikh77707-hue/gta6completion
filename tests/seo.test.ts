import { describe, expect, it } from "vitest";

import {
  buildPageMetadata,
  clipDescription,
  DESCRIPTION_LIMIT,
  homeTitle,
  vehicleCardImage,
} from "../lib/seo";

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

    // Google shows roughly 65 characters. The current title is exactly that,
    // so this is the check that stops the next edit from spilling over.
    expect(title.length).toBeLessThanOrEqual(65);
  });

  it("names all three things the site is", () => {
    // The homepage stopped competing for one keyword: the dedicated pages
    // target those better, and this one carries the brand and the scope.
    const title = homeTitle("2026-11-21");

    expect(title).toContain("GTA 6");
    // The brand stays in English: it is the name, and the domain.
    expect(title).toContain("Completion Atlas");
    /*
     * "mapa interactivo" is the phrase the Spanish results use -- both GTABase
     * and VidaExtra lead their GTA 6 map pages with it -- and "seguimiento del
     * 100%" is the tracker. The database is implied by the brand rather than
     * named: Spanish runs long enough that spelling all three out and staying
     * inside 65 characters is not possible.
     */
    expect(title).toContain("mapa interactivo");
    expect(title).toContain("seguimiento del 100%");
    // The English the title replaced, so a revert fails here.
    expect(title).not.toContain("Interactive Map");
    expect(title).not.toContain("Tracker");
  });

  it("is the same whatever the date, while the date suffix is off", () => {
    expect(homeTitle("2026-11-21")).toBe(homeTitle("not-a-date"));
  });
});

/**
 * Share cards.
 *
 * Every page used to share the same picture, which made a link to one car and
 * a link to another indistinguishable in a Discord or WhatsApp preview. The
 * cards are drawn by /api/og from our own data and our own tokens — there is
 * no photograph of any vehicle on this site, because we have no licence to
 * publish one, and the alt text is written so it never implies otherwise.
 */
describe("share cards", () => {
  const meta = (image?: ReturnType<typeof vehicleCardImage>) =>
    buildPageMetadata({
      title: "A title",
      description: "A description.",
      path: "/somewhere",
      indexable: true,
      image,
    });

  it("falls back to the site card when a page has nothing specific", () => {
    const built = meta();
    const url = built.openGraph?.images;

    expect(JSON.stringify(url)).toContain("/opengraph-image");
  });

  it("uses a page's own card for both Open Graph and Twitter", () => {
    // Both are set explicitly in buildPageMetadata, and a previous bug had
    // og:image present while twitter:image silently was not. Checking one
    // would not have caught it.
    const card = vehicleCardImage("base", "95-annis-hellion", "'95 Annis Hellion");
    const built = meta(card);

    expect(JSON.stringify(built.openGraph?.images)).toContain(
      "vehicle=base/95-annis-hellion",
    );
    expect(JSON.stringify(built.twitter?.images)).toContain(
      "vehicle=base/95-annis-hellion",
    );
  });

  it("keeps base models and one-offs apart in the URL", () => {
    // A base model and a standout can share a slug, so the kind has to be in
    // the parameter or one would serve the other's card.
    expect(vehicleCardImage("base", "cheetah", "Cheetah").url).not.toBe(
      vehicleCardImage("standout", "cheetah", "Cheetah").url,
    );
  });

  it("escapes a slug rather than trusting it", () => {
    const card = vehicleCardImage("base", "a b&c", "A B&C");
    expect(card.url).toContain("a%20b%26c");
  });

  it("gives the card the right size for a large summary", () => {
    const card = vehicleCardImage("base", "x", "X");
    expect(card.width).toBe(1200);
    expect(card.height).toBe(630);
  });

  it("writes alt text that does not claim to be a photograph", () => {
    const card = vehicleCardImage("base", "x", "Declasse Vigero");

    expect(card.alt).toContain("Declasse Vigero");
    // The card is a data card. Alt text saying "a photo of" or "image of"
    // would describe something that is not there, to the one reader who
    // cannot check.
    expect(card.alt.toLowerCase()).not.toMatch(/photo|screenshot|picture/);
  });
});
