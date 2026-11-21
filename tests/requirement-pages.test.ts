import { describe, expect, it } from "vitest";

import { parseContentBundle } from "../lib/content-core";
import { requirementPageIsIndexable } from "../lib/indexable";
import {
  findRequirement,
  requirementIdFromSlug,
  requirementSlug,
  requirementSpare,
} from "../lib/requirements";
import type { Requirement } from "../lib/requirements";
import { indexableEntries, sectionById } from "../lib/sitemap-entries";

import { productionContent } from "./helpers";

const bundle = parseContentBundle(productionContent());
const groups = bundle.requirementGroups;
const all = groups
  .flatMap((group) => group.requirements)
  .filter((entry) => entry.status === "active");

function requirement(overrides: Partial<Requirement> = {}): Requirement {
  return {
    id: "r-test",
    status: "active",
    name: "Test",
    type: "count",
    required: 10,
    totalAvailable: 20,
    menuPath: null,
    unlockNote: "Our own explanation.",
    notes: null,
    derivedFrom: null,
    addedIn: 1,
    verifiedIn: null,
    verification: { status: "community-reported", verifiedAt: null },
    evidence: {
      sources: ["a", "b", "c"],
      agreement: 3,
      conflicts: [],
      trophyCorroborated: false,
    },
    ...overrides,
  };
}

/* -------------------------------------------------------------------------- */
/* Slugs                                                                      */
/* -------------------------------------------------------------------------- */

describe("requirement slugs", () => {
  it("drop the internal r- prefix", () => {
    expect(requirementSlug("r-card-sets")).toBe("card-sets");
    expect(requirementIdFromSlug("card-sets")).toBe("r-card-sets");
  });

  it("round-trip every published requirement", () => {
    for (const entry of all) {
      expect(requirementIdFromSlug(requirementSlug(entry.id))).toBe(entry.id);
    }
  });

  it("are unique and URL-safe across the whole set", () => {
    const slugs = all.map((entry) => requirementSlug(entry.id));

    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) {
      expect(slug).toMatch(/^[a-z0-9][a-z0-9-]*$/);
    }
  });

  it("leave an id alone when it has no prefix", () => {
    expect(requirementSlug("story")).toBe("story");
  });

  it("find the requirement they came from", () => {
    for (const entry of all) {
      const found = findRequirement(groups, requirementSlug(entry.id));

      expect(found).not.toBeNull();
      expect(found?.requirement.id).toBe(entry.id);
      // The group comes back too, for the breadcrumb and siblings.
      expect(found?.group.requirements).toContain(entry);
    }
  });

  it("return null for a slug that is not a requirement", () => {
    expect(findRequirement(groups, "nope")).toBeNull();
    expect(findRequirement(groups, "")).toBeNull();
  });
});

/* -------------------------------------------------------------------------- */
/* The gap, which is the point of these pages                                 */
/* -------------------------------------------------------------------------- */

describe("the spare count", () => {
  it("is the difference between the total and what is needed", () => {
    expect(requirementSpare(requirement({ required: 200, totalAvailable: 277 }))).toBe(
      77,
    );
  });

  it("is zero when you need all of them", () => {
    expect(requirementSpare(requirement({ required: 42, totalAvailable: 42 }))).toBe(
      0,
    );
  });

  it("is null rather than zero when the total is unknown", () => {
    // Zero would read as "you need every one", which is a different claim
    // from "nobody knows how many there are".
    expect(requirementSpare(requirement({ totalAvailable: null }))).toBeNull();
  });

  it("never goes negative, even on contradictory data", () => {
    expect(
      requirementSpare(requirement({ required: 50, totalAvailable: 40 })),
    ).toBe(0);
  });

  it("matches the published data where a gap exists", () => {
    const vehicles = all.find((entry) => entry.id === "r-base-vehicles-scanned");

    expect(vehicles).toBeDefined();
    expect(requirementSpare(vehicles as Requirement)).toBe(77);
  });
});

/* -------------------------------------------------------------------------- */
/* Indexing                                                                   */
/* -------------------------------------------------------------------------- */

