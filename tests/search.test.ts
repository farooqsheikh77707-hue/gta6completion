import { describe, expect, it } from "vitest";

import { parseContentBundle } from "../lib/content-core";
import {
  EMPTY_FILTERS,
  facetOptions,
  matchesFilters,
  normalise,
  search,
  similarity,
  SIMILARITY_THRESHOLD,
  tokenise,
  trigrams,
} from "../lib/search-core";
import type {
  SearchDocument,
  SearchFilters,
  SearchKind,
} from "../lib/search-core";
import { buildSearchIndex, buildSearchIndexFile } from "../lib/search-index";

import { productionContent } from "./helpers";

/* -------------------------------------------------------------------------- */
/* Builders                                                                   */
/* -------------------------------------------------------------------------- */

function doc(
  id: string,
  name: string,
  extra: Partial<SearchDocument> = {},
): SearchDocument {
  return {
    id,
    name,
    altNames: [],
    placeholder: null,
    spoiler: false,
    text: null,
    href: "/coleccionables",
    anchor: null,
    facets: {
      kind: "collectible",
      category: "Things",
      categorySlug: "things",
      region: null,
      chapter: null,
      character: null,
      className: null,
      group: null,
      verification: "community-reported",
    },
    location: null,
    trackedVia: null,
    trackable: true,
    ...extra,
  };
}

const NO_PROGRESS = { spoilersOn: true, checked: new Set<string>() };

function names(docs: readonly SearchDocument[], query: string): string[] {
  return search(docs, query, EMPTY_FILTERS, NO_PROGRESS).map(
    (result) => result.label,
  );
}

/* -------------------------------------------------------------------------- */
/* Normalisation and trigrams — the part Postgres has to agree with           */
/* -------------------------------------------------------------------------- */

describe("normalisation", () => {
  it("lower-cases, strips accents and collapses punctuation", () => {
    expect(normalise("Café  Del-Mar!")).toBe("cafe del mar");
    expect(normalise("Jason's  Sedán")).toBe("jason s sedan");
    expect(normalise("   ")).toBe("");
  });

  it("splits a query into tokens, dropping empties", () => {
    expect(tokenise("  cocaine   flamingos ")).toEqual([
      "cocaine",
      "flamingos",
    ]);
    expect(tokenise("!!!")).toEqual([]);
  });
});

describe("trigrams, as pg_trgm computes them", () => {
  it("pads each word with two leading spaces and one trailing space", () => {
    // show_trgm('cat') = {"  c"," ca","at ","cat"}
    expect([...trigrams("cat")].sort()).toEqual(
      ["  c", " ca", "at ", "cat"].sort(),
    );
  });

  it("treats each word separately", () => {
    // show_trgm('hello world') has grams from both words and none spanning them.
    const grams = trigrams("hello world");

    expect(grams.has("  h")).toBe(true);
    expect(grams.has("  w")).toBe(true);
    expect(grams.has("lo ")).toBe(true);
    expect(grams.has("o w")).toBe(false);
  });

  it("scores an identical string at 1 and an unrelated one at 0", () => {
    expect(similarity("flamingo", "flamingo")).toBe(1);
    expect(similarity("flamingo", "zzzz")).toBe(0);
  });

  it("puts a one-letter misspelling over the threshold", () => {
    expect(similarity("flamingos", "flamingoes")).toBeGreaterThan(
      SIMILARITY_THRESHOLD,
    );
    expect(similarity("flamingos", "flamingo")).toBeGreaterThan(
      SIMILARITY_THRESHOLD,
    );
  });

  it("is symmetric and safe on empty input", () => {
    expect(similarity("abc", "acb")).toBe(similarity("acb", "abc"));
    expect(similarity("", "abc")).toBe(0);
    expect(similarity("", "")).toBe(0);
  });
});

/* -------------------------------------------------------------------------- */
/* Ranking                                                                    */
/* -------------------------------------------------------------------------- */

