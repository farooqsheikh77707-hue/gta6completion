import { describe, expect, it } from "vitest";

import { STATUS_ORDER } from "../components/InfoSections";
import { collectContentIssues, parseContentBundle } from "../lib/content-core";
import type { RawContent } from "../lib/content-core";
import { evidenceClaimSchema, verificationStatusSchema } from "../lib/schema";
import {
  isConfirmed,
  isDisputed,
  needsVerificationBadge,
} from "../lib/types";
import type { VerificationStatus } from "../lib/types";

import { productionContent } from "./helpers";

const ALL_STATUSES = verificationStatusSchema.options as VerificationStatus[];

function claim(patch: Record<string, unknown> = {}) {
  return {
    field: "total",
    value: "0 / 15",
    type: "public_screenshot",
    url: "https://example.com/post/1",
    checkedAt: "2026-11-21",
    agentNote: "Progress > Stats reads COLLECTIBLE CARD SETS FOUND 0 / 15.",
    ...patch,
  };
}

function contentWith(
  itemPatch: Record<string, unknown>,
): RawContent {
  return {
    manifest: { contentVersion: 7, updatedAt: "2026-11-21" },
    missions: { chapters: [] },
    collectibles: {
      categories: [
        {
          id: "cards",
          name: "Cards",
          requiredFor100: true,
          items: [
            {
              id: "c-cards-001",
              status: "active",
              name: "A card",
              addedIn: 1,
              verification: {
                status: "community-reported",
                verifiedAt: null,
              },
              ...itemPatch,
            },
          ],
        },
      ],
    },
    activities: { categories: [] },
    changelog: { entries: [] },
    sizes: { platforms: [] },
    sources: { sources: [{ id: "s1", name: "S", url: "https://x.test", accessedAt: "2026-11-20", publishedAt: null }] },
  };
}

/* -------------------------------------------------------------------------- */
/* The vocabulary                                                             */
/* -------------------------------------------------------------------------- */

describe("the verification vocabulary", () => {
  it("keeps gameplay-verified separate from confirmed-in-game", () => {
    // The whole point: reading someone's footage is not playing the game.
    // Collapsing these would make the site claim first-hand verification it
    // does not have.
    expect(ALL_STATUSES).toContain("gameplay-verified");
    expect(ALL_STATUSES).toContain("confirmed-in-game");
    expect("gameplay-verified").not.toBe("confirmed-in-game");
  });

  it("counts gameplay-verified as confirmed for indexing", () => {
    // Stronger than three agreeing guides, which already qualifies.
    expect(isConfirmed("gameplay-verified")).toBe(true);
  });

  it("does not count a disputed fact as confirmed", () => {
    expect(isConfirmed("disputed")).toBe(false);
    expect(isDisputed("disputed")).toBe(true);
    expect(isDisputed("community-reported")).toBe(false);
  });

  it("labels everything except our own in-game check", () => {
    for (const status of ALL_STATUSES) {
      expect(needsVerificationBadge(status)).toBe(
        status !== "confirmed-in-game",
      );
    }
  });

  it("explains every status on the methodology page", () => {
    // A status with no entry here is a label a reader sees and cannot look up.
    expect([...STATUS_ORDER].sort()).toEqual([...ALL_STATUSES].sort());
  });
});

/* -------------------------------------------------------------------------- */
/* Claim records                                                              */
/* -------------------------------------------------------------------------- */

describe("evidence claims", () => {
  it("accept a complete claim and default the optional fields", () => {
    const parsed = evidenceClaimSchema.parse(claim());

    expect(parsed.timestamp).toBeNull();
    expect(parsed.capturedBy).toBeNull();
    expect(parsed.contradicts).toBe(false);
  });

  it("require a real URL, so a claim can always be checked", () => {
    expect(() => evidenceClaimSchema.parse(claim({ url: "not a url" }))).toThrow();
    expect(() => evidenceClaimSchema.parse(claim({ url: "" }))).toThrow();
  });

  it("require a note saying what is visible", () => {
    expect(() => evidenceClaimSchema.parse(claim({ agentNote: "" }))).toThrow();
  });

  it("require the value as shown", () => {
    expect(() => evidenceClaimSchema.parse(claim({ value: "" }))).toThrow();
  });

  it("reject a source type we do not accept", () => {
    // A guide's own graphic is not footage.
    expect(() =>
      evidenceClaimSchema.parse(claim({ type: "guide_graphic" })),
    ).toThrow();
  });

  it("reject unknown fields, so a typo cannot be silently stored", () => {
    expect(() =>
      evidenceClaimSchema.parse(claim({ capturedby: "someone" })),
    ).toThrow();
  });
});