describe("the per-requirement indexing gate", () => {
  it("passes a cross-checked requirement with our own explanation", () => {
    expect(requirementPageIsIndexable(requirement())).toBe(true);
  });

  it("refuses one with no writing of ours, however well evidenced", () => {
    expect(
      requirementPageIsIndexable(
        requirement({ unlockNote: null, notes: null }),
      ),
    ).toBe(false);
  });

  it("accepts a note in place of an unlock note", () => {
    // Either field is our own writing, so either satisfies the gate.
    expect(
      requirementPageIsIndexable(
        requirement({ unlockNote: null, notes: "Our own note." }),
      ),
    ).toBe(true);
  });

  it("does not accept whitespace as writing", () => {
    expect(
      requirementPageIsIndexable(
        requirement({ unlockNote: "   ", notes: "\n" }),
      ),
    ).toBe(false);
  });

  it("refuses a single-sourced requirement", () => {
    expect(
      requirementPageIsIndexable(
        requirement({
          evidence: {
            sources: ["a"],
            agreement: 1,
            conflicts: [],
            trophyCorroborated: false,
          },
        }),
      ),
    ).toBe(false);
  });

  it("accepts one we confirmed in game, whatever its evidence block says", () => {
    expect(
      requirementPageIsIndexable(
        requirement({
          verification: {
            status: "confirmed-in-game",
            verifiedAt: "2026-11-21",
          },
          evidence: null,
        }),
      ),
    ).toBe(true);
  });

  it("indexes every published requirement, since all are cross-checked", () => {
    for (const entry of all) {
      expect(requirementPageIsIndexable(entry)).toBe(true);
    }
  });
});

/* -------------------------------------------------------------------------- */
/* Sitemap                                                                    */
/* -------------------------------------------------------------------------- */

describe("the requirements sitemap section", () => {
  const section = sectionById("requirements");

  it("lists the hub, the checker, the explainer and every requirement", () => {
    const paths = indexableEntries(section).map((entry) => entry.path);

    expect(paths).toContain("/gta-6-100-percent-completion");
    expect(paths).toContain("/stuck-at-99");
    expect(paths).toContain("/true-completion");

    for (const entry of all) {
      expect(paths).toContain(`/requirements/${requirementSlug(entry.id)}`);
    }
  });

  it("lists no page twice", () => {
    const paths = section?.entries().map((entry) => entry.path) ?? [];

    expect(new Set(paths).size).toBe(paths.length);
  });

  it("ranks the hub above its requirement pages", () => {
    const entries = section?.entries() ?? [];
    const hub = entries.find(
      (entry) => entry.path === "/gta-6-100-percent-completion",
    );
    const leaf = entries.find((entry) =>
      entry.path.startsWith("/requirements/"),
    );

    expect(hub?.priority).toBeGreaterThan(leaf?.priority ?? 1);
  });
});

/* -------------------------------------------------------------------------- */
/* Menu paths                                                                 */
/* -------------------------------------------------------------------------- */

describe("in-game menu paths", () => {
  it("are published only where a source documents one", () => {
    const withPath = all.filter((entry) => entry.menuPath !== null);

    // A handful are sourced; the rest say so on the page rather than sending
    // someone hunting through menus that may not exist. The rule, not the
    // count, is what is asserted — the count grows as paths are sourced.
    expect(withPath.length).toBeGreaterThan(0);
    expect(withPath.length).toBeLessThan(all.length);

    for (const entry of withPath) {
      // Every published path must cite something.
      expect(entry.evidence).not.toBeNull();
      expect((entry.evidence?.sources.length ?? 0)).toBeGreaterThan(0);
      // And read like a menu path rather than prose.
      expect(entry.menuPath).toMatch(/→|>/);
    }
  });

  it("say where the uncertainty lies, one way or another", () => {
    for (const entry of all.filter((e) => e.menuPath !== null)) {
      const conflicts = entry.evidence?.conflicts.length ?? 0;
      const claims = entry.evidence?.claims?.length ?? 0;

      // Either a recorded conflict (single-sourced, flagged) or a claim
      // linking footage we read. A bare path with neither is an assertion.
      expect(conflicts + claims).toBeGreaterThan(0);
    }
  });

  it("back a claim with a link and a note on what was actually visible", () => {
    for (const entry of all) {
      for (const claim of entry.evidence?.claims ?? []) {
        expect(claim.url).toMatch(/^https?:\/\//);
        expect(claim.agentNote.trim().length).toBeGreaterThan(40);
        expect(claim.checkedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
    }
  });
});