describe("ranking", () => {
  const docs = [
    doc("a", "Flamingo"),
    doc("b", "Cocaine Flamingos"),
    doc("c", "Pink Flamingo Bar"),
    doc("d", "Something else", { text: "Near the flamingo statue." }),
  ];

  it("puts an exact name first and a prose-only match last", () => {
    const ranked = names(docs, "flamingo");

    expect(ranked[0]).toBe("Flamingo");
    expect(ranked[ranked.length - 1]).toBe("Something else");
    // "Pink Flamingo Bar" and "Cocaine Flamingos" are both word matches and
    // tie deliberately: Postgres stems "flamingos" to "flamingo" too, so
    // ordering them would make the two engines disagree.
    expect(ranked.slice(1, 3).sort()).toEqual([
      "Cocaine Flamingos",
      "Pink Flamingo Bar",
    ]);
  });

  it("ranks a match in our prose below every name match", () => {
    const results = search(docs, "flamingo", EMPTY_FILTERS, NO_PROGRESS);
    const last = results[results.length - 1];

    expect(last.doc.id).toBe("d");
    expect(last.matchedOn).toBe("text");
  });

  it("finds a partial word", () => {
    expect(names(docs, "flam")).toContain("Cocaine Flamingos");
  });

  it("finds a misspelling, and says that is why", () => {
    const results = search(
      [doc("a", "Flamingo")],
      "flamnigo",
      EMPTY_FILTERS,
      NO_PROGRESS,
    );

    expect(results).toHaveLength(1);
    expect(results[0].matchedOn).toBe("fuzzy");
  });

  it("treats several words as AND, not OR", () => {
    const set = [doc("a", "Cocaine Flamingos"), doc("b", "Cocaine Bricks")];

    expect(names(set, "cocaine flamingos")).toEqual(["Cocaine Flamingos"]);
  });

  it("matches alternative names, and says so", () => {
    const set = [
      doc("a", "Gator", { altNames: ["Alligator"] }),
      doc("b", "Alligator Creek"),
    ];

    const results = search(set, "alligator", EMPTY_FILTERS, NO_PROGRESS);

    // An exact hit on a known alternative name beats a prefix hit on a
    // different entity's primary name.
    expect(results[0].doc.id).toBe("a");
    expect(results[0].matchedOn).toBe("altName");
    expect(results[1].doc.id).toBe("b");
  });

  it("prefers the primary name when both match the same way", () => {
    const set = [
      doc("a", "Alligator", { altNames: [] }),
      doc("b", "Gator", { altNames: ["Alligator"] }),
    ];

    const results = search(set, "alligator", EMPTY_FILTERS, NO_PROGRESS);

    expect(results[0].doc.id).toBe("a");
    expect(results[1].doc.id).toBe("b");
  });

  it("ignores accents and case in both the query and the name", () => {
    expect(names([doc("a", "Café Del Mar")], "cafe del")).toEqual([
      "Café Del Mar",
    ]);
  });

  it("returns nothing for a query that matches nothing", () => {
    expect(names(docs, "xylophone")).toEqual([]);
  });

  it("respects the limit", () => {
    const many = Array.from({ length: 80 }, (_, i) =>
      doc(`d-${i}`, `Thing ${i}`),
    );

    expect(
      search(many, "thing", EMPTY_FILTERS, NO_PROGRESS, { limit: 10 }),
    ).toHaveLength(10);
  });

  it("is stable: equal scores sort by label then id", () => {
    const set = [doc("z", "Same"), doc("a", "Same")];
    const results = search(set, "same", EMPTY_FILTERS, NO_PROGRESS);

    expect(results.map((result) => result.doc.id)).toEqual(["a", "z"]);
  });
});

/* -------------------------------------------------------------------------- */
/* Spoilers — the rule that outranks relevance                                */
/* -------------------------------------------------------------------------- */

describe("spoiler safety", () => {
  const hidden = doc("m-1", "The Big Betrayal", {
    spoiler: true,
    placeholder: "Chapter 5 · Mission 3",
    text: "Lucia turns on the crew at the marina.",
    altNames: ["The Betrayal"],
  });

  it("never matches a hidden entity by its real name", () => {
    expect(names([hidden], "betrayal")).toEqual([]);
    expect(names([hidden], "big")).toEqual([]);
  });

  it("never matches a hidden entity by its alt name or our prose", () => {
    expect(names([hidden], "marina")).toEqual([]);
    expect(names([hidden], "lucia")).toEqual([]);
  });

  it("still finds it by its placeholder", () => {
    expect(names([hidden], "chapter 5")).toEqual(["Chapter 5 · Mission 3"]);
    expect(names([hidden], "mission 3")).toEqual(["Chapter 5 · Mission 3"]);
  });

  it("shows the placeholder, not the name, in the result", () => {
    const results = search([hidden], "chapter 5", EMPTY_FILTERS, NO_PROGRESS);

    expect(results[0].label).toBe("Chapter 5 · Mission 3");
    expect(results[0].label).not.toContain("Betrayal");
  });

  it("reveals it once spoiler mode is off", () => {
    const off = { spoilersOn: false, checked: new Set<string>() };

    expect(
      search([hidden], "betrayal", EMPTY_FILTERS, off).map(
        (result) => result.label,
      ),
    ).toEqual(["The Big Betrayal"]);
  });

  it("reveals it once it is checked off, because you have seen it", () => {
    const done = { spoilersOn: true, checked: new Set(["m-1"]) };

    expect(
      search([hidden], "betrayal", EMPTY_FILTERS, done).map(
        (result) => result.label,
      ),
    ).toEqual(["The Big Betrayal"]);
  });

  it("does not leak a near-miss on a hidden name either", () => {
    // A fuzzy match is still a match, so it must be blocked too.
    expect(names([hidden], "betrayel")).toEqual([]);
  });
});

