import { describe, expect, it } from "vitest";

import { awaitingTranslation, PATHS } from "@/lib/paths";
import { getPosts } from "@/lib/posts";
import {
  indexableEntries,
  sectionById,
  SITEMAP_SECTIONS,
} from "@/lib/sitemap-entries";

/**
 * The per-type sitemaps and the complete one are generated from the same
 * table, so the thing worth testing is that the split stays faithful: no page
 * is listed twice, none is lost between sections, and nothing that failed its
 * indexing gate slips in.
 */

describe("the sitemap sections", () => {
  it("have unique, file-safe ids and a label each", () => {
    const ids = SITEMAP_SECTIONS.map((section) => section.id);

    expect(new Set(ids).size).toBe(ids.length);

    for (const section of SITEMAP_SECTIONS) {
      expect(section.id).toMatch(/^[a-z0-9-]+$/);
      expect(section.label.trim()).toBeTruthy();
      expect(sectionById(section.id)).toBe(section);
    }
  });

  it("are the only sections resolvable by id", () => {
    expect(sectionById("catalogue")).toBeDefined();
    expect(sectionById("nope")).toBeUndefined();
    expect(sectionById("")).toBeUndefined();
  });

  it("list no page twice, in a section or across them", () => {
    const paths = SITEMAP_SECTIONS.flatMap((section) =>
      section.entries().map((entry) => entry.path),
    );

    expect(new Set(paths).size).toBe(paths.length);
  });

  it("add up to the complete sitemap", () => {
    const fromSections = SITEMAP_SECTIONS.flatMap((section) =>
      indexableEntries(section).map((entry) => entry.path),
    ).sort();

    const complete = indexableEntries()
      .map((entry) => entry.path)
      .sort();

    expect(fromSections).toEqual(complete);
  });

  it("list only pages that passed their indexing gate", () => {
    for (const entry of indexableEntries()) {
      expect(entry.indexable).toBe(true);
    }
  });

  it("give every listed page a root-relative path and a sane priority", () => {
    for (const section of SITEMAP_SECTIONS) {
      for (const entry of section.entries()) {
        expect(entry.path.startsWith("/")).toBe(true);
        expect(entry.path).not.toContain("undefined");
        expect(entry.path).not.toContain("null");
        expect(entry.priority).toBeGreaterThan(0);
        expect(entry.priority).toBeLessThanOrEqual(1);
      }
    }
  });

  it("cover every section of the site that has its own pages", () => {
    const ids = SITEMAP_SECTIONS.map((section) => section.id);

    expect(ids).toEqual([
      "core",
      "requirements",
      "missions",
      "collectibles",
      "cards",
      "vehicles",
      "catalogue",
      "activities",
      "regions",
      "legal",
      "trophies",
      "posts",
    ]);
  });

  it("always keep the home page and how-it-works listed", () => {
    // Against the section's own entries, not the published ones: /how-it-works
    // and /overlay-setup are still in English and so are held back by
    // awaitingTranslation(). What this guards is that they are never dropped
    // from the sitemap's definition, which is a different mistake.
    const core = (sectionById("core")?.entries() ?? []).map(
      (entry) => entry.path,
    );

    expect(core).toContain("/");
    expect(core).toContain("/como-funciona");
  });

  it("never publish a URL whose page is still in English", () => {
    // The rule that keeps the sitemap and the robots tag from contradicting
    // each other. buildPageMetadata applies the same gate, so a page listed
    // here while carrying noindex means the two have come apart.
    const published = indexableEntries().map((entry) => entry.path);

    // A floor, so an empty sitemap cannot pass. It was 400 while every rare
    // car was listed; it dropped when only the cross-checked ones stayed
    // (13 of 281), and the 102 Spanish mission pages came in.
    expect(published.length).toBeGreaterThan(200);
    for (const path of published) {
      expect(awaitingTranslation(path), `${path} is not translated`).toBe(
        false,
      );
    }
  });

  /*
   * Derived from PATHS rather than a hand-written list, because the
   * hand-written list is what let `/mapa` go missing.
   *
   * PATHS holds exactly the routes whose pages are in Spanish — that is the
   * difference between it and PENDING_PATHS — so every one of them has
   * cleared the only gate the sitemap applies site-wide, and every one should
   * be in it. The old version of this test named five hubs by hand. The map
   * was renamed into PATHS and switched to `indexable: true` in two separate
   * pieces of work, neither of which thought to come back and add a sixth
   * line here, so the site's highest-volume page shipped indexable, linked
   * from the nav, and in no sitemap. 1,058 tests passed.
   *
   * If a translated route ever genuinely should not be listed, this wants an
   * exception with the reason written next to it, not a return to naming the
   * ones that should.
   */
  it("publishes every route whose page is in Spanish", () => {
    const published = new Set(indexableEntries().map((entry) => entry.path));
    // The search page lists results for whatever was typed. It is `noindex`
    // on purpose: a search result page in a search result helps nobody.
    //
    // The guides and news indexes are listed once they have a post. Until the
    // first one of a kind is merged, that index is a page with nothing on it
    // and carries noindex, so it is left out here for the same reason.
    const NOT_LISTED: readonly string[] = [
      PATHS.search,
      ...(getPosts("guia").length === 0 ? [PATHS.guides] : []),
      ...(getPosts("noticia").length === 0 ? [PATHS.news] : []),
    ];
    const missing = Object.entries(PATHS).filter(
      ([, path]) => !published.has(path) && !NOT_LISTED.includes(path),
    );

    expect(
      missing.map(([name, path]) => `${name} (${path})`),
      "translated routes absent from every sitemap",
    ).toEqual([]);
  });
});
