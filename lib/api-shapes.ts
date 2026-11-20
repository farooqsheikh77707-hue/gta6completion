import type { ApiMeta } from "./api";
import type { Manifest, TrackedGroup, TrackedItem } from "./types";

/**
 * The shapes the API returns.
 *
 * Deliberately not the internal types: an API response is a contract, so it
 * is written out by hand and changes only on purpose. Internal fields with no
 * meaning to a caller — the spoiler placeholder ordinal, fixture flags — are
 * left out, and names are spelled the way the documentation spells them.
 */

export type ApiEntity = {
  id: string;
  name: string;
  /** `mission`, `collectible`, `activity` or `catalogue`. */
  kind: string;
  categoryId: string;
  categoryName: string;
  /** Null where not known yet, which is not the same as false. */
  requiredFor100: boolean | null;
  spoiler: boolean;
  region: string | null;
  hint: string | null;
  notes: string | null;
  character: string | null;
  giver: string | null;
  trophy: string | null;
  /** Units needed where this is counted rather than ticked once. */
  target: number | null;
  missable: TrackedItem["missable"];
  /** Only ever positions the map would show. */
  locations: TrackedItem["locations"];
  prerequisites: string[];
  verification: TrackedItem["verification"];
  evidence: TrackedItem["evidence"];
  /** Number of steps published, so a caller can tell there is one to fetch. */
  walkthroughSteps: number;
  url: string;
};

export type ApiCategory = {
  id: string;
  name: string;
  kind: string;
  slug: string | null;
  requiredFor100: boolean | null;
  total: number | null;
  totalConfirmed: boolean;
  blurb: string | null;
  trackedVia: string | null;
  breakdown: TrackedGroup["breakdown"];
  evidence: TrackedGroup["evidence"];
  itemCount: number;
  url: string;
};

export function apiMeta(manifest: Manifest, count?: number): ApiMeta {
  return {
    contentVersion: manifest.contentVersion,
    updatedAt: manifest.updatedAt,
    ...(count === undefined ? {} : { count }),
  };
}

function kindName(kind: TrackedGroup["kind"]): string {
  return kind === "chapter" ? "mission" : kind;
}

export function toApiEntity(
  item: TrackedItem,
  group: TrackedGroup,
  url: string,
): ApiEntity {
  return {
    id: item.id,
    name: item.name,
    kind: kindName(group.kind),
    categoryId: group.id,
    categoryName: group.name,
    requiredFor100: item.requiredFor100,
    spoiler: item.spoiler,
    region: item.region,
    hint: item.hint,
    notes: item.notes,
    character: item.character,
    giver: item.giver,
    trophy: item.trophy,
    target: item.target,
    missable: item.missable,
    locations: item.locations,
    prerequisites: item.prerequisites,
    verification: item.verification,
    evidence: item.evidence,
    walkthroughSteps: item.walkthrough?.steps.length ?? 0,
    url,
  };
}

export function toApiCategory(group: TrackedGroup, url: string): ApiCategory {
  return {
    id: group.id,
    name: group.name,
    kind: kindName(group.kind),
    slug: group.slug,
    requiredFor100: group.requiredFor100,
    total: group.total,
    totalConfirmed: group.totalConfirmed,
    blurb: group.blurb,
    trackedVia: group.trackedVia,
    breakdown: group.breakdown,
    evidence: group.evidence,
    itemCount: group.items.filter((item) => item.status === "active").length,
    url,
  };
}