/* -------------------------------------------------------------------------- */
/* Filters                                                                    */
/* -------------------------------------------------------------------------- */

describe("filters", () => {
  function withFilters(patch: Partial<SearchFilters>): SearchFilters {
    return { ...EMPTY_FILTERS, ...patch };
  }

  const set = [
    doc("a", "A Mission", {
      facets: {
        kind: "mission",
        category: "Chapter 1",
        categorySlug: null,
        region: "Vice City",
        chapter: "Chapter 1",
        character: null,
        className: null,
        group: null,
        verification: "confirmed-in-game",
      },
    }),
    doc("b", "A Card", {
      facets: {
        kind: "collectible",
        category: "Cards",
        categorySlug: "cards",
        region: "Leonida Keys",
        chapter: null,
        character: null,
        className: null,
        group: null,
        verification: "community-reported",
      },
    }),
    // A category page: nothing to tick, and no verification status of its own.
    doc("c", "A Category", {
      trackable: false,
      facets: { ...doc("c", "A Category").facets, verification: null },
    }),
  ];

  it("filters by kind, category, region, chapter and verification", () => {
    const only = (filters: Partial<SearchFilters>) =>
      search(set, "a", withFilters(filters), NO_PROGRESS).map(
        (result) => result.doc.id,
      );

    expect(only({ kinds: ["mission"] })).toEqual(["a"]);
    expect(only({ categories: ["Cards"] })).toEqual(["b"]);
    expect(only({ regions: ["Vice City"] })).toEqual(["a"]);
    expect(only({ chapters: ["Chapter 1"] })).toEqual(["a"]);
    expect(only({ verification: ["community-reported"] })).toEqual(["b"]);
  });

  it("filters by character, and never guesses one", () => {
    const withCharacter = [
      doc("jason-mission", "A Jason Job", {
        facets: { ...doc("x", "x").facets, character: "jason" },
      }),
      doc("lucia-mission", "A Lucia Job", {
        facets: { ...doc("x", "x").facets, character: "lucia" },
      }),
      // Untagged: not evidence that it belongs to either protagonist, so a
      // character filter must exclude it rather than assume.
      doc("untagged", "A Job"),
    ];

    const ids = (characters: string[]) =>
      search(
        withCharacter,
        "job",
        withFilters({ characters }),
        NO_PROGRESS,
      ).map((result) => result.doc.id);

    expect(ids(["jason"])).toEqual(["jason-mission"]);
    expect(ids(["lucia"])).toEqual(["lucia-mission"]);
    expect(ids(["jason", "lucia"]).sort()).toEqual([
      "jason-mission",
      "lucia-mission",
    ]);
    // No filter means everything, including the untagged one.
    expect(ids([]).length).toBe(3);
  });

  it("combines facets as AND", () => {
    expect(
      search(
        set,
        "a",
        withFilters({ kinds: ["mission"], regions: ["Leonida Keys"] }),
        NO_PROGRESS,
      ),
    ).toEqual([]);
  });

  it("filters by completion, and excludes what cannot be ticked", () => {
    const context = { spoilersOn: true, checked: new Set(["a"]) };

    const completed = search(
      set,
      "a",
      withFilters({ completion: "completed" }),
      context,
    );
    const remaining = search(
      set,
      "a",
      withFilters({ completion: "remaining" }),
      context,
    );

    expect(completed.map((result) => result.doc.id)).toEqual(["a"]);
    // "c" is a category page, so it has no completion state either way.
    expect(remaining.map((result) => result.doc.id)).toEqual(["b"]);
  });

  it("returns filtered results with no query at all, so facets browse", () => {
    const results = search(
      set,
      "",
      withFilters({ kinds: ["collectible"] }),
      NO_PROGRESS,
    );

    expect(results.map((result) => result.doc.id)).toEqual(["b", "c"]);
  });

  it("an empty facet list means no filtering on that facet", () => {
    expect(matchesFilters(set[0], EMPTY_FILTERS, false)).toBe(true);
  });
});

