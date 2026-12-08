import { describe, expect, it } from "vitest";

import { getRequirementGroups } from "@/lib/content";
import {
  requirementCopyIds,
  requirementCounter,
  requirementMenuPath,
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
  /*
   * Both paragraphs get the same anti-template treatment, because a second
   * section written from one template would be padding with a heading on it —
   * which is worse than having one section, not better.
   */
  it("has a counter paragraph for all 35, all different from each other", () => {
    const seen = new Map<string, string>();
    const duplicates: string[] = [];

    for (const requirement of active) {
      const text = requirementCounter(requirement);
      expect(text, `${requirement.id} has no counter paragraph`).toBeTruthy();
      expect(text!.length, `${requirement.id} counter is too short`).toBeGreaterThan(
        120,
      );

      const normalised = text!
        .replace(/\d+([.,]\d+)?/g, "«n»")
        .replace(/\s+/g, " ")
        .toLowerCase();
      const first = seen.get(normalised);
      if (first) duplicates.push(`${requirement.id} repeats ${first}`);
      else seen.set(normalised, requirement.id);
    }

    expect(duplicates, "counter paragraphs that are the same text").toEqual([]);
  });

  it("never repeats a counter sentence across more than a quarter of pages", () => {
    const freq = new Map<string, number>();
    for (const requirement of active) {
      const sentences = new Set(
        (requirementCounter(requirement) ?? "")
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
   * The two paragraphs must not say the same thing twice. `strategy` is about
   * the margin, `counter` about the screen — if a sentence appears in both,
   * one of them is filler.
   */
  it("does not repeat a sentence between the two paragraphs", () => {
    const offenders: string[] = [];
    for (const requirement of active) {
      const split = (text: string) =>
        new Set(
          text
            .split(/(?<=[.!?])\s+/)
            .map((s) => s.replace(/\d+([.,]\d+)?/g, "«n»").trim().toLowerCase())
            .filter((s) => s.length > 30),
        );
      const a = split(requirementStrategy(requirement) ?? "");
      const b = split(requirementCounter(requirement) ?? "");
      for (const s of b) if (a.has(s)) offenders.push(`${requirement.id}: "${s.slice(0, 50)}…"`);
    }

    expect(offenders, "sentence appears in both paragraphs").toEqual([]);
  });

  /*
   * Nine requirements have no documented menu path. Their counter paragraph
   * must say so rather than imply a screen exists — that would be inventing a
   * menu, which is the same class of mistake as inventing a location.
   */
  it("says there is no screen for the ones with no menu path", () => {
    const noMenu = active.filter((requirement) => !requirement.menuPath);
    expect(noMenu.length).toBe(9);

    const silent = noMenu.filter(
      (requirement) =>
        !/no hay pantalla|sin pantalla|no tiene pantalla|ninguna (guía|fuente)|no se lee en ninguna/i.test(
          requirementCounter(requirement) ?? "",
        ),
    );

    expect(
      silent.map((r) => r.id),
      "implies a screen that no source documents",
    ).toEqual([]);
  });

  /*
   * The menu paths, which were the subtlest bug this page had.
   *
   * The dataset's `menuPath` is English, because every guide that reported
   * one publishes in English. The page used it raw, so a Spanish page told
   * readers to open "Progress → Animals" — and once the counter paragraphs
   * started writing the path out in Spanish, the page contradicted itself
   * within two sections. Both halves are now the Spanish translation, with
   * the English shown beneath as provenance.
   */
  it("has a Spanish menu path for every requirement that has an English one", () => {
    const withPath = active.filter((requirement) => requirement.menuPath);
    expect(withPath.length).toBe(26);

    const missing = withPath.filter(
      (requirement) => requirementMenuPath(requirement) === null,
    );
    expect(missing.map((r) => r.id), "no Spanish menu path").toEqual([]);
  });

  it("invents no menu path for the ones that have none", () => {
    for (const requirement of active) {
      if (requirement.menuPath) continue;
      expect(
        requirementMenuPath(requirement),
        `${requirement.id} has a Spanish path but no source gives one`,
      ).toBeNull();
    }
  });

  it("keeps the Spanish path the same shape as the English one", () => {
    for (const requirement of active) {
      const english = requirement.menuPath;
      const spanish = requirementMenuPath(requirement);
      if (!english || !spanish) continue;

      // Same number of menu levels: a translation that gains or loses a step
      // is describing a different route through the menu.
      expect(
        spanish.split("→").length,
        `${requirement.id}: ${spanish} has a different depth to ${english}`,
      ).toBe(english.split("→").length);

      // And it must actually be translated, not copied.
      expect(spanish, `${requirement.id} is still English`).not.toBe(english);
    }
  });

  /*
   * The counter paragraphs name menu screens in prose, so they are the one
   * place an English menu label can get back into Spanish copy without the
   * facts table noticing. Three of them did: they said "bajo Robberies" while
   * the table two lines up said "Atracos".
   *
   * Checked against the English segments themselves, taken from the dataset,
   * rather than a hand-written word list — so a new menu path brings its own
   * tripwire with it.
   */
  it("quotes no English menu label in the Spanish prose", () => {
    const english = new Set<string>();
    for (const requirement of active) {
      if (!requirement.menuPath) continue;
      for (const segment of requirement.menuPath.split("→")) {
        const word = segment.trim().replace(/\s*\(.*$/, "");
        // Proper nouns are names in both languages and must not be flagged.
        if (
          /Kenton|Bret|WAiNK|Top Fun|Vogel|Rees/.test(word) ||
          word.length < 5
        ) {
          continue;
        }
        english.add(word);
      }
    }

    expect(english.size).toBeGreaterThan(15);

    const offenders: string[] = [];
    for (const requirement of active) {
      const text = requirementCounter(requirement) ?? "";
      for (const word of english) {
        if (new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(text)) {
          offenders.push(`${requirement.id} says "${word}"`);
        }
      }
    }

    expect(offenders, "English menu label inside Spanish prose").toEqual([]);
  });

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
