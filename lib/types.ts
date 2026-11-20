/**
 * Shared, client-safe types. Server-only content loading lives in lib/content.ts;
 * everything here can cross the server/client boundary as plain JSON.
 */

export type VerificationStatus =
  | "confirmed-in-game"
  | "officially-confirmed"
  | "community-reported"
  | "unverified";

/** Statuses that count as "confirmed" for the indexing threshold and trust tag. */
export const CONFIRMED_STATUSES: readonly VerificationStatus[] = [
  "confirmed-in-game",
  "officially-confirmed",
];

export function isConfirmed(status: VerificationStatus): boolean {
  return CONFIRMED_STATUSES.includes(status);
}

export type ItemStatus = "active" | "removed";

/**
 * true = counts toward 100%, false = optional, null = not known yet.
 * `null` is never treated as optional: it is excluded from the percentage and
 * flagged, which makes the whole result provisional.
 */
export type RequiredFor100 = boolean | null;

export type Verification = {
  status: VerificationStatus;
  verifiedAt: string | null;
};

/**
 * Provenance for items compiled from public sources. `agreement` counts
 * independent sources, which can be fewer than `sources.length`.
 */
export type Evidence = {
  sources: string[];
  agreement: number;
  conflicts: string[];
  trophyCorroborated: boolean;
};

export type SourceRecord = {
  id: string;
  name: string;
  url: string;
  /** When we read it. */
  accessedAt: string;
  /** The date the page states for itself, or null where it states none. */
  publishedAt: string | null;
};

/**
 * How many independent sources must agree before compiled data is treated as
 * solid enough to index, in the absence of our own in-game check.
 */
export const CROSS_CHECK_AGREEMENT = 3;

/** Confirmed by us, or agreed on by enough independent sources. */
export function isCrossChecked(evidence: Evidence | null): boolean {
  return (evidence?.agreement ?? 0) >= CROSS_CHECK_AGREEMENT;
}

/**
 * One walkthrough step. `spoiler` is per step: "drive to the marina" is safe
 * to read where the step after it is not.
 */
export type WalkthroughStep = {
  text: string;
  spoiler: boolean;
  optional: boolean;
  choice: string | null;
  sourceId: string | null;
};

export type Walkthrough = {
  steps: WalkthroughStep[];
  unlockedBy: string[];
  unlocks: string[];
  rewards: string[];
  evidence: Evidence | null;
};

export type Missable = {
  lockedAfter: string;
  permanent: boolean;
  doBefore: string;
  alternative: string | null;
};

export type GroupKind =
  | "chapter"
  | "collectible"
  | "activity"
  /** Discovery domains: things you find rather than complete. */
  | "catalogue";

/** Noun used in spoiler-safe placeholders, e.g. "Chapter 1 · Mission 4". */
export function itemNoun(kind: GroupKind): string {
  switch (kind) {
    case "chapter":
      return "Mission";
    case "activity":
      return "Activity";
    default:
      return "Item";
  }
}

/** An item after content normalisation: group defaults already resolved. */
export type TrackedItem = {
  id: string;
  status: ItemStatus;
  name: string;
  /** Resolved from the item, falling back to its group. */
  requiredFor100: RequiredFor100;
  spoiler: boolean;
  region: string | null;
  hint: string | null;
  notes: string | null;
  character: string | null;
  /** Who hands out a side-mission strand. */
  giver: string | null;
  /** A trophy this item contributes to, where one does. */
  trophy: string | null;
  /** Atlas positions, empty until someone has a verified one. */
  locations: {
    x: number;
    y: number;
    accuracy: "exact" | "high" | "approximate" | "unknown" | "disputed";
    radius: number | null;
    regionId: string | null;
    sourceId: string | null;
    note: string | null;
  }[];
  prerequisites: string[];
  /**
   * How many are needed, for a requirement counted in units rather than ticked
   * once ("scan 200 vehicles"). null means a plain one-tick item.
   */
  target: number | null;
  missable: Missable | null;
  /** Null until we have played it or sources agree on the steps. */
  walkthrough: Walkthrough | null;
  addedIn: number;
  verifiedIn: number | null;
  verification: Verification;
  /** Null for items we confirmed ourselves rather than compiled. */
  evidence: Evidence | null;
  /** Index of this item in its group, used for the spoiler-safe placeholder. */
  ordinal: number;
};

/**
 * Chapters, collectible categories and activity categories are all "groups" so
 * that one completion engine covers the whole site.
 */
export type TrackedGroup = {
  id: string;
  name: string;
  kind: GroupKind;
  /** URL segment for /collectibles/[category]; null when the group has no page. */
  slug: string | null;
  /** Group-level default; an item's own value overrides it. */
  requiredFor100: RequiredFor100;
  total: number | null;
  totalConfirmed: boolean;
  blurb: string | null;
  /** Where the category's own totals came from. */
  evidence: Evidence | null;
  /** The 100% requirement this category is counted through, if any. */
  trackedVia: string | null;
  /** Sub-counts inside the category, where a source breaks them out. */
  breakdown: { name: string; total: number | null; note: string | null }[];
  items: TrackedItem[];
};

export type Manifest = {
  contentVersion: number;
  updatedAt: string;
};

export type ChangelogEntry = {
  contentVersion: number;
  date: string;
  summary: string;
};

/**
 * Shape version of the saved record. Lives here, not in lib/schema.ts, so the
 * client can read it without pulling Zod onto the critical path.
 *
 * 1 -> 2 added `counts` for quantity requirements.
 */
export const CURRENT_STORAGE_SCHEMA = 2 as const;

export type ProgressSettings = {
  spoilers: boolean;
  hideCompleted: boolean;
};

export type Progress = {
  storageSchema: 2;
  lastSeenContentVersion: number;
  lastCategory: string | null;
  /**
   * The authoritative "done" set, including quantity items that have reached
   * their target. The completion engine reads only this.
   */
  checked: string[];
  /**
   * Partial progress on quantity requirements, e.g. { "c-scans-001": 120 }.
   * Display and resume only: an entry here never makes an item count as done
   * on its own, and `checked` is kept in lockstep by lib/progress.ts.
   */
  counts: Record<string, number>;
  updatedAt: string;
  settings: ProgressSettings;
};

export type ProgressExport = {
  storageSchema: number;
  contentVersion: number;
  checked: string[];
  counts?: Record<string, number>;
  exportedAt?: string;
};
