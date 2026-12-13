import { z } from "zod";

import { resolveRequiredFor100 } from "./completion";
import type { CompletionGroupInput } from "./completion";
import { displayName } from "./display-name";
import { spoilerPlaceholder } from "./item-label";
import { groupHref } from "./routes";
import {
  activitiesFileSchema,
  cardsFileSchema,
  changelogFileSchema,
  collectiblesFileSchema,
  contentGroupSchema,
  manifestSchema,
  missionsFileSchema,
  regionsFileSchema,
  requirementsFileSchema,
  sizesFileSchema,
  sourcesFileSchema,
  trophiesFileSchema,
  vehiclesFileSchema,
} from "./schema";
import type { RequirementGroup } from "./requirements";
import type { MapMarker, MapRegion } from "./map";
import { isPubliclyVisible } from "./map";
import type { Trophy } from "./trophies";
import type {
  ContentGroup,
  SizesFile,
  TrophyEstimate,
  TrophyXbox,
} from "./schema";
import { isConfirmed, itemNoun } from "./types";
import type {
  CardsData,
  ChangelogEntry,
  GroupKind,
  Manifest,
  SourceRecord,
  TrackedGroup,
  TrackedItem,
  VehiclesData,
} from "./types";
import { missionName } from "./mission-names";

/**
 * Platform-free content parsing and normalisation.
 *
 * Shared by lib/content.ts (which feeds the pages) and
 * scripts/validate-content.ts (the build gate), so there is exactly one
 * definition of what valid content means.
 */

export type RawContent = {
  manifest: unknown;
  missions: unknown;
  collectibles: unknown;
  activities: unknown;
  changelog: unknown;
  sizes: unknown;
  /** Optional so existing deployments without the file still parse. */
  sources?: unknown;
  requirements?: unknown;
  trophies?: unknown;
  regions?: unknown;
  catalogue?: unknown;
  /** Generated from data/cards/*.csv by scripts/build-cards.ts. */
  cards?: unknown;
  /** Generated from data/vehicles/*.csv by scripts/build-vehicles.ts. */
  vehicles?: unknown;
};

export type ContentBundle = {
  manifest: Manifest;
  missions: TrackedGroup[];
  collectibles: TrackedGroup[];
  activities: TrackedGroup[];
  /** Discovery domains: vehicles, animals, weapons and the like. */
  catalogue: TrackedGroup[];
  changelog: ChangelogEntry[];
  sizes: SizesFile;
  /** Where compiled items say their information came from. */
  sources: SourceRecord[];
  /** The in-game 100% checklist, tracked separately from items. */
  requirementGroups: RequirementGroup[];
  /** The third completion system, out of 55. */
  trophies: Trophy[];
  /** Difficulty and time figures other guides publish, and we do not. */
  trophyEstimates: TrophyEstimate[];
  /** The Xbox side of the same list, where there is no platinum. */
  trophyXbox: TrophyXbox | null;
  /** Schematic region outlines for the atlas. Not real geography. */
  regions: MapRegion[];
  /**
   * Every individual collectible card and where it sits.
   *
   * Separate from the `collectibles` category of the same subject: that holds
   * the eighteen sets as one tracked item apiece, which is how the game counts
   * them. This is the 480 cards underneath, which the game does not count but
   * a player still has to find.
   */
  cards: CardsData;
  /**
   * The 277 base models and 281 standout one-offs.
   *
   * Separate from the `catalogue` group of the same subject: that holds the
   * totals the 100% requirement counts, this holds the named records
   * underneath them.
   */
  vehicles: VehiclesData;
  /** Every group on the site, in page order. */
  allGroups: TrackedGroup[];
  /** Every id in the content files, active and removed. */
  allItemIds: string[];
  /**
   * Requirement ids. Tracked the same way items are — they go into `checked`
   * and `counts` and are encoded into share links — so they need registry
   * entries too.
   */
  allRequirementIds: string[];
};

export class ContentValidationError extends Error {
  constructor(public readonly issues: string[]) {
    super(`Content validation failed:\n  - ${issues.join("\n  - ")}`);
    this.name = "ContentValidationError";
  }
}

function formatZodIssues(label: string, error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const where = issue.path.length > 0 ? issue.path.join(".") : "(root)";
    return `${label} → ${where}: ${issue.message}`;
  });
}

function parseFile<S extends z.ZodType>(
  schema: S,
  data: unknown,
  label: string,
  issues: string[],
): z.output<S> | null {
  const result = schema.safeParse(data);
  if (!result.success) {
    issues.push(...formatZodIssues(label, result.error));
    return null;
  }
  return result.data;
}

