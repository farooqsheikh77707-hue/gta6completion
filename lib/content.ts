import "server-only";

import fs from "node:fs";
import path from "node:path";

import {
  collectRecentChanges,
  ContentValidationError,
  findFixtureItemIds,
  parseContentBundle,
  publicMapMarkers,
  requiredMissionIds,
  toPublicGroups,
  toSlimGroups,
} from "./content-core";
import type { ContentBundle, RawContent } from "./content-core";
import { collectMissables } from "./missables";
import { composeRegistry, ITEM_REGISTRY } from "./item-registry";
import { localiseMissionsFile } from "./mission-copy";
import { localiseProseFile } from "./prose-copy";
import type { TrackedGroup } from "./types";

import activitiesJson from "../content/activities.json";
import cardsJson from "../content/cards.json";
import catalogueJson from "../content/catalogue.json";
import changelogJson from "../content/changelog.json";
import collectiblesJson from "../content/collectibles.json";
import manifestJson from "../content/manifest.json";
import regionsJson from "../content/regions.json";
import missionsJson from "../content/missions.json";
import requirementsJson from "../content/requirements.json";
import sizesJson from "../content/sizes.json";
import sourcesJson from "../content/sources.json";
import trophiesJson from "../content/trophies.json";
import vehiclesJson from "../content/vehicles.json";

/**
 * Server-side content access. Pages import from here; nothing else does.
 *
 * Production content is statically imported, so it is bundled and traced.
 * Dev fixtures are read from disk only, which keeps them out of the production
 * bundle entirely rather than relying on dead-code elimination.
 */

const FIXTURES_ENABLED =
  process.env.NODE_ENV !== "production" && process.env.USE_FIXTURES === "1";

function readFixtureFile(name: string): unknown {
  const file = path.join(process.cwd(), "fixtures", name);
  // Strip a UTF-8 BOM, which some Windows editors add on save.
  return JSON.parse(
    fs.readFileSync(file, "utf8").replace(/^﻿/, ""),
  ) as unknown;
}

function readRawContent(): RawContent {
  const production: RawContent = {
    manifest: manifestJson,
    // The English file holds the facts; the site shows our Spanish wording.
    missions: localiseMissionsFile(missionsJson),
    collectibles: localiseProseFile(collectiblesJson),
    activities: localiseProseFile(activitiesJson),
    changelog: localiseProseFile(changelogJson),
    sizes: sizesJson,
    sources: sourcesJson,
    requirements: localiseProseFile(requirementsJson),
    trophies: localiseProseFile(trophiesJson),
    regions: localiseProseFile(regionsJson),
    catalogue: localiseProseFile(catalogueJson),
    cards: cardsJson,
    vehicles: vehiclesJson,
  };

  if (!FIXTURES_ENABLED) return production;

  return {
    ...production,
    missions: readFixtureFile("missions.json"),
    collectibles: readFixtureFile("collectibles.json"),
    activities: readFixtureFile("activities.json"),
    catalogue: readFixtureFile("catalogue.json"),
    trophies: readFixtureFile("trophies.json"),
    sources: readFixtureFile("sources.json"),
    requirements: readFixtureFile("requirements.json"),
  };
}

let cached: ContentBundle | null = null;

export function getContent(): ContentBundle {
  // In fixture mode the files are read from disk, so skip the cache and let
  // edits show up on reload instead of needing a dev-server restart.
  if (cached && !FIXTURES_ENABLED) return cached;

  const raw = readRawContent();

  // Belt and braces: the prebuild validator already fails on this, but a
  // fixture item must never be able to reach a production render.
  if (!FIXTURES_ENABLED) {
    const fixtures = findFixtureItemIds(raw);
    if (fixtures.length > 0) {
      throw new ContentValidationError([
        `fixture items found in content/: ${fixtures.join(", ")}. ` +
          `Placeholder data belongs in /fixtures, never in /content.`,
      ]);
    }
  }

  cached = parseContentBundle(raw);
  return cached;
}

