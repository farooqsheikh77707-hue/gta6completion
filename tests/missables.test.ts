import { describe, expect, it } from "vitest";

import { collectContentIssues, parseContentBundle } from "../lib/content-core";
import {
  collectMissables,
  CONFIDENCE_LABEL,
  MIN_EVIDENCED_MISSABLES,
  missableConfidence,
  missablesPageIsIndexable,
  summariseMissables,
} from "../lib/missables";
import { missableSchema } from "../lib/schema";
import type { Missable } from "../lib/types";

import { productionContent } from "./helpers";

const bundle = parseContentBundle(productionContent());
const claims = collectMissables(bundle);

function missable(overrides: Record<string, unknown> = {}) {
  return {
    lockedAfter: "ch01",
    permanent: true,
    doBefore: "Do the thing first.",
    alternative: null,
    ...overrides,
  };
}

/* -------------------------------------------------------------------------- */
/* The three-state permanent flag                                             */
/* -------------------------------------------------------------------------- */

describe("missability confidence", () => {
  it("reads permanent, recoverable and disputed from the flag", () => {
    expect(
      missableConfidence({ permanent: true } as Missable),
    ).toBe("permanent");
    expect(
      missableConfidence({ permanent: false } as Missable),
    ).toBe("recoverable");
    // The important one: unknown must not round up to "permanent".
    expect(
      missableConfidence({ permanent: null } as Missable),
    ).toBe("disputed");
  });

  it("has a label for every confidence level", () => {
    for (const level of ["permanent", "recoverable", "disputed"] as const) {
      expect(CONFIDENCE_LABEL[level].trim()).toBeTruthy();
    }
  });

  it("never describes a disputed claim as permanent", () => {
    expect(CONFIDENCE_LABEL.disputed.toLowerCase()).not.toContain("permanent");
  });
});

describe("the missable schema", () => {
  it("accepts a settled claim", () => {
    expect(() => missableSchema.parse(missable())).not.toThrow();
    expect(() =>
      missableSchema.parse(missable({ permanent: false })),
    ).not.toThrow();
  });

  it("requires a dispute note whenever permanent is unknown", () => {
    // Otherwise the page would show "not established" with nothing to read,
    // which tells a player there is doubt but not what the doubt is.
    expect(() =>
      missableSchema.parse(missable({ permanent: null })),
    ).toThrow();

    expect(() =>
      missableSchema.parse(
        missable({ permanent: null, dispute: "Two guides disagree." }),
      ),
    ).not.toThrow();
  });

  it("defaults the optional fields", () => {
    const parsed = missableSchema.parse(missable());

    expect(parsed.dispute).toBeNull();
    expect(parsed.evidence).toBeNull();
  });

  it("rejects an empty deadline or instruction", () => {
    expect(() => missableSchema.parse(missable({ lockedAfter: "" }))).toThrow();
    expect(() => missableSchema.parse(missable({ doBefore: "" }))).toThrow();
  });
});

/* -------------------------------------------------------------------------- */
/* Collection                                                                 */
/* -------------------------------------------------------------------------- */

describe("collecting missable claims", () => {
  it("finds every claim on items and trophies", () => {
    const itemClaims = bundle.allGroups
      .flatMap((group) => group.items)
      .filter((item) => item.status === "active" && item.missable).length;
    const trophyClaims = bundle.trophies.filter(
      (trophy) => trophy.status === "active" && trophy.missable,
    ).length;

    expect(claims.length).toBe(itemClaims + trophyClaims);
    expect(claims.length).toBeGreaterThan(0);
  });

  it("includes the disputed trophy warning", () => {
    const trophy = claims.find(
      (claim) => claim.entityId === "t-positive-mental-attitude",
    );

    expect(trophy).toBeDefined();
    expect(trophy?.kind).toBe("trophy");
    expect(trophy?.confidence).toBe("disputed");
    expect(trophy?.missable.dispute).toBeTruthy();
  });

  it("gives every claim a route to act on", () => {
    for (const claim of claims) {
      expect(claim.href.startsWith("/")).toBe(true);
      expect(claim.entityName.trim()).toBeTruthy();
    }
  });

  it("carries the spoiler flag through, so names can be hidden", () => {
    for (const claim of claims) {
      expect(typeof claim.spoiler).toBe("boolean");
    }
  });

  it("puts established claims above disputed ones", () => {
    const order = claims.map((claim) => claim.confidence);
    const firstDisputed = order.indexOf("disputed");
    const lastPermanent = order.lastIndexOf("permanent");

    if (firstDisputed !== -1 && lastPermanent !== -1) {
      expect(lastPermanent).toBeLessThan(firstDisputed);
    }
  });

  it("summarises by confidence", () => {
    const summary = summariseMissables(claims);

    expect(
      summary.permanent + summary.disputed + summary.recoverable,
    ).toBe(summary.total);
    expect(summary.disputed).toBeGreaterThan(0);
  });
});

