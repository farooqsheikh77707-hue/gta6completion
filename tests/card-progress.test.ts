import { describe, expect, it } from "vitest";

import {
  CARD_STORAGE_KEY,
  CARD_STORAGE_VERSION,
  cardKey,
  countFound,
  emptyCardProgress,
  isCardFound,
  orphanedKeys,
  parseCardProgress,
  serialiseCardProgress,
  setManyCards,
  toggleCard,
} from "@/lib/card-progress";
import { CURRENT_KEY } from "@/lib/progress-store";

/**
 * Card ticks, and the separation that keeps them away from the tracker.
 *
 * The first test is the important one. These ticks live under their own key
 * precisely so that 480 cards cannot end up inside the progress record, where
 * they would change every export and push 480 ids through the share-link
 * registry. A future change that pointed both at the same key would be
 * invisible until someone's share link grew.
 */

describe("storage separation", () => {
  it("does not share a key with the 100% tracker", () => {
    expect(CARD_STORAGE_KEY).not.toBe(CURRENT_KEY);
  });
});

describe("parsing stored ticks", () => {
  it("treats nothing stored as nothing found", () => {
    expect(parseCardProgress(null).found).toEqual([]);
    expect(parseCardProgress("").found).toEqual([]);
  });

  it("survives anything in storage", () => {
    for (const raw of [
      "not json",
      "null",
      "[]",
      "42",
      '{"found":"nope"}',
      '{"version":1}',
    ]) {
      expect(parseCardProgress(raw).found).toEqual([]);
    }
  });

  it("ignores a version it does not understand", () => {
    // Reading a shape we do not know is how ticks get silently dropped; an
    // empty list the player can re-tick is the safer failure.
    const future = JSON.stringify({ version: 99, found: ["a/b"] });
    expect(parseCardProgress(future).found).toEqual([]);
  });

  it("drops non-string and empty entries", () => {
    const messy = JSON.stringify({
      version: CARD_STORAGE_VERSION,
      found: ["a/b", 7, "", null, "c/d"],
    });
    expect(parseCardProgress(messy).found).toEqual(["a/b", "c/d"]);
  });

  it("de-duplicates on read as well as on write", () => {
    const doubled = JSON.stringify({
      version: CARD_STORAGE_VERSION,
      found: ["a/b", "a/b", "c/d"],
    });
    expect(parseCardProgress(doubled).found).toEqual(["a/b", "c/d"]);
  });

  it("round-trips", () => {
    const progress = toggleCard(emptyCardProgress(), cardKey("set", "card"));
    expect(parseCardProgress(serialiseCardProgress(progress))).toEqual(progress);
  });
});

describe("ticking", () => {
  const key = cardKey("vice-city-flamingos", "sammy-woodsworth-standard");

  it("adds and removes", () => {
    const on = toggleCard(emptyCardProgress(), key);
    expect(isCardFound(on, key)).toBe(true);

    const off = toggleCard(on, key);
    expect(isCardFound(off, key)).toBe(false);
    expect(off.found).toEqual([]);
  });

  it("never records a card twice", () => {
    let progress = emptyCardProgress();
    progress = setManyCards(progress, [key], true);
    progress = setManyCards(progress, [key, "other/card"], true);
    expect(progress.found).toEqual([key, "other/card"]);
  });

  it("clears only the keys it is given", () => {
    const progress = setManyCards(emptyCardProgress(), ["a/1", "a/2", "b/1"], true);
    const cleared = setManyCards(progress, ["a/1", "a/2"], false);
    expect(cleared.found).toEqual(["b/1"]);
  });

  it("counts only the keys asked about", () => {
    const progress = setManyCards(emptyCardProgress(), ["a/1", "a/2", "b/1"], true);
    expect(countFound(progress, ["a/1", "a/2"])).toBe(2);
    expect(countFound(progress, ["a/1", "a/9"])).toBe(1);
    expect(countFound(progress, [])).toBe(0);
  });
});

describe("keys that no longer match a card", () => {
  it("reports them rather than dropping them", () => {
    const progress = setManyCards(emptyCardProgress(), ["a/1", "gone/9"], true);
    expect(orphanedKeys(progress, ["a/1"])).toEqual(["gone/9"]);
    // Still stored: a renamed card should not look like lost progress.
    expect(progress.found).toContain("gone/9");
  });

  it("finds none when everything matches", () => {
    const progress = setManyCards(emptyCardProgress(), ["a/1"], true);
    expect(orphanedKeys(progress, ["a/1", "a/2"])).toEqual([]);
  });
});
