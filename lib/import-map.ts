import type { TrackedGroup, TrackedItem, VerificationStatus } from "./types";

/**
 * Maps the published JSON content onto the database vocabulary.
 *
 * Kept separate from the importer script so the mapping decisions are
 * testable without a database connection — they are the part most likely to
 * be wrong, and the part a reviewer should be able to read on its own.
 *
 * There are TWO verification vocabularies in this project and that is
 * deliberate: the content files use hyphenated names that read well in the
 * UI, and the database uses the underscored enum from the specification. The
 * mapping below is the single place they meet. It is not a second competing
 * vocabulary; it is one translation, written down once.
 */

export type DbVerification =
  | "gameplay_verified"
  | "official_confirmed"
  | "corroborated_secondary"
  | "reported"
  | "community_reported"
  | "unverified"
  | "disputed";

/**
 * Content status plus corroboration, mapped to the database enum.
 *
 * `agreement` is taken into account on purpose. A community-reported item
 * that three publications agree on is exactly what the database enum calls
 * `corroborated_secondary`, and flattening it to `community_reported` would
 * throw away the distinction the whole evidence model exists to make.
 *
 * The one lossy step: `confirmed-in-game` (we played it) and
 * `gameplay-verified` (we read it off someone else's public footage) both
 * land on `gameplay_verified`, because the enum has one slot for gameplay
 * evidence. Which kind it was survives in `evidence_claims`, where the claim
 * records the footage and who captured it.
 */
export function toDbVerification(
  status: VerificationStatus,
  agreement: number,
): DbVerification {
  switch (status) {
    case "confirmed-in-game":
    case "gameplay-verified":
      return "gameplay_verified";
    case "officially-confirmed":
      return "official_confirmed";
    case "disputed":
      return "disputed";
    case "unverified":
      return "unverified";
    case "community-reported":
      return agreement >= 3 ? "corroborated_secondary" : "community_reported";
  }
}

/** Our group kinds, as `entity_types` rows. */
export const ENTITY_TYPES: { id: string; name: string; description: string }[] =
  [
    { id: "mission", name: "Mission", description: "A story mission." },
    {
      id: "collectible",
      name: "Collectible",
      description: "A collectible item, usually part of a set.",
    },
    {
      id: "activity",
      name: "Activity",
      description: "A side activity, strand or challenge.",
    },
    {
      id: "catalogue",
      name: "Catalogue entry",
      description: "A discovery domain entry: vehicle, animal, weapon.",
    },
    {
      id: "achievement",
      name: "Achievement",
      description: "A platform trophy or achievement.",
    },
  ];

export function entityTypeFor(group: TrackedGroup): string {
  return group.kind === "chapter" ? "mission" : group.kind;
}

/**
 * Spoiler level is 0–3 in the database and a boolean in the content files.
 *
 * Mapped to 0 or 1 rather than inventing intermediate levels. A graded scale
 * we have no data for would be a guess dressed as precision.
 */
export function spoilerLevel(spoiler: boolean): number {
  return spoiler ? 1 : 0;
}

export type EntityRow = {
  id: string;
  slug: string;
  name: string;
  alternative_names: string[];
  entity_type: string;
  category_id: string;
  description: string | null;
  region_ids: string[];
  spoiler_level: number;
  is_trackable: boolean;
  editorial_status: string;
  verification_status: DbVerification;
  verified_at: string | null;
  verified_in: number | null;
  agreement: number;
  conflicts: string[];
  is_removed: boolean;
  removed_reason: string | null;
};

export function toEntityRow(
  item: TrackedItem,
  group: TrackedGroup,
): EntityRow {
  const removed = item.status === "removed";

  return {
    id: item.id,
    // Ids are already kebab-case and permanent, so they double as slugs.
    slug: item.id,
    name: item.name,
    alternative_names: [],
    entity_type: entityTypeFor(group),
    category_id: group.id,
    // Our own words about the item, which is what `description` is for.
    description: item.notes ?? item.hint ?? null,
    region_ids: item.region === null ? [] : [item.region],
    spoiler_level: spoilerLevel(item.spoiler),
    is_trackable: true,
    // A removed item is a tombstone, never deleted.
    editorial_status: removed ? "archived" : "published",
    verification_status: toDbVerification(
      item.verification.status,
      item.evidence?.agreement ?? 0,
    ),
    verified_at: item.verification.verifiedAt,
    verified_in: item.verifiedIn,
    agreement: item.evidence?.agreement ?? 0,
    conflicts: item.evidence?.conflicts ?? [],
    is_removed: removed,
    removed_reason: removed ? "Withdrawn as incorrect." : null,
  };
}

export type CategoryRow = {
  id: string;
  entity_type: string;
  name: string;
  slug: string;
  blurb: string | null;
};

export function toCategoryRow(group: TrackedGroup): CategoryRow {
  return {
    id: group.id,
    entity_type: entityTypeFor(group),
    name: group.name,
    slug: group.slug ?? group.id,
    blurb: group.blurb,
  };
}

/** Requirement types map straight onto `completion_method`. */
export function toCompletionMethod(type: string): string {
  switch (type) {
    case "boolean":
      return "boolean";
    case "currency":
      return "currency";
    default:
      return "count";
  }
}
