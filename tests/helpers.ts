import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { resolveRequiredFor100 } from "../lib/completion";
import type {
  CompletionGroupInput,
  CompletionItemInput,
} from "../lib/completion";
import type { RawContent } from "../lib/content-core";
import type {
  ItemStatus,
  RequiredFor100,
  TrackedGroup,
  TrackedItem,
  VerificationStatus,
} from "../lib/types";

/**
 * An item as written in a content file: `requiredFor100` left undefined means
 * "inherit the group", exactly as in /content.
 */
export type ItemSpec = {
  id: string;
  status?: ItemStatus;
  requiredFor100?: RequiredFor100;
};

export function item(
  id: string,
  options: { status?: ItemStatus; requiredFor100?: RequiredFor100 } = {},
): ItemSpec {
  return { id, ...options };
}

/**
 * Builds engine input the same way lib/content-core.ts does, so the group
 * default really is resolved onto each item.
 */
export function group(
  id: string,
  items: ItemSpec[],
  options: {
    requiredFor100?: RequiredFor100;
    total?: number | null;
    totalConfirmed?: boolean;
    name?: string;
  } = {},
): CompletionGroupInput {
  const groupRequired =
    options.requiredFor100 === undefined ? true : options.requiredFor100;

  const resolved: CompletionItemInput[] = items.map((spec) => ({
    id: spec.id,
    status: spec.status ?? "active",
    requiredFor100: resolveRequiredFor100(spec.requiredFor100, groupRequired),
  }));

  return {
    id,
    name: options.name ?? id,
    kind: "collectible",
    slug: id,
    requiredFor100: groupRequired,
    total: options.total ?? null,
    totalConfirmed: options.totalConfirmed ?? false,
    items: resolved,
  };
}

const ROOT = fileURLToPath(new URL("..", import.meta.url));

function readJson(file: string): unknown {
  return JSON.parse(fs.readFileSync(path.join(ROOT, file), "utf8")) as unknown;
}

/** The real production content files. */
export function productionContent(): RawContent {
  return {
    manifest: readJson("content/manifest.json"),
    missions: readJson("content/missions.json"),
    collectibles: readJson("content/collectibles.json"),
    activities: readJson("content/activities.json"),
    catalogue: readJson("content/catalogue.json"),
    changelog: readJson("content/changelog.json"),
    sizes: readJson("content/sizes.json"),
    sources: readJson("content/sources.json"),
    requirements: readJson("content/requirements.json"),
    trophies: readJson("content/trophies.json"),
    regions: readJson("content/regions.json"),
    cards: readJson("content/cards.json"),
    vehicles: readJson("content/vehicles.json"),
  };
}

/** Production manifest/changelog/sizes with the dev fixture item data. */
export function fixtureContent(): RawContent {
  return {
    ...productionContent(),
    missions: readJson("fixtures/missions.json"),
    collectibles: readJson("fixtures/collectibles.json"),
    activities: readJson("fixtures/activities.json"),
    catalogue: readJson("fixtures/catalogue.json"),
    trophies: readJson("fixtures/trophies.json"),
    sources: readJson("fixtures/sources.json"),
    requirements: readJson("fixtures/requirements.json"),
    // The fixture collectibles have no card-sets category, so the real 480
    // cards would have nothing to be checked against. An empty card file is
    // the consistent fixture, not the production one.
    cards: readJson("fixtures/cards.json"),
    vehicles: readJson("fixtures/vehicles.json"),
  };
}

export function trackedItem(
  id: string,
  options: {
    status?: ItemStatus;
    requiredFor100?: RequiredFor100;
    verification?: VerificationStatus;
    hint?: string | null;
    notes?: string | null;
    spoiler?: boolean;
    /** Number of independent sources that agree; 0 means no evidence block. */
    agreement?: number;
    conflicts?: string[];
  } = {},
): TrackedItem {
  const verification = options.verification ?? "confirmed-in-game";
  const agreement = options.agreement ?? 0;

  return {
    id,
    status: options.status ?? "active",
    name: `Item ${id}`,
    requiredFor100:
      options.requiredFor100 === undefined ? true : options.requiredFor100,
    spoiler: options.spoiler ?? false,
    region: null,
    hint: options.hint === undefined ? "A hint of our own." : options.hint,
    notes: options.notes ?? null,
    character: null,
    giver: null,
    trophy: null,
    locations: [],
    prerequisites: [],
    target: null,
    missable: null,
    walkthrough: null,
    addedIn: 1,
    verifiedIn: null,
    verification: {
      status: verification,
      verifiedAt: verification === "confirmed-in-game" ? "2026-11-19" : null,
    },
    evidence:
      agreement > 0
        ? {
            sources: Array.from({ length: agreement }, (_, i) => `src-${i}`),
            agreement,
            conflicts: options.conflicts ?? [],
            trophyCorroborated: false,
          }
        : null,
    ordinal: 1,
  };
}

export function trackedGroup(
  id: string,
  items: TrackedItem[],
  options: {
    total?: number | null;
    totalConfirmed?: boolean;
    requiredFor100?: RequiredFor100;
  } = {},
): TrackedGroup {
  return {
    id,
    name: id,
    kind: "collectible",
    slug: id,
    requiredFor100:
      options.requiredFor100 === undefined ? true : options.requiredFor100,
    total: options.total ?? null,
    totalConfirmed: options.totalConfirmed ?? false,
    blurb: null,
    evidence: null,
    trackedVia: null,
    breakdown: [],
    guide: [],
    items,
  };
}

export type MockStorage = {
  data: Record<string, string>;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export function mockStorage(
  initial: Record<string, string> = {},
  options: { failWrites?: boolean } = {},
): MockStorage {
  const data: Record<string, string> = { ...initial };

  return {
    data,
    getItem(key) {
      return key in data ? data[key] : null;
    },
    setItem(key, value) {
      if (options.failWrites) {
        const error = new Error("quota exceeded");
        error.name = "QuotaExceededError";
        throw error;
      }
      data[key] = value;
    },
    removeItem(key) {
      delete data[key];
    },
  };
}