function normaliseGroup(
  group: ContentGroup,
  kind: GroupKind,
  hasOwnPage: boolean,
): TrackedGroup {
  let ordinal = 0;

  const items: TrackedItem[] = group.items.map((item) => {
    // Ordinals number the visible list, so removed items do not consume one.
    const isActive = item.status === "active";
    if (isActive) ordinal += 1;

    return {
      id: item.id,
      status: item.status,
      name: item.name,
      requiredFor100: resolveRequiredFor100(
        item.requiredFor100,
        group.requiredFor100,
      ),
      spoiler: item.spoiler,
      region: item.region,
      hint: item.hint,
      // The dataset uses `note` where earlier content used `notes`. They mean
      // the same thing — our own words about the item — so they collapse into
      // one field here rather than two near-identical ones downstream.
      notes: item.notes ?? item.note,
      character: item.character,
      giver: item.giver,
      trophy: item.trophy,
      locations: item.locations,
      prerequisites: item.prerequisites,
      target: item.target,
      missable: item.missable,
      walkthrough: item.walkthrough,
      addedIn: item.addedIn,
      verifiedIn: item.verifiedIn,
      verification: item.verification,
      evidence: item.evidence,
      ordinal: isActive ? ordinal : 0,
    };
  });

  return {
    id: group.id,
    name: group.name,
    kind,
    slug: hasOwnPage ? group.id : null,
    requiredFor100:
      group.requiredFor100 === undefined ? null : group.requiredFor100,
    total: group.total,
    totalConfirmed: group.totalConfirmed,
    blurb: group.blurb,
    evidence: group.evidence,
    trackedVia: group.trackedVia,
    breakdown: group.breakdown,
    guide: group.guide,
    items,
  };
}

/**
 * Validate and normalise every content file. Throws ContentValidationError
 * with every problem at once, so one run surfaces all of them.
 */
export function parseContentBundle(raw: RawContent): ContentBundle {
  const issues: string[] = [];

  const manifest = parseFile(
    manifestSchema,
    raw.manifest,
    "content/manifest.json",
    issues,
  );
  const missionsFile = parseFile(
    missionsFileSchema,
    raw.missions,
    "content/missions.json",
    issues,
  );
  const collectiblesFile = parseFile(
    collectiblesFileSchema,
    raw.collectibles,
    "content/collectibles.json",
    issues,
  );
  const activitiesFile = parseFile(
    activitiesFileSchema,
    raw.activities,
    "content/activities.json",
    issues,
  );
  const catalogueFile = parseFile(
    collectiblesFileSchema,
    raw.catalogue ?? { categories: [] },
    "content/catalogue.json",
    issues,
  );
  const changelogFile = parseFile(
    changelogFileSchema,
    raw.changelog,
    "content/changelog.json",
    issues,
  );
  const sizesFile = parseFile(
    sizesFileSchema,
    raw.sizes,
    "content/sizes.json",
    issues,
  );
  // Absent until compiled data lands; an empty registry is valid.
  const sourcesFile = parseFile(
    sourcesFileSchema,
    raw.sources ?? { sources: [] },
    "content/sources.json",
    issues,
  );
  const requirementsFile = parseFile(
    requirementsFileSchema,
    raw.requirements ?? { groups: [] },
    "content/requirements.json",
    issues,
  );
  const trophiesFile = parseFile(
    trophiesFileSchema,
    raw.trophies ?? { trophies: [] },
    "content/trophies.json",
    issues,
  );
  const regionsFile = parseFile(
    regionsFileSchema,
    raw.regions ?? {
      coordinateSystem: "atlas_map_v1",
      schematic: true,
      regions: [],
    },
    "content/regions.json",
    issues,
  );
  /*
   * Absent means no card pages, not a broken build.
   *
   * The file is generated, so a checkout that has not run `npm run
   * build:cards` yet still parses. `collectContentIssues` then reports the
   * mismatch against the eighteen published set totals, which is where a
   * missing or stale file actually shows up.
   */
  const cardsFile = parseFile(
    cardsFileSchema,
    raw.cards ?? {
      builtAt: "1970-01-01",
      note: "No card data in this build.",
      provenance: "No card data in this build.",
      videoNote: "No card data in this build.",
      defaultAvailability: "Unknown",
      guides: [],
      sets: [],
    },
    "content/cards.json",
    issues,
  );
  /* Absent means no vehicle pages, not a broken build — same as cards. */
  const vehiclesFile = parseFile(
    vehiclesFileSchema,
    raw.vehicles ?? {
      builtAt: "1970-01-01",
      note: "No vehicle data in this build.",
      provenance: "No vehicle data in this build.",
      guides: [],
      classes: [],
      base: [],
      standout: [],
    },
    "content/vehicles.json",
    issues,
  );

  if (
    !manifest ||
    !missionsFile ||
    !collectiblesFile ||
    !activitiesFile ||
    !catalogueFile ||
    !changelogFile ||
    !sizesFile ||
    !sourcesFile ||
    !requirementsFile ||
    !trophiesFile ||
    !regionsFile ||
    !cardsFile ||
    !vehiclesFile
  ) {
    throw new ContentValidationError(issues);
  }

  const missions = missionsFile.chapters.map((chapter) =>
    normaliseGroup(chapter, "chapter", false),
  );
  const collectibles = collectiblesFile.categories.map((category) =>
    normaliseGroup(category, "collectible", true),
  );
  const activities = activitiesFile.categories.map((category) =>
    normaliseGroup(category, "activity", false),
  );
  const catalogue = catalogueFile.categories.map((category) =>
    normaliseGroup(category, "catalogue", true),
  );

  const allGroups = [...missions, ...collectibles, ...activities, ...catalogue];

  /*
   * Resolve each missable deadline to something a reader can read.
   *
   * `lockedAfter` is authored as an id, so the validator can prove the
   * deadline points at something that exists. Most of these deadlines are a
   * specific mission rather than the end of a chapter — Tourist Trap closes
   * Jason's house well before Chapter 1 ends — and naming the chapter would
   * tell a player they have longer than they do.
   *
   * The label is computed once here rather than in each component, because
   * three of them render it and one interpolates it into a sentence.
   */
  const labels = new Map<string, string>();
  /* Ids whose name is hidden until the reader reveals it. */
  const hiddenIds = new Set<string>();
  for (const group of allGroups) {
    labels.set(group.id, group.name);
    for (const item of group.items) {
      labels.set(item.id, missionName(item));
      if (item.spoiler) hiddenIds.add(item.id);
    }
  }
  for (const trophy of trophiesFile.trophies) labels.set(trophy.id, trophy.name);

  /*
   * A deadline that points at a spoiler-hidden mission does not get named.
   *
   * This bit me as soon as the label existed. Deadlines used to be free text,
   * so resolving them to real names was an improvement everywhere except
   * Chapter 5, where every mission name is hidden — and the label is rendered
   * in three places plus an aria-label, so the names leaked onto the missables
   * page and, worse, into the accessible description where a sighted reader
   * was still being shielded.
   *
   * No exemption for naming its own deadline, which is what I tried first. On
   * a mission's own page that would be harmless, but the missables page lists
   * these claims with the entity name itself hidden — so a self-referencing
   * deadline put the name straight back on screen. A hidden name is hidden
   * everywhere or it is not hidden.
   */
  const labelFor = (deadlineId: string) =>
    hiddenIds.has(deadlineId)
      ? "una misión posterior"
      : (labels.get(deadlineId) ?? deadlineId);

  for (const group of allGroups) {
    for (const item of group.items) {
      if (item.missable) {
        item.missable.lockedAfterLabel = labelFor(item.missable.lockedAfter);
      }
    }
  }
  for (const trophy of trophiesFile.trophies) {
    if (trophy.missable) {
      trophy.missable.lockedAfterLabel = labelFor(trophy.missable.lockedAfter);
    }
  }

  return {
    manifest,
    missions,
    collectibles,
    activities,
    catalogue,
    changelog: [...changelogFile.entries].sort(
      (a, b) => b.contentVersion - a.contentVersion,
    ),
    sizes: sizesFile,
    sources: sourcesFile.sources,
    requirementGroups: requirementsFile.groups,
    trophies: trophiesFile.trophies,
    trophyEstimates: trophiesFile.estimates,
    trophyXbox: trophiesFile.xbox,
    regions: regionsFile.regions,
    cards: cardsFile,
    vehicles: vehiclesFile,
    allGroups,
    allItemIds: allGroups.flatMap((group) =>
      group.items.map((item) => item.id),
    ),
    allRequirementIds: [
      ...requirementsFile.groups.flatMap((group) =>
        group.requirements.map((requirement) => requirement.id),
      ),
      ...trophiesFile.trophies.map((trophy) => trophy.id),
    ],
  };
}

