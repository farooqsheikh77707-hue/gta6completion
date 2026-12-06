import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  agreementLabel,
  cardLocation,
  cardTotals,
  conflictCards,
  isMissable,
  mostValuable,
  safeCodes,
  setEffort,
  setRegions,
  skipPlan,
  timeLimitedCards,
  trophyPlan,
} from "@/lib/cards";
import type { CardsData } from "@/lib/types";

/**
 * The 480 individual card locations, and the promises the pages make about
 * them.
 *
 * Read from disk rather than through lib/content.ts so the tests check the
 * committed file and not a parsed copy of it, and so a stale regeneration
 * fails here as well as in the build gate.
 */

const root = process.cwd();

const cards = JSON.parse(
  fs.readFileSync(path.join(root, "content", "cards.json"), "utf8"),
) as CardsData;

const collectibles = JSON.parse(
  fs.readFileSync(path.join(root, "content", "collectibles.json"), "utf8"),
) as {
  categories: {
    id: string;
    breakdown?: { name: string; total: number | null }[];
  }[];
};

const missions = JSON.parse(
  fs.readFileSync(path.join(root, "content", "missions.json"), "utf8"),
) as { chapters: { items: { name: string; spoiler?: boolean }[] }[] };

const spoilerMissions = missions.chapters
  .flatMap((chapter) => chapter.items)
  .filter((item) => item.spoiler === true)
  .map((item) => item.name);

const everyCard = cards.sets.flatMap((set) =>
  set.cards.map((card) => ({ set, card })),
);

/** How many sets the 100% requirement asks for. */
const NEEDED = 15;