/* -------------------------------------------------------------------------- */
/* Indexing                                                                   */
/* -------------------------------------------------------------------------- */

describe("the missables page gate", () => {
  it("needs claims that carry their own evidence", () => {
    expect(missablesPageIsIndexable([]).indexable).toBe(false);
    expect(missablesPageIsIndexable(claims).indexable).toBe(
      claims.filter(
        (claim) =>
          claim.missable.evidence !== null || claim.entityEvidence !== null,
      ).length >= MIN_EVIDENCED_MISSABLES,
    );
  });

  it("says why when it refuses", () => {
    const decision = missablesPageIsIndexable([]);

    expect(decision.reason).toContain(String(MIN_EVIDENCED_MISSABLES));
  });
});

/* -------------------------------------------------------------------------- */
/* Build-time integrity                                                       */
/* -------------------------------------------------------------------------- */

describe("published missable claims", () => {
  it("raise no cross-file issues", () => {
    expect(collectContentIssues(bundle)).toEqual([]);
  });

  /*
   * A deadline must point at something the reader can go and find. It used to
   * have to be a chapter; most real deadlines turned out to be a specific
   * mission, and naming the chapter instead would tell a player the window
   * closes at the end of it when it shuts partway through.
   */
  it("point at a group or an active item that exists", () => {
    const deadlineIds = new Set(bundle.allGroups.map((group) => group.id));
    for (const group of bundle.allGroups) {
      for (const item of group.items) {
        if (item.status === "active") deadlineIds.add(item.id);
      }
    }

    for (const claim of claims) {
      expect(deadlineIds.has(claim.missable.lockedAfter)).toBe(true);
    }
  });

  /* The id is for checking; the label is what a reader actually sees. */
  it("resolve their deadline to a readable name", () => {
    for (const claim of claims) {
      expect(claim.missable.lockedAfterLabel).toBeTruthy();
      expect(claim.missable.lockedAfterLabel).not.toMatch(/^(m|ch|a|r|t)-/);
    }
  });

  /*
   * This leaked twice in one day. Giving deadlines a readable label turned
   * "before the chapter ends" into a real mission name, which is an
   * improvement everywhere except Chapter 5, where every name is hidden. It
   * reached the missables page and an aria-label before being caught.
   *
   * Not even its own name. That exemption looked safe and was not: the
   * missables page lists these claims with the entity name itself hidden, so a
   * self-referencing deadline printed it straight back onto the page.
   */
  it("never name a spoiler-hidden mission as a deadline", () => {
    const hiddenNames = new Set<string>();
    for (const group of bundle.allGroups) {
      for (const item of group.items) {
        if (item.spoiler && item.status === "active") hiddenNames.add(item.name);
      }
    }
    expect(hiddenNames.size).toBeGreaterThan(0);

    const leaks = claims
      .filter((claim) => hiddenNames.has(claim.missable.lockedAfterLabel ?? ""))
      .map((claim) => `${claim.entityId} names "${claim.missable.lockedAfterLabel}"`);

    expect(leaks).toEqual([]);
  });

  it("never assert permanent loss without evidence of their own", () => {
    for (const claim of claims) {
      if (claim.missable.permanent !== true) continue;
      // Spec 10.2: a player restarts a playthrough over one of these.
      expect(claim.missable.evidence ?? claim.entityEvidence).not.toBeNull();
    }
  });

  it("cite only sources that exist", () => {
    const sourceIds = new Set(bundle.sources.map((source) => source.id));

    for (const claim of claims) {
      for (const id of claim.missable.evidence?.sources ?? []) {
        expect(sourceIds.has(id)).toBe(true);
      }
    }
  });

  it("record the contradiction behind the disputed trophy", () => {
    const trophy = claims.find(
      (claim) => claim.entityId === "t-positive-mental-attitude",
    );

    expect(trophy?.missable.evidence?.conflicts.length ?? 0).toBeGreaterThan(0);
    // It is one source against another, so it must not claim agreement.
    expect(trophy?.missable.evidence?.agreement).toBeLessThan(3);
  });
});