/**
 * Rules tying content/cards.json to the rest of the content.
 *
 * The site published "18 sets, 480 cards" from four guides' set tables long
 * before any per-card data existed. The 480 individual cards arrived from a
 * different direction and happened to agree set for set. These checks keep
 * that agreement enforced rather than coincidental: a future CSV revision that
 * disagrees with the published totals fails the build instead of putting two
 * different numbers on two pages, which is a mistake this site has made before
 * and does not intend to repeat.
 *
 * A build with no card data at all is allowed through with a single issue
 * rather than eighteen, since the usual cause is a checkout that has not run
 * `npm run build:cards`.
 */
function collectCardIssues(bundle: ContentBundle): string[] {
  const issues: string[] = [];
  const { cards } = bundle;

  const category = bundle.collectibles.find(
    (group) => group.id === "collectible-card-sets",
  );

  if (!category) {
    if (cards.sets.length > 0) {
      issues.push(
        `content/cards.json has ${cards.sets.length} card sets but there is no ` +
          `"collectible-card-sets" category to check them against`,
      );
    }
    return issues;
  }

  const published = new Map(
    category.breakdown
      .filter((part) => part.total !== null)
      .map((part) => [part.name, part.total as number]),
  );

  if (cards.sets.length === 0) {
    issues.push(
      `content/cards.json has no card sets, so the ${published.size} sets in ` +
        `content/collectibles.json have no cards. Run \`npm run build:cards\`.`,
    );
    return issues;
  }

  const guideIds = new Set(cards.guides.map((guide) => guide.id));
  const seenSetSlugs = new Set<string>();

  for (const set of cards.sets) {
    if (seenSetSlugs.has(set.slug)) {
      issues.push(`duplicate card set slug "${set.slug}"`);
    }
    seenSetSlugs.add(set.slug);

    const expected = published.get(set.name);
    if (expected === undefined) {
      issues.push(
        `card set "${set.name}" is not in the collectible-card-sets breakdown`,
      );
    } else if (expected !== set.cards.length) {
      issues.push(
        `card set "${set.name}": the breakdown says ${expected} cards, ` +
          `content/cards.json has ${set.cards.length}`,
      );
    }

    if (set.total !== set.cards.length) {
      issues.push(
        `card set "${set.name}" states a total of ${set.total} but lists ` +
          `${set.cards.length} cards`,
      );
    }

    const seenCardSlugs = new Set<string>();

    for (const card of set.cards) {
      const where = `card "${set.slug}/${card.slug}"`;

      if (seenCardSlugs.has(card.slug)) {
        issues.push(`duplicate ${where} within its set`);
      }
      seenCardSlugs.add(card.slug);

      for (const id of [...card.guides, ...card.priceGuides]) {
        if (!guideIds.has(id)) {
          issues.push(`${where} credits unknown guide "${id}"`);
        }
      }

      // A disagreement that does not say what the disagreement is tells a
      // reader to distrust the location without telling them what else to try.
      if (card.agreement === "conflict" && card.note === null) {
        issues.push(
          `${where} is marked as a conflict but carries no note saying what ` +
            `the guides disagree about`,
        );
      }

      // A bare number reads as fact. Every price on this site arrives with
      // how well it is attested, because 92 of the 480 have a figure and the
      // ones that do are mostly two guides repeating one source.
      if (card.sellPrice !== null && card.priceNote === null) {
        issues.push(`${where} has a sell price with no note about its source`);
      }

      if (card.priceGuides.length === 0 && card.sellPrice !== null) {
        issues.push(`${where} has a sell price credited to no guide`);
      }
    }
  }

  for (const name of published.keys()) {
    if (!cards.sets.some((set) => set.name === name)) {
      issues.push(`card set "${name}" has no cards in content/cards.json`);
    }
  }

  return issues;
}

