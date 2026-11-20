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

import { fixtureContent, productionContent } from "./helpers";

function submission(patch: Partial<Submission> = {}): Submission {
  return {
    entityId: "cocaine-flamingos",
    entityName: "Cocaine Flamingos",
    path: "/collectibles/cocaine-flamingos",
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
    expect(body).toContain("/collectibles/cocaine-flamingos");
    expect(body).toContain("PlayStation 5");
    expect(body).toContain("Content version: 7");
    expect(body).toContain("behind the marina");
  });

  it("says so when no platform was given, rather than guessing one", () => {
    expect(submissionBody(submission({ platform: null }))).toContain(
      "Platform: not stated",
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
  it("are absent from published content, because we have not played it", () => {
    const bundle = parseContentBundle(productionContent());
    const withSteps = bundle.allGroups
      .flatMap((group) => group.items)
      .filter((item) => item.walkthrough);

    // This is the honest state, not an oversight: no source publishes verified
    // steps and we have not played through. If this ever fails, it is because
    // real walkthroughs were added — update the number, do not delete the test.
    expect(withSteps).toHaveLength(0);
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
