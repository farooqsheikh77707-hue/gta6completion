import type { ContentBundle } from "./content-core";
import { spoilerPlaceholder } from "./item-label";
import { isPubliclyVisible } from "./map";
import { groupHref } from "./routes";
import type { SearchDocument, SearchKind } from "./search-core";
import type { TrackedGroup, TrackedItem, VerificationStatus } from "./types";
import { missionAltNames, missionName } from "./mission-names";

/**
 * Builds the search index from published content.
 *
 * Everything searchable on the site goes in: items, the categories that hold
 * them, the 35 official requirements and the 55 trophies. The index is built
 * on the server and shipped as one static JSON file, so searching costs no
 * requests and no database.
 *
 * Two things are filtered out here rather than in the browser, because the
 * browser is the wrong place to be trusted with them:
 *   - locations whose accuracy is unknown or disputed never enter the index
 *   - removed entities never enter the index
 *
 * Spoilers are not filtered out: a spoiler-hidden entity carries its
 * placeholder and is matched on that alone (see lib/search-core.ts), which is
 * the same rule the checklist already follows.
 */

/** Longest prose carried per entity. Enough to match on, small enough to ship. */
const MAX_TEXT = 240;

function clip(value: string): string {
  const trimmed = value.trim().replace(/\s+/g, " ");
  return trimmed.length <= MAX_TEXT
    ? trimmed
    : `${trimmed.slice(0, MAX_TEXT - 1).trimEnd()}…`;
}

function proseFor(parts: (string | null | undefined)[]): string | null {
  const text = parts
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part))
    .join(" · ");

  return text === "" ? null : clip(text);
}

function kindForGroup(group: TrackedGroup): SearchKind {
  switch (group.kind) {
    case "chapter":
      return "mission";
    case "activity":
      return "activity";
    case "catalogue":
      return "catalogue";
    default:
      return "collectible";
  }
}

function regionNameFor(
  item: TrackedItem,
  regionNames: Map<string, string>,
): string | null {
  if (!item.region) return null;
  // An unknown region id is shown as itself rather than dropped, so a typo in
  // content is visible instead of silently unfilterable.
  return regionNames.get(item.region) ?? item.region;
}

/** The first publicly visible position, or none. */
function publicLocation(item: TrackedItem) {
  const visible = item.locations.find((location) =>
    isPubliclyVisible(location.accuracy),
  );

  return visible
    ? { x: visible.x, y: visible.y, accuracy: visible.accuracy }
    : null;
}

function itemDocument(
  item: TrackedItem,
  group: TrackedGroup,
  regionNames: Map<string, string>,
): SearchDocument {
  const kind = kindForGroup(group);

  return {
    id: item.id,
    name: missionName(item),
    altNames: missionAltNames(item),
    placeholder: item.spoiler
      ? spoilerPlaceholder(group.name, group.kind, item.ordinal)
      : null,
    spoiler: item.spoiler,
    text: proseFor([item.hint, item.notes, item.character, item.giver]),
    href: groupHref(group.kind, group.slug),
    anchor: group.id,
    facets: {
      kind,
      category: group.name,
      categorySlug: group.slug,
      region: regionNameFor(item, regionNames),
      chapter: group.kind === "chapter" ? group.name : null,
      // Only where the record states one. An untagged mission is not
      // evidence that it belongs to the other protagonist.
      character: item.character,
      className: null,
      group: null,
      verification: item.verification.status,
    },
    location: publicLocation(item),
    trackedVia: group.trackedVia,
    trackable: true,
  };
}

function groupDocument(group: TrackedGroup): SearchDocument {
  return {
    id: group.id,
    name: group.name,
    altNames: [],
    placeholder: null,
    spoiler: false,
    text: proseFor([
      group.blurb,
      // Breakdown part names are real alternative wording for what is inside a
      // category, so "watercraft" finds Vehicles.
      group.breakdown.map((part) => part.name).join(" "),
    ]),
    href: groupHref(group.kind, group.slug),
    anchor: group.slug ? null : group.id,
    facets: {
      kind: kindForGroup(group),
      category: group.name,
      categorySlug: group.slug,
      region: null,
      chapter: group.kind === "chapter" ? group.name : null,
      // A category is not one protagonist's.
      character: null,
      className: null,
      group: null,
      verification: null,
    },
    location: null,
    trackedVia: group.trackedVia,
    // A category is a page, not a tick box.
    trackable: false,
  };
}

export function buildSearchIndex(bundle: ContentBundle): SearchDocument[] {
  const regionNames = new Map(
    bundle.regions.map((region) => [region.id, region.name]),
  );

  const docs: SearchDocument[] = [];

  for (const group of bundle.allGroups) {
    docs.push(groupDocument(group));

    for (const item of group.items) {
      if (item.status !== "active") continue;
      docs.push(itemDocument(item, group, regionNames));
    }
  }

  for (const group of bundle.requirementGroups) {
    for (const requirement of group.requirements) {
      if (requirement.status !== "active") continue;

      docs.push({
        id: requirement.id,
        name: requirement.name,
        altNames: [],
        placeholder: null,
        spoiler: false,
        text: proseFor([requirement.unlockNote, requirement.notes]),
        href: "/gta-6-100-por-ciento",
        anchor: requirement.id,
        facets: {
          kind: "requirement",
          category: group.name,
          categorySlug: null,
          region: null,
          chapter: null,
          character: null,
          className: null,
          group: null,
          verification: requirement.verification.status as VerificationStatus,
        },
        location: null,
        trackedVia: null,
        trackable: true,
      });
    }
  }

  for (const trophy of bundle.trophies) {
    if (trophy.status !== "active") continue;

    docs.push({
      id: trophy.id,
      name: trophy.name,
      altNames: [],
      // Hidden trophies are almost all story beats, so they are treated the
      // same way the trophies page treats them.
      placeholder: trophy.hidden ? "Hidden trophy" : null,
      spoiler: trophy.hidden,
      text: proseFor([trophy.requirement]),
      href: "/trofeos",
      anchor: trophy.id,
      facets: {
        kind: "trophy",
        category: "Trophies",
        categorySlug: null,
        region: null,
        chapter: null,
        character: null,
        className: null,
        group: null,
        verification: trophy.verification.status as VerificationStatus,
      },
      location: null,
      trackedVia: null,
      trackable: true,
    });
  }

  return docs;
}

export type SearchIndexFile = {
  contentVersion: number;
  updatedAt: string;
  documents: SearchDocument[];
};

export function buildSearchIndexFile(bundle: ContentBundle): SearchIndexFile {
  return {
    contentVersion: bundle.manifest.contentVersion,
    updatedAt: bundle.manifest.updatedAt,
    documents: buildSearchIndex(bundle),
  };
}