/**
 * Rules tying content/vehicles.json to the rest of the content.
 *
 * The catalogue has published "277 base models — Cars 157, Service 47, Bikes
 * 29, Watercraft 28, Aircraft 16" from three checklists. The named vehicles
 * arrived separately and agree on every one of those figures. These checks
 * keep that enforced rather than coincidental, and stop the page from ever
 * listing a number of vehicles that disagrees with the heading above them.
 */
function collectVehicleIssues(bundle: ContentBundle): string[] {
  const issues: string[] = [];
  const { vehicles } = bundle;

  const category = bundle.catalogue.find((group) => group.id === "vehicles");

  if (!category) {
    if (vehicles.base.length > 0) {
      issues.push(
        `content/vehicles.json has ${vehicles.base.length} vehicles but there is no "vehicles" catalogue category to check them against`,
      );
    }
    return issues;
  }

  if (vehicles.base.length === 0) {
    if ((category.total ?? 0) > 0) {
      issues.push(
        `content/vehicles.json has no vehicles, so the catalogue's ${category.total} have no records. Run \`npm run build:vehicles\`.`,
      );
    }
    return issues;
  }

  // The category total is the number of base models, not base + standout.
  if (category.total !== null && category.total !== vehicles.base.length) {
    issues.push(
      `the vehicles category states ${category.total} but content/vehicles.json has ${vehicles.base.length} base models`,
    );
  }

  const published = new Map(
    category.breakdown
      .filter((part) => part.role === "class" && part.total !== null)
      .map((part) => [part.name, part.total as number]),
  );

  for (const vehicleClass of vehicles.classes) {
    const built = vehicles.base.filter(
      (vehicle) => vehicle.tab === vehicleClass.slug,
    ).length;

    if (vehicleClass.total !== built) {
      issues.push(
        `vehicle class "${vehicleClass.slug}" states ${vehicleClass.total} but ${built} vehicles carry that tab`,
      );
    }

    const expected = published.get(vehicleClass.name);
    if (expected === undefined) {
      issues.push(
        `vehicle class "${vehicleClass.name}" has no matching class row in the catalogue breakdown`,
      );
    } else if (expected !== built) {
      issues.push(
        `vehicle class "${vehicleClass.name}": the catalogue breakdown says ${expected}, content/vehicles.json has ${built}`,
      );
    }
  }

  const guideIds = new Set(vehicles.guides.map((guide) => guide.id));
  const baseSlugs = new Set(vehicles.base.map((vehicle) => vehicle.slug));
  const seen = new Set<string>();

  for (const vehicle of vehicles.base) {
    if (seen.has(vehicle.slug)) {
      issues.push(`duplicate vehicle slug "${vehicle.slug}"`);
    }
    seen.add(vehicle.slug);

    for (const id of [...vehicle.nameGuides, ...vehicle.whereGuides]) {
      if (!guideIds.has(id)) {
        issues.push(`vehicle "${vehicle.slug}" credits unknown guide "${id}"`);
      }
    }

    // A location nobody is named for is a claim with no author.
    if (vehicle.whereFound !== null && vehicle.whereGuides.length === 0) {
      issues.push(
        `vehicle "${vehicle.slug}" reports a location with no guide behind it`,
      );
    }

    // And a location with no agreement level cannot be labelled on the page.
    if (vehicle.whereFound !== null && vehicle.whereAgreement === null) {
      issues.push(
        `vehicle "${vehicle.slug}" reports a location with no agreement level`,
      );
    }
  }

  const standoutSlugs = new Set<string>();

  for (const standout of vehicles.standout) {
    if (standoutSlugs.has(standout.slug)) {
      issues.push(`duplicate standout slug "${standout.slug}"`);
    }
    standoutSlugs.add(standout.slug);

    // A standout pointing at a base model that does not exist would render a
    // dead link on the page it matters most.
    if (standout.baseSlug !== null && !baseSlugs.has(standout.baseSlug)) {
      issues.push(
        `standout "${standout.slug}" points at unknown base model "${standout.baseSlug}"`,
      );
    }

    for (const id of [...standout.guides, ...standout.locationGuides]) {
      if (!guideIds.has(id)) {
        issues.push(`standout "${standout.slug}" credits unknown guide "${id}"`);
      }
    }

    if (standout.location !== null && standout.locationAgreement === null) {
      issues.push(
        `standout "${standout.slug}" reports a location with no agreement level`,
      );
    }
  }

  return issues;
}

