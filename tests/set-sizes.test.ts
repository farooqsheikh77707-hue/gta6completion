import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

/**
 * The card set figures add up, and the page does not name an arbitrary three.
 *
 * Comparing our page against IGN's turned up a contradiction inside our own:
 * the guide said to skip "The Legends of Ratface, Right Wing: America's
 * Hero, Ed Comics Universe" while the chart beside it marked Jack of Hearts
 * Dancers, Nine1Nine Dancers and The Legends of Ratface.
 *
 * Neither was wrong. Five sets hold 36 cards, the most any set has, and only
 * three need skipping — so "the three biggest" does not identify anything.
 * The prose named three of the five and the chart's sort named the other
 * three, and a reader comparing them sees a site contradicting itself about
 * the one number it exists to get right.
 *
 * These tests pin the arithmetic and the wording that depends on it.
 */

const content = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), "content", "collectibles.json"), "utf8"),
) as {
  categories: {
    id: string;
    total: number | null;
    blurb: string;
    guide?: { heading: string; body: string }[] | null;
    breakdown?: { name: string; total: number | null }[];
  }[];
};

const cards = content.categories.find((c) => c.id === "collectible-card-sets");

/** How many sets the 100% requirement asks for. */
const NEEDED = 15;

describe("collectible card sets", () => {
  it("is in the content", () => {
    expect(cards, "no collectible-card-sets category").toBeTruthy();
    expect(cards?.breakdown?.length).toBeGreaterThan(0);
  });

  const breakdown = (cards?.breakdown ?? []).filter(
    (s): s is { name: string; total: number } => typeof s.total === "number",
  );

  it("has a breakdown that sums to the published total", () => {
    const sum = breakdown.reduce((n, s) => n + s.total, 0);
    expect(sum, `${breakdown.length} sets summing to ${sum}`).toBe(480);
    expect(breakdown.length).toBe(cards?.total);
  });

  it("saves exactly the number of cards the guide claims", () => {
    const sorted = [...breakdown].sort((a, b) => b.total - a.total);
    const skippable = sorted.length - NEEDED;
    const saved = sorted.slice(0, skippable).reduce((n, s) => n + s.total, 0);
    const total = breakdown.reduce((n, s) => n + s.total, 0);

    expect(skippable).toBe(3);
    expect(saved, "the guide says 108 cards are saved").toBe(108);
    expect(total - saved, "the guide says 372 remain").toBe(372);
  });

  /*
   * The wording has to survive the tie. If some future set is larger than
   * the rest, "the three biggest" becomes meaningful again and naming them
   * is fine — but while the top of the table is level, naming three of the
   * five is picking favourites and calling it fact.
   */
  it("does not name a specific three while the largest sets are tied", () => {
    const sorted = [...breakdown].sort((a, b) => b.total - a.total);
    const skippable = sorted.length - NEEDED;
    const cutoff = sorted[skippable - 1].total;
    const tied = sorted.filter((s) => s.total === cutoff);

    if (tied.length <= skippable) return; // no ambiguity, nothing to enforce

    const section = cards?.guide?.find((s) => /skip/i.test(s.heading));
    expect(section, "no section about skipping sets").toBeTruthy();

    const body = section?.body ?? "";
    expect(
      /any three|any \d+ of/i.test(body),
      `the guide must say any three of the ${tied.length} tied sets, not name three`,
    ).toBe(true);

    // Every tied set is named, so the reader can choose from the full list.
    for (const set of tied) {
      expect(
        body.includes(set.name),
        `${set.name} holds ${set.total} cards but the guide leaves it out of the choice`,
      ).toBe(true);
    }
  });

  it("marks tied sets as a choice in the chart rather than picking three", () => {
    const source = fs.readFileSync(
      path.join(process.cwd(), "components", "SetSizeChart.tsx"),
      "utf8",
    );
    // The old behaviour was `index < skipCount`, which is what made the
    // sort order into an assertion about the game.
    expect(source).not.toMatch(/index\s*<\s*skipCount/);
    expect(source).toMatch(/hasChoice/);
  });
});