describe("facet options", () => {
  it("counts values and leaves out facets with none", () => {
    const options = facetOptions([
      doc("a", "A", {
        facets: { ...doc("a", "A").facets, region: "Vice City" },
      }),
      doc("b", "B", {
        facets: { ...doc("b", "B").facets, region: "Vice City" },
      }),
      doc("c", "C"),
    ]);

    expect(options.regions).toEqual([{ value: "Vice City", count: 2 }]);
    // Nothing in this fixture carries a protagonist, so no control is offered.
    expect(options.characters).toEqual([]);
    // Nothing carries a vehicle class yet, so no control should be offered.
    expect(options.classNames).toEqual([]);
    expect(options.groups).toEqual([]);
  });

  it("sorts by count, then alphabetically", () => {
    const options = facetOptions([
      doc("a", "A", { facets: { ...doc("a", "A").facets, region: "Beta" } }),
      doc("b", "B", { facets: { ...doc("b", "B").facets, region: "Alpha" } }),
      doc("c", "C", { facets: { ...doc("c", "C").facets, region: "Alpha" } }),
    ]);

    expect(options.regions.map((option) => option.value)).toEqual([
      "Alpha",
      "Beta",
    ]);
  });
});

/* -------------------------------------------------------------------------- */
/* The index built from real content                                          */
/* -------------------------------------------------------------------------- */

describe("the search index built from the repo's content", () => {
  const bundle = parseContentBundle(productionContent());
  const docs = buildSearchIndex(bundle);

  it("indexes every active item, group, requirement and trophy", () => {
    const activeItems = bundle.allGroups.flatMap((group) =>
      group.items.filter((item) => item.status === "active"),
    );
    const activeRequirements = bundle.requirementGroups.flatMap((group) =>
      group.requirements.filter((req) => req.status === "active"),
    );
    const activeTrophies = bundle.trophies.filter(
      (trophy) => trophy.status === "active",
    );

    expect(docs.length).toBe(
      activeItems.length +
        bundle.allGroups.length +
        activeRequirements.length +
        activeTrophies.length,
    );
  });

  it("gives every document a unique id", () => {
    const ids = docs.map((entry) => entry.id);

    expect(new Set(ids).size).toBe(ids.length);
  });

  it("gives every document a name and a route", () => {
    for (const entry of docs) {
      expect(entry.name.trim()).toBeTruthy();
      expect(entry.href.startsWith("/")).toBe(true);
    }
  });

  it("gives every spoiler document a placeholder to be found by", () => {
    for (const entry of docs) {
      if (!entry.spoiler) continue;
      expect(entry.placeholder?.trim()).toBeTruthy();
    }
  });

  it("never indexes a removed entity", () => {
    const removedIds = new Set(
      bundle.allGroups
        .flatMap((group) => group.items)
        .filter((item) => item.status === "removed")
        .map((item) => item.id),
    );

    for (const entry of docs) {
      expect(removedIds.has(entry.id)).toBe(false);
    }
  });

  it("never indexes a location the map would not show", () => {
    for (const entry of docs) {
      if (!entry.location) continue;
      expect(["exact", "high", "approximate"]).toContain(
        entry.location.accuracy,
      );
    }
  });

  it("marks category pages as not tickable", () => {
    const groupIds = new Set(bundle.allGroups.map((group) => group.id));

    for (const entry of docs) {
      if (groupIds.has(entry.id)) expect(entry.trackable).toBe(false);
    }
  });

  it("finds real published entities by name and by misspelling", () => {
    const hit = (query: string) =>
      search(docs, query, EMPTY_FILTERS, {
        spoilersOn: true,
        checked: new Set<string>(),
      });

    // Catalogue domains published in M5.
    expect(hit("vehicles").length).toBeGreaterThan(0);
    expect(hit("vehicels").length).toBeGreaterThan(0);
    expect(hit("trophy").length + hit("trophies").length).toBeGreaterThan(0);
  });

  it("offers a filter for every facet the content actually fills", () => {
    const options = facetOptions(docs);

    expect(options.kinds.length).toBeGreaterThan(1);
    expect(options.categories.length).toBeGreaterThan(1);
    expect(options.verification.length).toBeGreaterThan(0);
    // 28 missions carry a protagonist, so the control has real values now.
    expect(options.characters.map((option) => option.value).sort()).toEqual([
      "jason",
      "lucia",
    ]);
  });

  it("stamps the file with the content version it was built from", () => {
    const file = buildSearchIndexFile(bundle);

    expect(file.contentVersion).toBe(bundle.manifest.contentVersion);
    expect(file.updatedAt).toBe(bundle.manifest.updatedAt);
    expect(file.documents.length).toBe(docs.length);
  });

  it("stays small enough to fetch on a phone", () => {
    const bytes = JSON.stringify(buildSearchIndexFile(bundle)).length;

    // Uncompressed; it is served gzipped. A regression here means the index
    // has started carrying something it should not.
    expect(bytes).toBeLessThan(400_000);
  });

  it("covers every search kind the UI offers a label for", () => {
    const kinds = new Set<SearchKind>(docs.map((entry) => entry.facets.kind));

    // Catalogue, collectible, mission, activity, requirement, trophy.
    expect(kinds.size).toBe(6);
  });
});