/** Does the raw content contain any dev fixture item? */
export function findFixtureItemIds(raw: RawContent): string[] {
  const found: string[] = [];

  const walk = (value: unknown): void => {
    if (Array.isArray(value)) {
      value.forEach(walk);
      return;
    }
    if (typeof value !== "object" || value === null) return;

    const record = value as Record<string, unknown>;
    if (record.fixture === true) {
      found.push(typeof record.id === "string" ? record.id : "(unnamed item)");
    }
    Object.values(record).forEach(walk);
  };

  // Every file that can carry items, or the gate stops covering new domains.
  walk([raw.missions, raw.collectibles, raw.activities, raw.catalogue]);
  return found;
}

/**
 * Cross-file checks that a per-file schema cannot express: duplicate ids,
 * totals that contradict the item count, version bounds, dangling references.
 */
export function collectContentIssues(bundle: ContentBundle): string[] {
  const issues: string[] = [];
  const { contentVersion } = bundle.manifest;

  const groupIds = new Set<string>();
  for (const group of bundle.allGroups) {
    if (groupIds.has(group.id)) {
      issues.push(`duplicate group id "${group.id}"`);
    }
    groupIds.add(group.id);
  }

  /*
   * What a missable deadline may point at: a group, or an active item.
   *
   * Groups alone were too coarse. Most deadlines are a specific mission, and
   * naming the chapter instead would tell a player the window closes at the
   * end of it when in fact it shuts partway through. The rule this check
   * exists to enforce — a deadline must be something the reader can find —
   * holds either way.
   */
  const deadlineIds = new Set<string>(groupIds);
  for (const group of bundle.allGroups) {
    for (const item of group.items) {
      if (item.status === "active") deadlineIds.add(item.id);
    }
  }

  const knownSources = new Set(bundle.sources.map((source) => source.id));

  const sourceIds = new Set<string>();
  for (const source of bundle.sources) {
    if (sourceIds.has(source.id)) {
      issues.push(`duplicate source id "${source.id}"`);
    }
    sourceIds.add(source.id);
  }

  // Requirements share the id space with items: both are tracked, and both
  // occupy a position in the share-link registry.
  const seenItemIds = new Set<string>();
  for (const id of [...bundle.allItemIds, ...bundle.allRequirementIds]) {
    if (seenItemIds.has(id)) {
      issues.push(
        `duplicate id "${id}" — item and requirement ids must be unique across every content file`,
      );
    }
    seenItemIds.add(id);
  }

  issues.push(...collectCardIssues(bundle));
  issues.push(...collectVehicleIssues(bundle));

  /*
   * A breakdown that names its classes must have them add up.
   *
   * The vehicles breakdown holds five classes, a restatement of the total and
   * a separate excluded set, and before the rows carried a role they rendered
   * as seven comparable figures that sum to 834 against a stated total of
   * 277. Now that the roles exist, the arithmetic they imply is checked: if a
   * class count changes and the total does not, the build stops instead of
   * publishing a breakdown that contradicts its own heading.
   */
  for (const group of bundle.allGroups) {
    const classes = group.breakdown.filter(
      (part) => part.role === "class" && part.total !== null,
    );
    if (classes.length === 0) continue;

    const missing = group.breakdown.filter(
      (part) => part.role === "class" && part.total === null,
    );
    if (missing.length > 0) {
      issues.push(
        `group "${group.id}" has ${missing.length} class row(s) with no total, so the classes cannot be checked against the category total`,
      );
      continue;
    }

    const sum = classes.reduce((acc, part) => acc + (part.total ?? 0), 0);

    if (group.total === null) {
      issues.push(
        `group "${group.id}" breaks its total into classes but states no total of its own`,
      );
    } else if (sum !== group.total) {
      issues.push(
        `group "${group.id}": the ${classes.length} class rows add up to ${sum}, but the category total is ${group.total}`,
      );
    }

    // A restated total that disagrees with the real one is the same defect
    // wearing a different hat.
    for (const part of group.breakdown) {
      if (part.role !== "total") continue;
      if (part.total !== null && part.total !== group.total) {
        issues.push(
          `group "${group.id}": breakdown row "${part.name}" restates the total as ${part.total}, but the category total is ${group.total}`,
        );
      }
    }
  }

  // A category that says it is counted through a requirement must point at one
  // that exists, or the link silently goes nowhere.
  const requirementIds = new Set(
    bundle.requirementGroups.flatMap((group) =>
      group.requirements.map((requirement) => requirement.id),
    ),
  );
  for (const group of bundle.allGroups) {
    if (group.trackedVia && !requirementIds.has(group.trackedVia)) {
      issues.push(
        `group "${group.id}" is tracked via unknown requirement "${group.trackedVia}"`,
      );
    }
  }

  for (const group of bundle.allGroups) {
    const active = group.items.filter((item) => item.status === "active");

    if (
      group.totalConfirmed &&
      group.total !== null &&
      active.length > group.total
    ) {
      issues.push(
        `group "${group.id}" states a confirmed total of ${group.total} but has ${active.length} active items`,
      );
    }

    if (group.totalConfirmed && group.total === null) {
      issues.push(
        `group "${group.id}" sets totalConfirmed: true without a total`,
      );
    }

    for (const item of group.items) {
      if (item.addedIn > contentVersion) {
        issues.push(
          `item "${item.id}" has addedIn ${item.addedIn}, ahead of contentVersion ${contentVersion}`,
        );
      }

      if (item.verifiedIn !== null) {
        if (item.verifiedIn > contentVersion) {
          issues.push(
            `item "${item.id}" has verifiedIn ${item.verifiedIn}, ahead of contentVersion ${contentVersion}`,
          );
        }
        if (!isConfirmed(item.verification.status)) {
          issues.push(
            `item "${item.id}" sets verifiedIn but its verification.status is "${item.verification.status}"`,
          );
        }
      }

      if (isConfirmed(item.verification.status) && !item.verification.verifiedAt) {
        issues.push(
          `item "${item.id}" is marked "${item.verification.status}" but has no verifiedAt date`,
        );
      }

      // The load-bearing rule for the evidence hunter: you cannot claim
      // footage shows something without linking the footage. Without this,
      // "gameplay-verified" would be an unfalsifiable assertion, which is
      // exactly the kind of claim this project exists not to make.
      if (item.verification.status === "gameplay-verified") {
        const backing = (item.evidence?.claims ?? []).filter(
          (claim) => !claim.contradicts,
        );
        if (backing.length === 0) {
          issues.push(
            `item "${item.id}" is marked gameplay-verified but carries no supporting evidence claim`,
          );
        }
      }

      // A dispute has to point at what contradicts us, or it is just a shrug.
      if (item.verification.status === "disputed") {
        const contradicting = (item.evidence?.claims ?? []).filter(
          (claim) => claim.contradicts,
        );
        if (contradicting.length === 0 && (item.evidence?.conflicts.length ?? 0) === 0) {
          issues.push(
            `item "${item.id}" is marked disputed but records neither a contradicting claim nor a conflict`,
          );
        }
      }

      for (const prerequisite of item.prerequisites) {
        if (!seenItemIds.has(prerequisite)) {
          issues.push(
            `item "${item.id}" lists unknown prerequisite "${prerequisite}"`,
          );
        }
      }

      if (item.evidence) {
        for (const sourceId of item.evidence.sources) {
          if (!knownSources.has(sourceId)) {
            issues.push(
              `item "${item.id}" cites unknown source "${sourceId}" — add it to content/sources.json`,
            );
          }
        }
        // Independent agreement can never exceed the sources actually cited.
        if (item.evidence.agreement > item.evidence.sources.length) {
          issues.push(
            `item "${item.id}" claims agreement ${item.evidence.agreement} but cites only ${item.evidence.sources.length} source(s)`,
          );
        }
        if (isConfirmed(item.verification.status) && item.evidence.agreement === 0) {
          issues.push(
            `item "${item.id}" is marked confirmed but its evidence shows no agreement`,
          );
        }
      }

      if (item.missable && !deadlineIds.has(item.missable.lockedAfter)) {
        issues.push(
          `item "${item.id}" is missable after unknown group or item "${item.missable.lockedAfter}"`,
        );
      }
    }
  }

  // Trophy missability gets the same checks as an item's. A warning that
  // points at a chapter which does not exist tells a player to act before a
  // deadline they cannot find.
  for (const trophy of bundle.trophies) {
    if (trophy.status !== "active" || !trophy.missable) continue;

    if (!deadlineIds.has(trophy.missable.lockedAfter)) {
      issues.push(
        `trophy "${trophy.id}" is missable after unknown group or item "${trophy.missable.lockedAfter}"`,
      );
    }

    // Spec 10.2: never assert permanent loss without support. A claim with
    // no evidence of its own and nothing in dispute is an unsourced warning.
    if (
      trophy.missable.permanent === true &&
      trophy.missable.evidence === null
    ) {
      issues.push(
        `trophy "${trophy.id}" claims permanent missability with no evidence of its own`,
      );
    }

    for (const sourceId of trophy.missable.evidence?.sources ?? []) {
      if (!knownSources.has(sourceId)) {
        issues.push(
          `trophy "${trophy.id}" missable claim cites unknown source "${sourceId}"`,
        );
      }
    }
  }

  /*
   * Every borrowed estimate has to name a source we actually hold.
   *
   * These are the only figures on the trophy page we did not derive, so they
   * are the ones most in need of a name attached. An estimate citing a source
   * that is not in sources.json would render as an unattributed number, which
   * is indistinguishable from us having made it up.
   */
  for (const estimate of bundle.trophyEstimates) {
    if (!knownSources.has(estimate.sourceId)) {
      issues.push(
        `trophy estimate "${estimate.label}" cites unknown source "${estimate.sourceId}" — add it to content/sources.json`,
      );
    }
  }

  for (const sourceId of bundle.trophyXbox?.sources ?? []) {
    if (!knownSources.has(sourceId)) {
      issues.push(
        `trophy Xbox totals cite unknown source "${sourceId}" — add it to content/sources.json`,
      );
    }
  }

  /*
   * A trophy's counter link has to point at a counter that exists.
   *
   * The whole value of the platinum roadmap is that it reads live numbers out
   * of somebody's tracker, so a link to a requirement id that was renamed does
   * not produce a visible error — it produces a trophy that silently never
   * progresses, which is worse. These checks make that a build failure.
   */
  const requirementById = new Map(
    bundle.requirementGroups.flatMap((group) =>
      group.requirements.map((requirement) => [requirement.id, requirement]),
    ),
  );
  const groupById = new Map(bundle.allGroups.map((group) => [group.id, group]));

  for (const trophy of bundle.trophies) {
    const tracks = trophy.tracks;
    if (trophy.status !== "active" || !tracks) continue;

    const named = [tracks.requirementId, tracks.groupId].filter(
      (value) => value !== null,
    );
    if (named.length !== 1) {
      issues.push(
        `trophy "${trophy.id}" tracks ${named.length === 0 ? "neither a requirement nor a group" : "both a requirement and a group"} — it must name exactly one`,
      );
      continue;
    }

    // A trophy that reads a counter has to say what it reads it for. Without
    // the wording on screen beside the counter the reader cannot check our
    // reading, which is the only thing making an authored link acceptable.
    if (trophy.requirement === null) {
      issues.push(
        `trophy "${trophy.id}" tracks a counter but states no requirement, so there is nothing for a reader to check the link against`,
      );
    }

    const total = tracks.requirementId
      ? requirementById.get(tracks.requirementId)?.totalAvailable ?? null
      : groupById.get(tracks.groupId ?? "")?.total ?? null;

    if (tracks.requirementId && !requirementById.has(tracks.requirementId)) {
      issues.push(
        `trophy "${trophy.id}" tracks unknown requirement "${tracks.requirementId}"`,
      );
    }
    if (tracks.groupId && !groupById.has(tracks.groupId)) {
      issues.push(
        `trophy "${trophy.id}" tracks unknown group "${tracks.groupId}"`,
      );
    }

    // Asking for more than exists is either a typo or a misread requirement.
    if (tracks.need !== null && total !== null && tracks.need > total) {
      issues.push(
        `trophy "${trophy.id}" needs ${tracks.need} but only ${total} exist`,
      );
    }

    // `need: null` means "every one of them", so a group with no agreed total
    // leaves the trophy unmeasurable while looking measurable.
    if (tracks.need === null && total === null) {
      issues.push(
        `trophy "${trophy.id}" needs all of them, but no total is published for what it tracks`,
      );
    }
  }

  for (const entry of bundle.changelog) {
    if (entry.contentVersion > contentVersion) {
      issues.push(
        `changelog entry ${entry.contentVersion} is ahead of contentVersion ${contentVersion}`,
      );
    }
  }

  return issues;
}

