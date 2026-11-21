import { describe, expect, it } from "vitest";

import { parseContentBundle } from "../lib/content-core";
import {
  ENTITY_TYPES,
  entityTypeFor,
  spoilerLevel,
  toCategoryRow,
  toCompletionMethod,
  toDbVerification,
  toEntityRow,
} from "../lib/import-map";
import { verificationStatusSchema } from "../lib/schema";
import type { VerificationStatus } from "../lib/types";

import { productionContent, trackedGroup, trackedItem } from "./helpers";

const bundle = parseContentBundle(productionContent());

/**
 * The content files and the database use different verification vocabularies.
 * This mapping is the single place they meet, so it is the thing most worth
 * pinning down.
 */
describe("verification mapping", () => {
  it("covers every status the content schema allows", () => {
    for (const status of verificationStatusSchema.options) {
      expect(() => toDbVerification(status, 0)).not.toThrow();
      expect(toDbVerification(status, 0)).toBeTruthy();
    }
  });

  it("promotes a corroborated community report", () => {
    // Three publications agreeing is exactly what the enum calls
    // corroborated_secondary. Flattening it would discard the distinction.
    expect(toDbVerification("community-reported", 3)).toBe(
      "corroborated_secondary",
    );
    expect(toDbVerification("community-reported", 9)).toBe(
      "corroborated_secondary",
    );
  });

  it("leaves an uncorroborated report as community_reported", () => {
    expect(toDbVerification("community-reported", 0)).toBe("community_reported");
    expect(toDbVerification("community-reported", 2)).toBe("community_reported");
  });

  it("maps both kinds of gameplay evidence to gameplay_verified", () => {
    // A documented, lossy step: the enum has one slot for gameplay evidence.
    // Which kind it was survives in evidence_claims.
    expect(toDbVerification("confirmed-in-game", 0)).toBe("gameplay_verified");
    expect(toDbVerification("gameplay-verified", 0)).toBe("gameplay_verified");
  });

  it("never silently upgrades unverified or disputed", () => {
    // Corroboration must not launder a dispute into agreement.
    expect(toDbVerification("unverified", 9)).toBe("unverified");
    expect(toDbVerification("disputed", 9)).toBe("disputed");
  });

  it("maps officially-confirmed to official_confirmed", () => {
    expect(toDbVerification("officially-confirmed", 0)).toBe(
      "official_confirmed",
    );
  });
});

describe("entity types", () => {
  it("declares a type for every group kind in the content", () => {
    const declared = new Set(ENTITY_TYPES.map((type) => type.id));

    for (const group of bundle.allGroups) {
      expect(declared.has(entityTypeFor(group))).toBe(true);
    }
    // Trophies are imported as achievements.
    expect(declared.has("achievement")).toBe(true);
  });

  it("renames chapter to mission, and leaves the others alone", () => {
    expect(entityTypeFor(trackedGroup("g", []))).toBe("collectible");
    expect(entityTypeFor({ ...trackedGroup("g", []), kind: "chapter" })).toBe(
      "mission",
    );
    expect(entityTypeFor({ ...trackedGroup("g", []), kind: "catalogue" })).toBe(
      "catalogue",
    );
  });
});

describe("spoiler level", () => {
  it("is 0 or 1, never an invented middle value", () => {
    // The column allows 0-3, but we have no data for a graded scale and a
    // guess dressed as precision is worse than a boolean.
    expect(spoilerLevel(false)).toBe(0);
    expect(spoilerLevel(true)).toBe(1);
  });
});

describe("completion methods", () => {
  it("map the three requirement types the content uses", () => {
    expect(toCompletionMethod("boolean")).toBe("boolean");
    expect(toCompletionMethod("currency")).toBe("currency");
    expect(toCompletionMethod("count")).toBe("count");
  });

  it("covers every type in the published requirements", () => {
    const allowed = new Set([
      "boolean",
      "count",
      "distinct_entities",
      "currency",
      "set_completion",
      "multi_condition",
    ]);

    for (const group of bundle.requirementGroups) {
      for (const requirement of group.requirements) {
        expect(allowed.has(toCompletionMethod(requirement.type))).toBe(true);
      }
    }
  });
});

describe("entity rows", () => {
  const group = trackedGroup("cards", []);

  it("carry a removed item as a tombstone, never a deletion", () => {
    const row = toEntityRow(
      trackedItem("c-1", { status: "removed" }),
      group,
    );

    // Progress and share links still reference the id, so the row must stay.
    expect(row.is_removed).toBe(true);
    expect(row.editorial_status).toBe("archived");
    expect(row.removed_reason).toBeTruthy();
  });

  it("publish an active item", () => {
    const row = toEntityRow(trackedItem("c-1"), group);

    expect(row.is_removed).toBe(false);
    expect(row.editorial_status).toBe("published");
  });

  it("use the permanent id as the slug", () => {
    // Ids are already URL-safe and never change, so a second slug field
    // would only create a way for the two to disagree.
    const row = toEntityRow(trackedItem("c-flamingos-001"), group);
    expect(row.slug).toBe(row.id);
  });

  it("send an absent region as an empty array, not a null element", () => {
    const row = toEntityRow(trackedItem("c-1"), group);
    expect(row.region_ids).toEqual([]);
  });

  it("default agreement and conflicts rather than emitting null", () => {
    const row = toEntityRow(trackedItem("c-1", { agreement: 0 }), group);

    expect(row.agreement).toBe(0);
    expect(row.conflicts).toEqual([]);
  });

  it("produce a valid row for every published item", () => {
    for (const entry of bundle.allGroups) {
      for (const item of entry.items) {
        const row = toEntityRow(item, entry);

        expect(row.id).toBeTruthy();
        expect(row.name).toBeTruthy();
        expect(row.category_id).toBe(entry.id);
        expect(row.spoiler_level).toBeGreaterThanOrEqual(0);
        expect(row.spoiler_level).toBeLessThanOrEqual(3);
        expect(row.agreement).toBeGreaterThanOrEqual(0);
      }
    }
  });
});

describe("category rows", () => {
  it("fall back to the id when a group has no slug", () => {
    const row = toCategoryRow({ ...trackedGroup("g-1", []), slug: null });
    expect(row.slug).toBe("g-1");
  });

  it("produce a valid row for every group", () => {
    for (const group of bundle.allGroups) {
      const row = toCategoryRow(group);

      expect(row.id).toBe(group.id);
      expect(row.slug).toBeTruthy();
      expect(row.name).toBeTruthy();
    }
  });
});

describe("the published dataset maps cleanly", () => {
  it("produces the entity count the importer reported", () => {
    const items = bundle.allGroups.flatMap((group) => group.items).length;
    const trophies = bundle.trophies.length;
    const sets = bundle.allGroups.filter(
      (group) => group.kind === "collectible" || group.kind === "catalogue",
    ).length;

    // 117 items + 55 trophies + 13 sets = 185, which is what landed.
    expect(items + trophies + sets).toBe(185);
  });

  it("maps every verification status present in the data", () => {
    const statuses = new Set<VerificationStatus>();
    for (const group of bundle.allGroups) {
      for (const item of group.items) statuses.add(item.verification.status);
    }

    for (const status of statuses) {
      expect(toDbVerification(status, 0)).toBeTruthy();
    }
  });
});
