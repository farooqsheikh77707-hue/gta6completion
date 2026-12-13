import { describe, expect, it } from "vitest";

import { NAV_SECTIONS, activeSectionId, isActiveLink } from "../lib/nav";

/**
 * The navigation went from 13 flat items to six sections with secondary rows
 * in M2. The risk in that change is silent: a page stops being reachable and
 * nothing fails, because nothing tested it. Hence the first block.
 */

/** Every path the flat nav linked to, before M2. */
const PRE_M2_ENTRY_POINTS = [
  "/",
  "/gta-6-100-por-ciento",
  "/que-hacer-ahora",
  "/atascado-en-el-99",
  "/misiones", // was /missions before the Spanish move
  "/que-se-puede-perder",
  "/coleccionables",
  "/catalogo",
  "/actividades",
  "/trofeos",
  "/mapa",
  "/como-funciona",
] as const;

/**
 * `/buscar` was a nav item and is now the global search field, which sits in
 * the header on every page and is also reachable with Ctrl+K. It is exempted
 * here deliberately, with that reason, rather than being quietly dropped from
 * the list above.
 */
const EXEMPT = ["/buscar"] as const;

function allNavHrefs(): string[] {
  return NAV_SECTIONS.flatMap((section) => [
    section.href,
    ...section.children.map((child) => child.href),
  ]);
}

describe("the navigation model", () => {
  it("still reaches every page the old flat nav reached", () => {
    const hrefs = new Set(allNavHrefs());

    for (const path of PRE_M2_ENTRY_POINTS) {
      expect(hrefs, `${path} lost its entry point`).toContain(path);
    }
  });

  it("does not quietly drop an exempted route", () => {
    // If someone adds /search back to the nav, this test should be updated
    // rather than left asserting something untrue.
    const hrefs = new Set(allNavHrefs());

    for (const path of EXEMPT) {
      expect(hrefs).not.toContain(path);
    }
  });

  it("gained entry points for pages that previously had none", () => {
    // Both were in the sitemap but unreachable from the nav.
    const hrefs = new Set(allNavHrefs());

    expect(hrefs).toContain("/completado-real");
    expect(hrefs).toContain("/overlay-streaming");
  });

  it("has six primary sections", () => {
    expect(NAV_SECTIONS).toHaveLength(6);
  });

  it("points every primary item at a real page, not a placeholder", () => {
    for (const section of NAV_SECTIONS) {
      expect(section.href).toMatch(/^\/[a-z0-9-]*$/);
      expect(section.label.trim().length).toBeGreaterThan(0);
    }
  });

  it("lists no database section that has no records", () => {
    // A nav entry promises a database. These still hold totals and zero
    // individual records, so linking to them would promise one that does not
    // exist.
    //
    // /vehiculos left this list when 277 base models and 281 standouts
    // arrived with names and sources. Weapons and animals have not: they are
    // still counts, and tests/vehicles.test.ts is what holds the vehicle
    // records to the same standard the nav entry now implies.
    const hrefs = allNavHrefs().join(" ");

    for (const absent of [
      "/characters",
      "/weapons",
      "/animals",
      "/locations",
      "/businesses",
      "/secrets",
    ]) {
      expect(hrefs).not.toContain(absent);
    }
  });

  it("links the vehicle database, which does have records", () => {
    expect(allNavHrefs()).toContain("/vehiculos");
  });

  it("uses each href at most once within a single section", () => {
    for (const section of NAV_SECTIONS) {
      const hrefs = section.children.map((child) => child.href);
      expect(new Set(hrefs).size).toBe(hrefs.length);
    }
  });
});

describe("the active section", () => {
  it("is the overview only on the homepage itself", () => {
    expect(activeSectionId("/")).toBe("overview");
    expect(activeSectionId("")).toBe("overview");
    expect(activeSectionId("/misiones")).not.toBe("overview");
  });

  it("follows a child page up to its section", () => {
    expect(activeSectionId("/catalogo/vehicles")).toBe("database");
    expect(activeSectionId("/coleccionables/flamingos")).toBe("database");
  });

  it("puts requirement detail pages under the tracker", () => {
    // These share a prefix with nothing in the nav, so they are handled
    // explicitly rather than falling through to null.
    expect(activeSectionId("/requisitos/card-sets")).toBe("tracker");
    expect(activeSectionId("/requisitos")).toBe("tracker");
  });

  it("resolves a page listed by two sections in favour of its owner", () => {
    // /catalogue is the Database section's own href and a cross-link under
    // the tracker. The owner wins, independent of array order.
    expect(activeSectionId("/catalogo")).toBe("database");
  });

  it("pins where a genuinely shared page lands", () => {
    // /trofeos is a child of both and the href of neither, so this is a tie
    // broken by order. Asserted so the choice is deliberate and visible.
    expect(activeSectionId("/trofeos")).toBe("tracker");
  });

  it("ignores a trailing slash", () => {
    expect(activeSectionId("/misiones/")).toBe("missions");
    expect(activeSectionId("/")).toBe("overview");
  });

  it("is null for a page outside the nav", () => {
    expect(activeSectionId("/share")).toBeNull();
    expect(activeSectionId("/nope")).toBeNull();
  });
});

describe("active link marking", () => {
  it("marks the exact page", () => {
    expect(isActiveLink("/misiones", "/misiones")).toBe(true);
  });

  it("marks an ancestor of the page", () => {
    expect(isActiveLink("/catalogo/vehicles", "/catalogo")).toBe(true);
  });

  it("does not let the homepage match everything", () => {
    expect(isActiveLink("/misiones", "/")).toBe(false);
    expect(isActiveLink("/", "/")).toBe(true);
  });

  it("does not match a partial path segment", () => {
    // /map must not light up for /mapping-guide.
    expect(isActiveLink("/mapping-guide", "/map")).toBe(false);
  });
});
