import { describe, expect, it } from "vitest";

import { getRequirementGroups } from "@/lib/content";
import {
  requirementCopyIds,
  requirementGroupName,
  requirementName,
  requirementNameEn,
  requirementStrategy,
} from "@/lib/requirement-copy";
import { requirementSpare } from "@/lib/requirements";

/**
 * The Spanish names and the per-requirement writing.
 *
 * This dictionary exists because the requirement pages were the thinnest
 * family on the site: 9% of their text was unique to the page, against 32%
 * for the rare cars and 57% for the card sets. The cause was that the page
 * wrapped per-requirement numbers in English chrome and four identical FAQ
 * answers. So what these tests guard is not spelling — it is that the writing
 * stays per-requirement, and that a new requirement cannot ship with no
 * Spanish at all.
 */

const active = getRequirementGroups()
  .flatMap((group) => group.requirements)
  .filter((requirement) => requirement.status === "active");

describe("the Spanish requirement dictionary", () => {
  it("covers every active requirement", () => {
    const covered = new Set(requirementCopyIds());
    const missing = active
      .map((requirement) => requirement.id)
      .filter((id) => !covered.has(id));

    expect(
      missing,
      `requirements with no Spanish name or strategy: ${missing.join(", ")}`,
    ).toEqual([]);
  });

  it("has no entry for a requirement that no longer exists", () => {
    const ids = new Set(active.map((requirement) => requirement.id));
    const orphans = requirementCopyIds().filter((id) => !ids.has(id));

    expect(orphans, `copy for requirements that are gone: ${orphans.join(", ")}`).toEqual([]);
  });

  it("gives every requirement a Spanish name that is not the English one", () => {
    /*
     * Three names stay in English on purpose, and each is a term no source
     * gives in Spanish: inventing a translation for an in-game proper noun is
     * the same mistake as inventing a location. They are listed rather than
     * pattern-matched so that adding a fourth is a decision somebody makes.
     */
    const keptEnglish = new Set([
      "r-smash-n-grabs", // "Smash 'N' Grabs" — a branded in-game activity
      "r-brets-target-decks", // "Target Decks" — meaning unclear from sources
      "r-waink-scans", // "WAiNK" — an in-game app name
    ]);

    const untranslated = active.filter(
      (requirement) =>
        !keptEnglish.has(requirement.id) &&
        requirementName(requirement) === requirement.name,
    );

    expect(
      untranslated.map((r) => r.id),
      "still showing the English name",
    ).toEqual([]);
  });

  it("keeps the English name available for cross-referencing", () => {
    for (const requirement of active) {
      expect(requirementNameEn(requirement)).toBe(requirement.name);
    }
  });

  it("gives every group a Spanish name", () => {
    for (const group of getRequirementGroups()) {
      expect(requirementGroupName(group)).not.toBe(group.name);
      expect(requirementGroupName(group)).not.toMatch(/&|Story|Discovery/);
    }
  });
});

describe("the per-requirement strategy writing", () => {
  it("exists for all 35 and is a real paragraph", () => {
    for (const requirement of active) {
      const strategy = requirementStrategy(requirement);
      expect(strategy, `${requirement.id} has no strategy`).toBeTruthy();
      // Long enough to say something, and more than one sentence.
      expect(strategy!.length, `${requirement.id} strategy is too short`).toBeGreaterThan(
        120,
      );
      expect(
        (strategy!.match(/\./g) ?? []).length,
        `${requirement.id} strategy is one sentence`,
      ).toBeGreaterThanOrEqual(2);
    }
  });

  /*
   * The point of the whole dictionary. If the strategies were written from a
   * template with the numbers swapped in, they would be thin content with
   * extra steps — so this asserts they are actually different from each other
   * once the numbers are removed.
   */
  it("is different writing for each requirement, not a template", () => {
    const normalised = active.map((requirement) => ({
      id: requirement.id,
      text: (requirementStrategy(requirement) ?? "")
        .replace(/\d+([.,]\d+)?/g, "«n»")
        .replace(/\s+/g, " ")
        .toLowerCase(),
    }));

    const seen = new Map<string, string>();
    const duplicates: string[] = [];
    for (const { id, text } of normalised) {
      const first = seen.get(text);
      if (first) duplicates.push(`${id} repeats ${first}`);
      else seen.set(text, id);
    }

    expect(duplicates, "strategies that are the same text").toEqual([]);
  });

  /*
   * A sentence-level check, because two paragraphs can differ overall while
   * being built from the same stock sentences. No single sentence may appear
   * on more than a quarter of the 35 pages.
   */
  it("shares no sentence across more than a quarter of the requirements", () => {
    const freq = new Map<string, number>();
    for (const requirement of active) {
      const sentences = new Set(
        (requirementStrategy(requirement) ?? "")
          .split(/(?<=[.!?])\s+/)
          .map((s) => s.replace(/\d+([.,]\d+)?/g, "«n»").trim().toLowerCase())
          .filter((s) => s.length > 30),
      );
      for (const s of sentences) freq.set(s, (freq.get(s) ?? 0) + 1);
    }

    const ceiling = Math.ceil(active.length / 4);
    const overused = [...freq.entries()]
      .filter(([, count]) => count > ceiling)
      .map(([sentence, count]) => `${count}x "${sentence.slice(0, 60)}…"`);

    expect(overused, `sentences used on more than ${ceiling} pages`).toEqual([]);
  });

  /*
   * The margin is the most useful number on the page and the one no
   * competitor publishes, so where there is a margin the writing should say
   * so. Checked loosely — the wording is free, the fact is not.
   */
  it("mentions the margin where one exists", () => {
    const withMargin = active.filter((requirement) => {
      const spare = requirementSpare(requirement);
      return spare !== null && spare > 0;
    });

    expect(withMargin.length).toBeGreaterThan(15);

    const silent = withMargin.filter((requirement) => {
      const text = (requirementStrategy(requirement) ?? "").toLowerCase();
      return !/sobra|margen|basta|saltar|ignorar|dejar/.test(text);
    });

    expect(silent.map((r) => r.id), "margin not mentioned").toEqual([]);
  });

  it("says there is no margin on the ones that have none", () => {
    const noMargin = active.filter(
      (requirement) =>
        requirement.totalAvailable !== null &&
        requirement.totalAvailable !== undefined &&
        requirementSpare(requirement) === 0,
    );

    expect(noMargin.length).toBeGreaterThan(5);

    const silent = noMargin.filter(
      (requirement) =>
        !/sin margen|no perdonan|hacen falta (los|las)|no se puede saltar/i.test(
          requirementStrategy(requirement) ?? "",
        ),
    );

    expect(silent.map((r) => r.id), "no-margin not stated").toEqual([]);
  });
});