/**
 * Minimal projection for the client: enough for the site-wide percentage,
 * without shipping every hint and note to pages that do not display them.
 */
export function toSlimGroups(
  groups: readonly TrackedGroup[],
): CompletionGroupInput[] {
  return groups.map((group) => ({
    id: group.id,
    // Shown on the home page's resume card; generic category names are
    // English in the data (validators match them), so translate them here.
    name: displayName(group.name),
    kind: group.kind,
    slug: group.slug,
    requiredFor100: group.requiredFor100,
    total: group.total,
    totalConfirmed: group.totalConfirmed,
    items: group.items.map((item) => ({
      id: item.id,
      status: item.status,
      requiredFor100: item.requiredFor100,
    })),
  }));
}

/* -------------------------------------------------------------------------- */
/* "What's new since your last visit"                                         */
/* -------------------------------------------------------------------------- */

/** Just enough of an item to list it, with its spoiler-safe name alongside. */
export type ItemBrief = {
  id: string;
  name: string;
  placeholder: string;
  spoiler: boolean;
  groupName: string;
  href: string;
};

export type VersionChanges = {
  contentVersion: number;
  added: ItemBrief[];
  verified: ItemBrief[];
};

/** Items beyond this per version collapse into an "and N more" line. */
export const MAX_CHANGES_PER_VERSION = 25;

