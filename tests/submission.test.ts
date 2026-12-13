import { describe, expect, it } from "vitest";

import { parseContentBundle } from "../lib/content-core";
import {
  MAX_NOTE_LENGTH,
  MIN_NOTE_LENGTH,
  submissionBody,
  submissionTitle,
  submissionUrl,
  validateSubmission,
} from "../lib/submission";
import type { Submission } from "../lib/submission";
import { ui } from "../lib/ui";

import { fixtureContent, productionContent } from "./helpers";

function submission(patch: Partial<Submission> = {}): Submission {
  return {
    entityId: "cocaine-flamingos",
    entityName: "Cocaine Flamingos",
    path: "/coleccionables/cocaine-flamingos",
    kind: "correction",
    platform: "ps5",
    note: "The count here is wrong, I found one more behind the marina.",
    contentVersion: 7,
    ...patch,
  };
}

describe("submission validation", () => {
  it("accepts a report with enough detail to act on", () => {
    expect(validateSubmission(submission())).toEqual([]);
  });

  it("rejects a note too short to review", () => {
    expect(validateSubmission(submission({ note: "wrong" }))).toContain(
      "note-too-short",
    );
    expect(
      validateSubmission(submission({ note: "x".repeat(MIN_NOTE_LENGTH) })),
    ).toEqual([]);
  });

  it("rejects a note too long to carry", () => {
    expect(
      validateSubmission(submission({ note: "x".repeat(MAX_NOTE_LENGTH + 1) })),
    ).toContain("note-too-long");
  });

  it("treats whitespace as empty", () => {
    expect(validateSubmission(submission({ note: "   \n  " }))).toContain(
      "note-too-short",
    );
  });
});

describe("the report body", () => {
  it("carries everything a reviewer needs to place it", () => {
    const body = submissionBody(submission());

    expect(body).toContain("cocaine-flamingos");
    expect(body).toContain("Cocaine Flamingos");
    expect(body).toContain("/coleccionables/cocaine-flamingos");
    // Platform names are products, so they are not translated.
    expect(body).toContain("PlayStation 5");
    // Read through the dictionary rather than hardcoded: the label is
    // Spanish now, and the thing worth pinning is that the version reaches
    // the report at all, not how the line is worded.
    expect(body).toContain(`${ui.submit.report.contentVersion}: 7`);
    expect(body).toContain("behind the marina");
  });

  it("says so when no platform was given, rather than guessing one", () => {
    // The point is that it states the absence instead of defaulting to a
    // console the person never named.
    expect(submissionBody(submission({ platform: null }))).toContain(
      `${ui.submit.report.platform}: ${ui.submit.report.platformNotStated}`,
    );
  });

  it("names the entity in the title", () => {
    expect(submissionTitle(submission())).toBe(
      "[correction] Cocaine Flamingos",
    );
  });
});

describe("the destination link", () => {
  it("is null when nothing is configured, so the form falls back to copying", () => {
    expect(submissionUrl(submission(), null)).toBeNull();
    expect(submissionUrl(submission(), "")).toBeNull();
  });

  it("prefills title and body on a configured https destination", () => {
    const url = submissionUrl(
      submission(),
      "https://example.com/issues/new?labels=report",
    );

    expect(url).not.toBeNull();
    const parsed = new URL(url as string);

    // The existing query is kept, not replaced.
    expect(parsed.searchParams.get("labels")).toBe("report");
    expect(parsed.searchParams.get("title")).toBe(
      "[correction] Cocaine Flamingos",
    );
    expect(parsed.searchParams.get("body")).toContain("behind the marina");
  });

  it("refuses a destination that is not http(s)", () => {
    // A configured javascript: or data: URL must never become a live link.
    expect(submissionUrl(submission(), "javascript:alert(1)")).toBeNull();
    expect(submissionUrl(submission(), "data:text/html,<p>x</p>")).toBeNull();
    expect(submissionUrl(submission(), "not a url")).toBeNull();
  });

  it("escapes the note rather than letting it break the URL", () => {
    const url = submissionUrl(
      submission({ note: "Broken & wrong? #1 — see /collectibles?x=1" }),
      "https://example.com/new",
    );

    const parsed = new URL(url as string);

    expect(parsed.searchParams.get("body")).toContain(
      "Broken & wrong? #1 — see /collectibles?x=1",
    );
    // Nothing leaked out of the body parameter into the query itself.
    expect(parsed.searchParams.get("x")).toBeNull();
  });
});

describe("walkthroughs", () => {
  /*
   * This used to assert there were none at all, on the grounds that no source
   * published verified steps and we had not played through. The first half of
   * that stopped being true — VGC, Beebom and games.gg all publish mission
   * walkthroughs now — so the test does what its own comment instructed:
   * it was updated rather than deleted.
   *
   * What it guards now is the thing that actually matters. A walkthrough is
   * only legitimate if it is researched; an uncited one is invention, which
   * is the one thing the project must never ship.
   */
  it("are only published with sources behind them", () => {
    const bundle = parseContentBundle(productionContent());
    const withSteps = bundle.allGroups
      .flatMap((group) => group.items)
      .filter((item) => item.walkthrough);

    for (const item of withSteps) {
      const evidence = item.walkthrough?.evidence;

      expect(evidence, `${item.id} has steps but no evidence`).not.toBeNull();
      expect(
        evidence?.sources.length ?? 0,
        `${item.id} cites no sources`,
      ).toBeGreaterThan(0);
    }
  });

  it("have enough steps to be worth the page they generate", () => {
    // A two-step "walkthrough" is a note. Pages are generated from these, so
    // a thin one becomes a thin page.
    const bundle = parseContentBundle(productionContent());

    for (const item of bundle.allGroups.flatMap((group) => group.items)) {
      if (!item.walkthrough) continue;
      expect(
        item.walkthrough.steps.length,
        `${item.id} walkthrough is too short`,
      ).toBeGreaterThanOrEqual(3);
    }
  });

  it("parse, with per-step spoiler flags, in the dev fixture", () => {
    const bundle = parseContentBundle(fixtureContent());
    const item = bundle.missions
      .flatMap((chapter) => chapter.items)
      .find((entry) => entry.walkthrough);

    expect(item).toBeDefined();

    const walkthrough = item?.walkthrough;
    expect(walkthrough?.steps.length).toBeGreaterThan(1);
    expect(walkthrough?.steps.some((step) => step.spoiler)).toBe(true);
    expect(walkthrough?.steps.some((step) => !step.spoiler)).toBe(true);
    expect(walkthrough?.steps.some((step) => step.optional)).toBe(true);
    expect(walkthrough?.steps.some((step) => step.choice !== null)).toBe(true);
    expect(walkthrough?.unlocks).toEqual(["fx-m002"]);
    expect(walkthrough?.rewards.length).toBeGreaterThan(0);
  });

  it("default every step flag, so a bare step is not treated as a spoiler", () => {
    const bundle = parseContentBundle(fixtureContent());
    const first = bundle.missions
      .flatMap((chapter) => chapter.items)
      .find((entry) => entry.walkthrough)?.walkthrough?.steps[0];

    expect(first?.spoiler).toBe(false);
    expect(first?.optional).toBe(false);
    expect(first?.choice).toBeNull();
  });
});