export function usingFixtures(): boolean {
  return FIXTURES_ENABLED;
}

export function getManifest() {
  return getContent().manifest;
}

/**
 * The group accessors below all return public-safe groups: locations the map
 * would never show are stripped here rather than at each call site, because a
 * group handed to a client component is serialised into the page's HTML. The
 * unfiltered bundle stays available through `getContent()` for tooling.
 */

export function getMissionGroups(): TrackedGroup[] {
  return toPublicGroups(getContent().missions);
}

export function getCollectibleGroups(): TrackedGroup[] {
  return toPublicGroups(getContent().collectibles);
}

export function getActivityGroups(): TrackedGroup[] {
  return toPublicGroups(getContent().activities);
}

export function getAllGroups(): TrackedGroup[] {
  return toPublicGroups(getContent().allGroups);
}

export function getChangelog() {
  return getContent().changelog;
}

export function getSizes() {
  return getContent().sizes;
}

export function getSources() {
  return getContent().sources;
}

export function getRequirementGroups() {
  return getContent().requirementGroups;
}

export function getTrophies() {
  return getContent().trophies;
}

/**
 * Difficulty and time figures other guides publish.
 *
 * Kept apart from the trophies themselves because they are not our claims and
 * never become them: each one carries whose it is and why to doubt it.
 */
export function getTrophyEstimates() {
  return getContent().trophyEstimates;
}

export function getTrophyXbox() {
  return getContent().trophyXbox;
}

export function getRegions() {
  return getContent().regions;
}

export function getCatalogueGroups(): TrackedGroup[] {
  return toPublicGroups(getContent().catalogue);
}

export function getCatalogueGroup(slug: string): TrackedGroup | undefined {
  return getCatalogueGroups().find((group) => group.slug === slug);
}

/**
 * Every published missable claim, across items and trophies.
 *
 * Built from the bundle rather than stored, so a claim cannot exist on this
 * page without existing on the entity it belongs to.
 */
export function getMissables() {
  return collectMissables(getContent());
}

/** Markers the public may see; the visibility rule is applied server-side. */
export function getPublicMarkers() {
  return publicMapMarkers(getContent());
}

/** Mission ids that the derived Story Completion requirement depends on. */
export function getRequiredMissionIds(): string[] {
  return requiredMissionIds(getContent());
}

export function getCollectibleGroup(slug: string): TrackedGroup | undefined {
  return getCollectibleGroups().find((group) => group.slug === slug);
}

/**
 * The 480 individual cards, by set.
 *
 * Not filtered through `toPublicGroups`: cards are not tracked items and carry
 * no map coordinates, so there is nothing in them the visibility rule applies
 * to. The one thing that does need hiding — a location naming a spoiler-flagged
 * mission — travels with the card as `safeLocation` and is chosen in the
 * component, because whether to hide it is the reader's setting and not ours.
 */
export function getCards() {
  return getContent().cards;
}

export function getCardSets() {
  return getCards().sets;
}

export function getCardSet(slug: string) {
  return getCardSets().find((set) => set.slug === slug);
}

/**
 * The 277 base models and the 281 standout one-offs.
 *
 * Like the cards, these are records rather than tracked items: they carry no
 * ids in the share-link registry and no coordinates, so there is nothing for
 * the public-visibility filter to strip.
 */
export function getVehicles() {
  return getContent().vehicles;
}

export function getVehicleClass(slug: string) {
  return getVehicles().classes.find((entry) => entry.slug === slug);
}

/**
 * The registry used for share-link positions. In fixture mode the fixture ids
 * are appended after the real ones, so local share links work without ever
 * writing fixture ids into the append-only list.
 */
export function getRegistry(): readonly string[] {
  if (!FIXTURES_ENABLED) return ITEM_REGISTRY;
  return composeRegistry(ITEM_REGISTRY, getContent().allItemIds);
}

export { toSlimGroups };

/** Bounded change log for the "what's new since your last visit" panel. */
export function getRecentChanges() {
  return collectRecentChanges(getContent());
}