/**
 * Changes grouped by the content version that introduced them, newest first.
 *
 * Bounded to the most recent `maxVersions` so the payload cannot grow without
 * limit; the client then keeps only the versions after the one it last saw.
 */
export function collectRecentChanges(
  bundle: ContentBundle,
  maxVersions = 10,
): VersionChanges[] {
  const floor = bundle.manifest.contentVersion - maxVersions + 1;
  const byVersion = new Map<number, VersionChanges>();

  const entry = (version: number): VersionChanges => {
    const existing = byVersion.get(version);
    if (existing) return existing;
    const created: VersionChanges = {
      contentVersion: version,
      added: [],
      verified: [],
    };
    byVersion.set(version, created);
    return created;
  };

  for (const group of bundle.allGroups) {
    for (const item of group.items) {
      if (item.status !== "active") continue;

      const brief: ItemBrief = {
        id: item.id,
        name: item.name,
        placeholder: spoilerPlaceholder(group.name, group.kind, item.ordinal),
        spoiler: item.spoiler,
        groupName: group.name,
        href: groupHref(group.kind, group.slug),
      };

      if (item.addedIn >= floor) entry(item.addedIn).added.push(brief);

      // Only count verification as news if it happened after the item landed.
      if (
        item.verifiedIn !== null &&
        item.verifiedIn >= floor &&
        item.verifiedIn > item.addedIn
      ) {
        entry(item.verifiedIn).verified.push(brief);
      }
    }
  }

  return [...byVersion.values()]
    .sort((a, b) => b.contentVersion - a.contentVersion)
    .map((change) => ({
      ...change,
      added: change.added.slice(0, MAX_CHANGES_PER_VERSION),
      verified: change.verified.slice(0, MAX_CHANGES_PER_VERSION),
    }));
}

