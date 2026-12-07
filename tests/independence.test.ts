import { describe, expect, it } from "vitest";

import { parseContentBundle } from "../lib/content-core";
import { independenceSummary } from "../lib/types";
import type { SourceIndependence, SourceRecord } from "../lib/types";

import { fill, ui } from "../lib/ui";
import { agreementLabel } from "../lib/agreement";
import { productionContent } from "./helpers";

/*
 * The negative assertions in this file needed the most care of anything in
 * the Spanish pass. Three of them read `.not.toContain("independent")`, and
 * the Spanish word is "independiente" -- which does not contain "independent".
 * Left alone they would all have passed against any sentence at all, and the
 * rule they guard (never claim independence unless it is established) would
 * have had no test behind it while still showing green.
 */
const NO_INDEPENDENCE_CLAIM = /independiente/i;

function source(
  id: string,
  independentOrigin: SourceIndependence = "not-established",
  reproduces: string[] = [],
): SourceRecord {
  return {
    id,
    name: id,
    url: `https://${id}.test`,
    accessedAt: "2026-11-20",
    publishedAt: null,
    independentOrigin,
    reproduces,
    independenceNote: null,
  };
}

/**
 * The point of these tests: agreement between publications must never be
 * reported as independent confirmation. Spec 5.2.
 */
describe("independence summaries", () => {
  /*
   * These assert the RULE, not the sentence.
   *
   * They used to pin the exact wording, which meant the copy could not be
   * improved without a test failing for no good reason — and the old copy
   * ("independent origin not established") read as an apology rather than a
   * finding. The invariant worth protecting is narrower: never use the word
   * "independent" unless independence is actually established.
   */
  it("never uses the word independent when it is not established", () => {
    const summary = independenceSummary(3, [
      source("a"),
      source("b"),
      source("c"),
    ]);

    expect(summary.toLowerCase()).not.toContain("independent");
    // Still reports the agreement count, which is the real signal.
    expect(summary).toContain("3");
  });

  it("says so plainly when a source restates another", () => {
    const summary = independenceSummary(3, [
      source("a"),
      source("b"),
      source("c", "reproduces-another", ["a"]),
    ]);

    expect(summary).toContain("repetir a otra");
    expect(summary).not.toMatch(NO_INDEPENDENCE_CLAIM);
  });

  it("pluralises a restating group correctly", () => {
    expect(
      independenceSummary(3, [
        source("a"),
        source("b", "reproduces-another", ["a"]),
        source("c", "reproduces-another", ["a"]),
      ]),
    ).toContain("2 parecen repetir a otra");
  });

  it("claims independence only when every source has it established", () => {
    expect(
      independenceSummary(2, [
        source("a", "established"),
        source("b", "established"),
      ]),
    ).toBe(
      fill(ui.evidence.independent, {
        count: "2",
        noun: ui.evidence.publicationMany,
      }),
    );

    // One unknown is enough to withhold the claim.
    expect(
      independenceSummary(2, [
        source("a", "established"),
        source("b"),
      ]),
    ).not.toMatch(NO_INDEPENDENCE_CLAIM);
  });

  it("handles one publication and no sources without overclaiming", () => {
    const one = independenceSummary(1, [source("a")]);

    // Singular noun AND singular verb: "1 guía que coincide", never
    // "1 guía que coinciden". See crossChecked() in lib/types.ts.
    expect(one).toContain("1 guía");
    expect(one).not.toMatch(/guías/);
    expect(one).toContain("coincide en esto");
    expect(one).not.toContain("coinciden");
    expect(one).not.toMatch(NO_INDEPENDENCE_CLAIM);

    expect(independenceSummary(3, [])).not.toMatch(NO_INDEPENDENCE_CLAIM);
  });

  /**
   * The independence claim must never read as an agreement badge.
   *
   * These are the two trust vocabularies the site keeps apart: counting how
   * many guides say a thing, versus stating that somebody checked. In English
   * they share no words. In Spanish "Confirmado de forma independiente" and
   * "3 guías coinciden" are one sentence apart, and the first contains the
   * word the agreement badges are forbidden to use — so the separation needs
   * asserting rather than assuming.
   *
   * The independence sentence is allowed its "Confirmado" because it only
   * appears where independence is *established*, which is earned separately
   * from agreement. What is not allowed is the two becoming interchangeable.
   */
  it("keeps the independence claim out of the agreement vocabulary", () => {
    const established = independenceSummary(2, [
      source("a", "established"),
      source("b", "established"),
    ]);

    for (const level of ["three-plus", "two", "one", "conflict"] as const) {
      expect(established).not.toBe(agreementLabel(level));
      expect(agreementLabel(level).toLowerCase()).not.toMatch(
        /confirmad|verificad|independiente/,
      );
    }

    // And the cross-checked wording, which is the common case, claims only
    // agreement -- no "confirmado", no "verificado".
    const crossChecked = independenceSummary(3, [
      source("a"),
      source("b"),
      source("c"),
    ]);
    expect(crossChecked.toLowerCase()).not.toMatch(/confirmad|verificad/);
  });
});

describe("the published sources", () => {
  const bundle = parseContentBundle(productionContent());

  it("default to independence not established", () => {
    // The honest default for a source we have only read. Most stay here.
    const unestablished = bundle.sources.filter(
      (entry) => entry.independentOrigin === "not-established",
    );

    expect(unestablished.length).toBeGreaterThan(0);
  });

  it("only claim established independence with a stated reason", () => {
    // This is the rule that matters, rather than a count. Claiming a source
    // is its own investigation is a judgement, so it has to be justified in
    // writing where a reviewer can disagree with it.
    for (const entry of bundle.sources) {
      if (entry.independentOrigin !== "established") continue;

      expect(entry.independenceNote?.trim()).toBeTruthy();
      expect((entry.independenceNote ?? "").length).toBeGreaterThan(40);
    }
  });

  it("record what a restating source restates", () => {
    for (const entry of bundle.sources) {
      if (entry.independentOrigin !== "reproduces-another") continue;
      expect(entry.reproduces.length).toBeGreaterThan(0);
    }
  });

  it("describe their agreement without the word independent", () => {
    const summary = independenceSummary(3, bundle.sources);

    expect(summary.toLowerCase()).not.toContain("independent");
  });
});
