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
  it("says independence is not established when we do not know", () => {
    const summary = independenceSummary(3, [
      source("a"),
      source("b"),
      source("c"),
    ]);

    expect(summary).toBe(
      "Cross-checked against 3 publications; independent origin not established.",
    );
    expect(summary).not.toContain("independent sources");
  });

  it("says so plainly when a source restates another", () => {
    const summary = independenceSummary(3, [
      source("a"),
      source("b"),
      source("c", "reproduces-another", ["a"]),
    ]);

    expect(summary).toContain("appears to restate another");
    expect(summary).toContain("not independent");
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
      independenceSummary(2, [source("a", "established"), source("b")]),
    ).toContain("independent origin not established");
  });

  it("handles one publication and no sources without overclaiming", () => {
    expect(independenceSummary(1, [source("a")])).toBe(
      "Cross-checked against 1 publication; independent origin not established.",
    );
    expect(independenceSummary(3, [])).toContain(
      "independent origin not established",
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

    expect(summary).toContain("independent origin not established");
  });
});