/**
 * Ids of every mission that must be checked for the derived Story Completion
 * requirement to be satisfied.
 */
export function requiredMissionIds(bundle: ContentBundle): string[] {
  return bundle.missions.flatMap((chapter) =>
    chapter.items
      .filter(
        (item) => item.status === "active" && item.requiredFor100 === true,
      )
      .map((item) => item.id),
  );
}

/**
 * Every marker the public may see, built from item locations.
 *
 * The visibility rule is applied HERE, on the server, so a marker that must
 * not be shown never reaches the client at all — not hidden by CSS, not
 * filtered in a component, simply absent.
 */
/**
 * A group with everything the public must not see removed.
 *
 * Right now that is locations whose accuracy is `unknown` or `disputed`. The
 * bundle keeps them so the editorial tooling can see the truth, but they must
 * not cross into a page's HTML payload or an API response — a group handed to
 * a client component is serialised into the page, so "the UI does not render
 * it" is not the same as "the browser never receives it".
 *
 * Apply this at every server-to-client boundary. `publicMapMarkers` keeps its
 * own filter as well, deliberately: two independent guards on the one rule
 * that cannot be allowed to fail.
 */
export function toPublicGroups(
  groups: readonly TrackedGroup[],
): TrackedGroup[] {
  return groups.map((group) => ({
    ...group,
    items: group.items.map((item) =>
      item.locations.length === 0
        ? item
        : {
            ...item,
            locations: item.locations.filter((location) =>
              isPubliclyVisible(location.accuracy),
            ),
          },
    ),
  }));
}

export function publicMapMarkers(bundle: ContentBundle): MapMarker[] {
  const markers: MapMarker[] = [];

  for (const group of bundle.allGroups) {
    for (const item of group.items) {
      if (item.status !== "active") continue;

      for (const location of item.locations) {
        if (!isPubliclyVisible(location.accuracy)) continue;

        markers.push({
          entityId: item.id,
          name: item.name,
          categoryId: group.id,
          point: { x: location.x, y: location.y },
          accuracy: location.accuracy,
          radius: location.radius ?? undefined,
          sourceId: location.sourceId,
          spoiler: item.spoiler,
          evidence: item.evidence,
        });
      }
    }
  }

  return markers;
}

/** Re-exported so callers do not need to reach into lib/schema.ts or types.ts. */
export { contentGroupSchema, itemNoun };
