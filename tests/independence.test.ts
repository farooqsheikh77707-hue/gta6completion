import { describe, expect, it } from "vitest";

import { parseContentBundle } from "../lib/content-core";
import { independenceSummary } from "../lib/types";
import type { SourceIndependence, SourceRecord } from "../lib/types";

import { productionContent } from "./helpers";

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

    expect(summary).toContain("restate another");
    expect(summary.toLowerCase()).not.toContain("independent");
  });

  it("pluralises a restating group correctly", () => {
    expect(
      independenceSummary(3, [
        source("a"),
        source("b", "reproduces-another", ["a"]),
        source("c", "reproduces-another", ["a"]),
      ]),
    ).toContain("2 appear to restate another");
  });

  it("claims independence only when every source has it established", () => {
    expect(
      independenceSummary(2, [
        source("a", "established"),
        source("b", "established"),
      ]),
    ).toBe("Confirmed independently by 2 publications.");

    // One unknown is enough to withhold the claim.
    expect(
      independenceSummary(2, [
        source("a", "established"),
        source("b"),
      ]).toLowerCase(),
    ).not.toContain("independent");
  });

  it("handles one publication and no sources without overclaiming", () => {
    const one = independenceSummary(1, [source("a")]);

    expect(one).toContain("1 guide ");
    expect(one).not.toContain("guides");
    expect(one.toLowerCase()).not.toContain("independent");

    expect(independenceSummary(3, []).toLowerCase()).not.toContain(
      "independent",
    );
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
