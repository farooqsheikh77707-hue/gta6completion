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

export type Missable = {
  lockedAfter: string;
  permanent: boolean;
  doBefore: string;
  alternative: string | null;
};

export type GroupKind = "chapter" | "collectible" | "activity";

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
  prerequisites: string[];
  missable: Missable | null;
  addedIn: number;
  verifiedIn: number | null;
  verification: Verification;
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
 */
export const CURRENT_STORAGE_SCHEMA = 1 as const;

export type ProgressSettings = {
  spoilers: boolean;
  hideCompleted: boolean;
};

export type Progress = {
  storageSchema: 1;
  lastSeenContentVersion: number;
  lastCategory: string | null;
  checked: string[];
  updatedAt: string;
  settings: ProgressSettings;
};

export type ProgressExport = {
  storageSchema: number;
  contentVersion: number;
  checked: string[];
  exportedAt?: string;
};