describe("card data shape", () => {
  it("holds 480 cards across 18 sets", () => {
    expect(cards.sets).toHaveLength(18);
    expect(everyCard).toHaveLength(480);
  });

  it("agrees with the set totals the site already published", () => {
    const breakdown = collectibles.categories.find(
      (category) => category.id === "collectible-card-sets",
    )?.breakdown;

    expect(breakdown).toBeDefined();

    for (const part of breakdown ?? []) {
      const set = cards.sets.find((each) => each.name === part.name);
      expect(set, `no cards for set "${part.name}"`).toBeDefined();
      expect(set?.cards.length, `card count for "${part.name}"`).toBe(
        part.total,
      );
    }

    // And nothing extra: a nineteenth set would mean the two files disagree
    // about what the collection is.
    expect(cards.sets).toHaveLength((breakdown ?? []).length);
  });

  it("records when it was generated", () => {
    // The homepage prints this as "last rebuilt <date>". A date somebody has
    // to remember to update is a date that eventually lies, so it comes from
    // the build script — and must not be the placeholder the empty fallback
    // in lib/content-core.ts uses.
    expect(cards.builtAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(cards.builtAt).not.toBe("1970-01-01");
  });

  it("gives every set and card a unique slug", () => {
    const setSlugs = cards.sets.map((set) => set.slug);
    expect(new Set(setSlugs).size).toBe(setSlugs.length);

    for (const set of cards.sets) {
      const slugs = set.cards.map((card) => card.slug);
      expect(new Set(slugs).size, `duplicate slug in ${set.slug}`).toBe(
        slugs.length,
      );
    }
  });

  it("credits only guides it also lists", () => {
    const known = new Set(cards.guides.map((guide) => guide.id));

    for (const { set, card } of everyCard) {
      for (const id of [...card.guides, ...card.priceGuides]) {
        expect(known.has(id), `${set.slug}/${card.slug} cites "${id}"`).toBe(
          true,
        );
      }
    }
  });

  it("never reserves a set page slug for a shortcut page", () => {
    // /cartas/codigos-de-cajas-fuertes and friends are static routes under the
    // same segment as /cartas/[set]. A set that slugified to one of them would
    // be shadowed.
    const reserved = ["safe-codes", "missable", "most-valuable"];
    for (const set of cards.sets) {
      expect(reserved).not.toContain(set.slug);
    }
  });
});

describe("what the data is allowed to claim", () => {
  it("never describes a location as confirmed", () => {
    // The site's rule: several guides agreeing is not several people
    // checking. "Confirmed" is the word this dataset may not use, and the
    // build spec asked for it in page titles.
    for (const agreement of [
      "three-plus",
      "two",
      "one",
      "conflict",
    ] as const) {
      expect(agreementLabel(agreement).toLowerCase()).not.toContain("confirm");
    }

    expect(cards.provenance.toLowerCase()).toContain("agreement");
  });

  it("explains every conflict instead of just flagging it", () => {
    const conflicts = conflictCards(cards.sets);
    expect(conflicts.length).toBeGreaterThan(0);

    for (const { set, card } of conflicts) {
      expect(card.note, `${set.slug}/${card.slug} has no note`).not.toBeNull();
    }
  });

  it("never publishes a price without saying how well attested it is", () => {
    for (const { set, card } of everyCard) {
      if (card.sellPrice === null) continue;
      expect(card.priceNote, `${set.slug}/${card.slug}`).not.toBeNull();
      expect(card.priceGuides.length, `${set.slug}/${card.slug}`).toBeGreaterThan(0);
    }
  });

  it("leaves most cards without a price rather than estimating one", () => {
    const totals = cardTotals(cards.sets);
    expect(totals.withPrice).toBe(92);
    expect(totals.cards - totals.withPrice).toBe(388);
  });
});

describe("spoilers", () => {
  it("has spoiler-flagged missions to check against", () => {
    // Without this the checks below would pass by finding nothing.
    expect(spoilerMissions.length).toBeGreaterThan(0);
  });

  it("never prints a spoiler-flagged mission name with spoilers hidden", () => {
    for (const { set, card } of everyCard) {
      const shown = [
        cardLocation(card, false),
        card.safeNote ?? card.note ?? "",
        card.availability?.safeNote ?? card.availability?.note ?? "",
        ...card.spawns.map((spawn) => spawn.safeLocation ?? spawn.location),
      ];

      for (const text of shown) {
        for (const mission of spoilerMissions) {
          expect(
            text.includes(mission),
            `${set.slug}/${card.slug} leaks "${mission}"`,
          ).toBe(false);
        }
      }
    }
  });

  it("still shows the real text when spoilers are visible", () => {
    const hidden = everyCard.filter(({ card }) => card.safeLocation !== null);
    expect(hidden.length).toBeGreaterThan(0);

    for (const { card } of hidden) {
      expect(cardLocation(card, true)).toBe(card.location);
      expect(cardLocation(card, false)).toBe(card.safeLocation);
    }
  });

  it("keeps the room and the furniture in the softened wording", () => {
    // A spoiler-free location that dropped the directions would protect the
    // story by making the page useless.
    for (const { card } of everyCard) {
      if (card.safeLocation === null) continue;
      expect(card.safeLocation.length).toBeGreaterThan(30);
    }
  });
});

describe("missability", () => {
  it("separates time-limited from actually losable", () => {
    const entries = timeLimitedCards(cards.sets);
    expect(entries).toHaveLength(4);

    const risky = entries.filter((entry) => entry.missable);
    // Three of the four have a second reported spot. Calling all four
    // missable would send players restarting a playthrough over nothing.
    expect(risky).toHaveLength(1);
  });

  it("treats an alternate spawn as the thing that saves a card", () => {
    for (const { entry, missable } of timeLimitedCards(cards.sets)) {
      const hasBackup = entry.card.spawns.some(
        (spawn) => spawn.kind === "alternate",
      );
      expect(missable).toBe(!hasBackup);
    }
  });

  it("calls nothing missable that is not time-limited", () => {
    for (const { card } of everyCard) {
      if (card.access.includes("time_limited")) continue;
      expect(isMissable(card)).toBe(false);
    }
  });
});

describe("the skip plan", () => {
  const plan = skipPlan(cards.sets, NEEDED);

  it("finds thirteen unavoidable sets and a choice of five", () => {
    expect(plan.mandatory).toHaveLength(13);
    expect(plan.tied).toHaveLength(5);
    expect(plan.chooseFromTied).toBe(2);
    expect(plan.skippable).toHaveLength(0);
  });

  it("puts the cheapest route at 372 of the 480 cards", () => {
    expect(plan.allCards).toBe(480);
    expect(plan.cheapestCards).toBe(372);
  });

  it("accounts for every set exactly once", () => {
    const seen = [
      ...plan.mandatory,
      ...plan.tied,
      ...plan.skippable,
    ].map((effort) => effort.slug);

    expect(new Set(seen).size).toBe(cards.sets.length);
  });

  it("names a clean three when no sets are tied at the cut", () => {
    // The tie is a property of this data, not of the function. Four sets of
    // descending size must produce a plain answer with no choice panel.
    const fake = [10, 8, 6, 4].map((n, i) => ({
      slug: `s${i}`,
      name: `Set ${i}`,
      type: null,
      total: n,
      cards: Array.from({ length: n }, (_, j) => ({
        slug: `c${j}`,
        name: `Card ${j}`,
        variant: "Standard",
        menuOrder: null,
        region: "Somewhere",
        regions: ["Somewhere"],
        location: "A place",
        safeLocation: null,
        agreement: "two" as const,
        note: null,
        safeNote: null,
        sellPrice: null,
        priceNote: null,
        priceGuides: [],
        access: [],
        safeCode: null,
        availability: null,
        guides: ["the-click"],
        spawns: [],
      })),
    }));

    const clean = skipPlan(fake, 3);
    expect(clean.tied).toHaveLength(0);
    expect(clean.chooseFromTied).toBe(0);
    expect(clean.skippable.map((set) => set.cards)).toEqual([10]);
    expect(clean.cheapestCards).toBe(18);
  });
});

describe("derived selections", () => {
  it("reports the three published safe codes", () => {
    expect(safeCodes(cards.sets)).toHaveLength(3);
  });

  it("orders prices high to low and excludes the unpriced", () => {
    const priced = mostValuable(cards.sets);
    expect(priced).toHaveLength(92);

    for (const { card } of priced) {
      expect(card.sellPrice).not.toBeNull();
    }

    const values = priced.map(({ card }) => card.sellPrice ?? 0);
    expect([...values].sort((a, b) => b - a)).toEqual(values);
  });

  it("names the two smallest sets and offers a choice for the third", () => {
    const trophy = trophyPlan(cards.sets, 3);

    // 12 and 18 are genuinely the smallest; ten sets then tie at 24, so the
    // third is a choice rather than a name.
    expect(trophy.definite.map((set) => set.cards)).toEqual([12, 18]);
    expect(trophy.chooseFromChoice).toBe(1);
    expect(trophy.choice.length).toBe(10);
    expect(trophy.choice.every((set) => set.cards === 24)).toBe(true);

    // The figure the existing guide prose already quotes.
    expect(trophy.cards).toBe(54);
  });

  it("offers no choice when the boundary is not tied", () => {
    const sizes = [5, 9, 14, 20];
    const fake = sizes.map((n, i) => ({
      slug: `s${i}`,
      name: `Set ${i}`,
      type: null,
      total: n,
      cards: Array.from({ length: n }, (_, j) => ({
        slug: `c${j}`,
        name: `Card ${j}`,
        variant: "Standard",
        menuOrder: null,
        region: "Somewhere",
        regions: ["Somewhere"],
        location: "A place",
        safeLocation: null,
        agreement: "two" as const,
        note: null,
        safeNote: null,
        sellPrice: null,
        priceNote: null,
        priceGuides: [],
        access: [],
        safeCode: null,
        availability: null,
        guides: ["the-click"],
        spawns: [],
      })),
    }));

    const trophy = trophyPlan(fake, 3);
    expect(trophy.choice).toEqual([]);
    expect(trophy.definite.map((set) => set.cards)).toEqual([5, 9]);
    expect(trophy.cards).toBe(28);
  });

  it("confirms no set clusters in one place", () => {
    // The page shows a spread of areas rather than a photograph of "where
    // this set is", and this is why: the busiest area in any set holds well
    // under a third of it. If that ever stops being true, a photograph
    // becomes worth reconsidering and this test is the prompt.
    for (const set of cards.sets) {
      const regions = setRegions(set);
      expect(regions.length).toBeGreaterThan(1);

      const busiest = regions[0];
      expect(
        busiest.cards / set.cards.length,
        `${set.slug} concentrates in ${busiest.region}`,
      ).toBeLessThan(0.3);
    }
  });

  it("orders a set's areas busiest first", () => {
    for (const set of cards.sets) {
      const counts = setRegions(set).map((entry) => entry.cards);
      expect([...counts].sort((a, b) => b - a)).toEqual(counts);
    }
  });

  it("counts a set's effort from its own cards", () => {
    for (const set of cards.sets) {
      const effort = setEffort(set);
      expect(effort.cards).toBe(set.cards.length);

      const byAgreement =
        effort.agreement["three-plus"] +
        effort.agreement.two +
        effort.agreement.one +
        effort.agreement.conflict;
      expect(byAgreement).toBe(set.cards.length);

      expect(effort.regions).toBeGreaterThan(0);
      expect(effort.regions).toBeLessThanOrEqual(set.cards.length);
    }
  });

  it("totals the agreement levels to the whole collection", () => {
    const totals = cardTotals(cards.sets);
    expect(totals.threePlus + totals.two + totals.one + totals.conflicts).toBe(
      480,
    );
    expect(totals.conflicts).toBe(6);
  });
});