/* -------------------------------------------------------------------------- */
/* Build-time enforcement                                                     */
/* -------------------------------------------------------------------------- */

describe("gameplay-verified cannot be asserted by hand", () => {
  function issuesFor(patch: Record<string, unknown>): string[] {
    return collectContentIssues(parseContentBundle(contentWith(patch)));
  }

  it("fails when nothing backs the claim", () => {
    const issues = issuesFor({
      verification: { status: "gameplay-verified", verifiedAt: "2026-11-21" },
    });

    expect(
      issues.some((issue) => issue.includes("no supporting evidence claim")),
    ).toBe(true);
  });

  it("passes when a linked claim backs it", () => {
    const issues = issuesFor({
      verification: { status: "gameplay-verified", verifiedAt: "2026-11-21" },
      evidence: {
        sources: ["s1"],
        agreement: 1,
        claims: [claim()],
      },
    });

    expect(
      issues.some((issue) => issue.includes("no supporting evidence claim")),
    ).toBe(false);
  });

  it("does not accept a contradicting claim as support for itself", () => {
    const issues = issuesFor({
      verification: { status: "gameplay-verified", verifiedAt: "2026-11-21" },
      evidence: {
        sources: ["s1"],
        agreement: 1,
        claims: [claim({ contradicts: true })],
      },
    });

    expect(
      issues.some((issue) => issue.includes("no supporting evidence claim")),
    ).toBe(true);
  });
});

describe("a dispute must point at what contradicts us", () => {
  function issuesFor(patch: Record<string, unknown>): string[] {
    return collectContentIssues(parseContentBundle(contentWith(patch)));
  }

  it("fails on a bare disputed status", () => {
    const issues = issuesFor({
      verification: { status: "disputed", verifiedAt: null },
    });

    expect(
      issues.some((issue) =>
        issue.includes("neither a contradicting claim nor a conflict"),
      ),
    ).toBe(true);
  });

  it("passes with a contradicting claim", () => {
    const issues = issuesFor({
      verification: { status: "disputed", verifiedAt: null },
      evidence: {
        sources: ["s1"],
        agreement: 1,
        claims: [claim({ contradicts: true, value: "0 / 18" })],
      },
    });

    expect(
      issues.some((issue) =>
        issue.includes("neither a contradicting claim nor a conflict"),
      ),
    ).toBe(false);
  });

  it("passes with a recorded conflict, for a dispute between guides", () => {
    const issues = issuesFor({
      verification: { status: "disputed", verifiedAt: null },
      evidence: {
        sources: ["s1"],
        agreement: 1,
        conflicts: ["One guide says 15, another says 18."],
      },
    });

    expect(
      issues.some((issue) =>
        issue.includes("neither a contradicting claim nor a conflict"),
      ),
    ).toBe(false);
  });
});

/* -------------------------------------------------------------------------- */
/* The published dataset                                                      */
/* -------------------------------------------------------------------------- */

describe("the published dataset", () => {
  const bundle = parseContentBundle(productionContent());

  it("claims no gameplay verification yet, because none has been found", () => {
    const entities = [
      ...bundle.allGroups.flatMap((group) => group.items),
      ...bundle.requirementGroups.flatMap((group) => group.requirements),
      ...bundle.trophies,
    ];

    const claimed = entities.filter(
      (entity) => entity.verification.status === "gameplay-verified",
    );

    // Run 1 of the evidence hunter found nothing: Reddit and Imgur block our
    // crawler and no guide page carried an in-game capture. If this ever
    // fails, footage was found — update the number, do not delete the test.
    expect(claimed).toHaveLength(0);
  });

  it("never carries a claim without a link to the original", () => {
    for (const group of bundle.allGroups) {
      for (const item of group.items) {
        for (const entry of item.evidence?.claims ?? []) {
          expect(entry.url).toMatch(/^https?:\/\//);
          expect(entry.agentNote.trim()).toBeTruthy();
        }
      }
    }
  });
});
