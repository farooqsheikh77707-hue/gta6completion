import {
  getActivityGroups,
  getCardSets,
  getCatalogueGroups,
  getCollectibleGroups,
  getVehicles,
  getMissables,
  getMissionGroups,
  getRequirementGroups,
  getTrophies,
} from "@/lib/content";
import { LEGAL_PAGES } from "@/lib/legal";
import {
  aggregateIsIndexable,
  catalogueGroupIsIndexable,
  groupIsIndexable,
  hubIsIndexable,
  missionsPageIsIndexable,
  requirementPageIsIndexable,
  requirementsPageIsIndexable,
  trophiesPageIsIndexable,
} from "@/lib/indexable";
import { missablesPageIsIndexable } from "@/lib/missables";
import {
  missionPageIsIndexable,
  missionSlug,
  missionsWithPages,
} from "@/lib/missions";
import { awaitingTranslation, cataloguePath, collectiblePath, missionPath, PATHS } from "@/lib/paths";
import { getPosts, POST_BASE } from "@/lib/posts";
import { allRegions, regionIsIndexable } from "@/lib/regions-content";
import { requirementSlug } from "@/lib/requirements";
import {
  standoutHref,
  standoutIsIndexable,
  vehicleHref,
  vehicleIsIndexable,
} from "@/lib/vehicles";

/**
 * Every URL this site would like indexed, grouped by entity type.
 *
 * One source of truth for /sitemap.xml and for the per-type sitemaps. A page
 * appears only once it passes its own indexing threshold; pages that have not
 * earned indexing carry a `noindex` tag instead and are never crawl-blocked.
 */

export type SitemapEntry = {
  path: string;
  indexable: boolean;
  priority: number;
  /**
   * ISO date-time of the page's own last change, where the page has one.
   * Only posts do: every other page changes with the content bundle and takes
   * its date from the manifest. A dated post that reported the bundle's date
   * instead would tell a crawler that a week-old guide changed this morning.
   */
  lastModified?: string;
};

export type SitemapSection = {
  /** Also the filename: /sitemaps/<id>.xml */
  id: string;
  /** Human label, used in tests and server logs, never shown to readers. */
  label: string;
  entries: () => SitemapEntry[];
};

export const SITEMAP_SECTIONS: readonly SitemapSection[] = [
  {
    id: "core",
    label: "Core pages",
    entries: () => [
      { path: "/", indexable: true, priority: 1 },
      /*
       * The map, which was missing from every sitemap until an audit of the
       * built output caught it.
       *
       * Not a judgement that went the other way — the page sets
       * `indexable: true` and ships `<meta name="robots" content="index,
       * follow">`, so it was already asking to be indexed and was simply
       * never listed. It still had its English slug and was not indexable
       * when these entries were written, and the rename plus the decision to
       * index it happened in two separate pieces of work, neither of which
       * came back here.
       *
       * It matters more than most: 4,102 marked locations, the highest-volume
       * query in the niche, and the first thing the home page's own title
       * advertises.
       */
      { path: PATHS.map, indexable: true, priority: 0.9 },
      // Original explanatory writing, so it does not depend on item counts.
      { path: "/como-funciona", indexable: true, priority: 0.5 },
      // A working tool plus original setup writing, so it does not depend on
      // item counts. /overlay itself is the stream graphic and stays out.
      { path: "/overlay-streaming", indexable: true, priority: 0.6 },
      /*
       * The record of corrections. Its page has always set `indexable: true`
       * but sat behind the translation gate under its English address, so it was never
       * listed. Low priority: it is there for trust, not traffic.
       */
      { path: PATHS.changelog, indexable: true, priority: 0.3 },
    ],
  },
  {
    id: "requirements",
    label: "100% requirements",
    entries: () => {
      const groups = getRequirementGroups();
      const hubIndexable = requirementsPageIsIndexable(groups).indexable;

      return [
        {
          path: "/gta-6-100-por-ciento",
          indexable: hubIndexable,
          priority: 0.95,
        },
        {
          path: "/atascado-en-el-99",
          indexable: hubIndexable,
          priority: 0.9,
        },
        {
          path: "/que-hacer-ahora",
          indexable: hubIndexable,
          priority: 0.85,
        },
        // Original explanatory writing, so it does not depend on counts.
        { path: "/completado-real", indexable: true, priority: 0.8 },
        ...groups
          .flatMap((group) => group.requirements)
          .filter((requirement) => requirement.status === "active")
          .map((requirement) => ({
            path: `/requisitos/${requirementSlug(requirement.id)}`,
            indexable: requirementPageIsIndexable(requirement),
            priority: 0.75,
          })),
      ];
    },
  },
  {
    id: "missions",
    label: "Missions",
    entries: () => [
      {
        path: PATHS.missions,
        indexable: missionsPageIsIndexable(getMissionGroups()).indexable,
        priority: 0.9,
      },
      {
        path: "/que-se-puede-perder",
        indexable: missablesPageIsIndexable(getMissables()).indexable,
        priority: 0.85,
      },
      /*
       * One page per mission with a walkthrough. These were never listed:
       * the route existed, but nothing put it in a sitemap, so the missions
       * sitemap only ever carried the hub, and while the copy was English
       * even that was filtered out.
       */
      ...missionsWithPages(getMissionGroups()).map(({ mission }) => ({
        path: missionPath(missionSlug(mission.id)),
        indexable: missionPageIsIndexable(mission),
        priority: 0.7,
      })),
    ],
  },
  {
    id: "collectibles",
    label: "Collectibles",
    entries: () => {
      const groups = getCollectibleGroups();
      return [
        {
          path: "/coleccionables",
          indexable: hubIsIndexable(groups).indexable,
          priority: 0.9,
        },
        ...groups.map((group) => ({
          path: collectiblePath(group.slug),
          indexable: groupIsIndexable(group).indexable,
          priority: 0.7,
        })),
      ];
    },
  },
  {
    id: "cards",
    label: "Collectible cards",
    entries: () => {
      const sets = getCardSets();
      // A set page is worth indexing once it has cards with locations on it,
      // which is the same threshold the rest of the site uses: a page earns
      // indexing by having the content it promises, not by existing.
      const hasCards = sets.some((set) => set.cards.length > 0);

      return [
        { path: "/cartas", indexable: hasCards, priority: 0.9 },
        { path: "/cartas/codigos-de-cajas-fuertes", indexable: hasCards, priority: 0.7 },
        { path: "/cartas/que-se-pueden-perder", indexable: hasCards, priority: 0.7 },
        { path: "/cartas/mas-valiosas", indexable: hasCards, priority: 0.7 },
        ...sets.map((set) => ({
          path: `/cartas/${set.slug}`,
          indexable: set.cards.length > 0,
          priority: 0.75,
        })),
      ];
    },
  },
  {
    id: "vehicles",
    label: "Vehicle database",
    entries: () => {
      const data = getVehicles();
      const hasVehicles = data.base.length > 0;

      return [
        { path: "/vehiculos", indexable: hasVehicles, priority: 0.9 },
        {
          path: "/coches-raros",
          indexable: data.standout.length > 0,
          priority: 0.75,
        },
        ...data.classes.map((entry) => ({
          path: `/vehiculos/${entry.slug}`,
          indexable: entry.total > 0,
          priority: 0.8,
        })),
        /*
         * The long tail. Every base model has a page; only the ones with a
         * reported spawn are offered to search,
         * because the rest would be 215 near-identical thin pages competing
         * with each other. See `vehicleIsIndexable`.
         */
        ...data.base.map((vehicle) => ({
          path: vehicleHref(vehicle),
          indexable: vehicleIsIndexable(data, vehicle).indexable,
          priority: 0.6,
        })),
        // A standout is worth finding once it says where it is.
        ...data.standout.map((entry) => ({
          path: standoutHref(entry),
          indexable: standoutIsIndexable(entry).indexable,
          priority: 0.6,
        })),
      ];
    },
  },
  {
    id: "catalogue",
    label: "Vehicles, animals & weapons",
    entries: () => {
      const groups = getCatalogueGroups();
      return [
        {
          path: "/catalogo",
          indexable: hubIsIndexable(groups, catalogueGroupIsIndexable)
            .indexable,
          priority: 0.8,
        },
        ...groups.map((group) => ({
          path: cataloguePath(group.slug),
          indexable: catalogueGroupIsIndexable(group).indexable,
          priority: 0.7,
        })),
      ];
    },
  },
  {
    id: "activities",
    label: "Activities",
    entries: () => [
      {
        path: "/actividades",
        indexable: aggregateIsIndexable(getActivityGroups()).indexable,
        priority: 0.8,
      },
    ],
  },
  {
    id: "regions",
    label: "Regions",
    /*
     * Listed once the pages were translated (December 2026). Before that they
     * were English and held back by the translation gate. Each
     * region page is only built when it passes regionIsIndexable, so the same
     * filter decides what is listed.
     */
    entries: () => [
      { path: PATHS.regions, indexable: true, priority: 0.6 },
      ...allRegions()
        .filter(regionIsIndexable)
        .map((region) => ({
          path: `${PATHS.regions}/${region.slug}`,
          indexable: true,
          priority: 0.5,
        })),
    ],
  },
  {
    id: "legal",
    label: "Policies",
    /*
     * Original writing about this specific site, so these do not wait on item
     * counts the way a database page does.
     *
     * Indexed rather than hidden, on purpose: a reader deciding whether to
     * trust a tracker with forty hours of ticking should be able to find the
     * privacy policy from a search box, and an ad reviewer looking for the
     * policies should not have to guess the URLs.
     *
     * Low priority. They are the furniture, not the reason anybody came.
     */
    entries: () =>
      LEGAL_PAGES.map((page) => ({
        path: page.path,
        indexable: true,
        priority: 0.3,
      })),
  },
  {
    id: "trophies",
    label: "Trophies",
    entries: () => [
      {
        path: "/trofeos",
        indexable: trophiesPageIsIndexable(getTrophies()).indexable,
        priority: 0.8,
      },
    ],
  },
  /*
   * Guides and news, one Markdown file each in content/posts/.
   *
   * Each index is listed once it has a post to list: an empty "Noticias"
   * page is a thin page, and it carries noindex until the first news post
   * lands. Posts are always indexable — a post that is not ready to be
   * indexed is a post that is not ready to be merged.
   */
  {
    id: "posts",
    label: "Guides and news",
    entries: () =>
      (["guia", "noticia"] as const).flatMap((kind) => {
        const posts = getPosts(kind);

        return [
          {
            path: POST_BASE[kind],
            indexable: posts.length > 0,
            priority: 0.7,
            lastModified: posts[0]?.dateModified,
          },
          ...posts.map((post) => ({
            path: post.path,
            indexable: true,
            priority: kind === "guia" ? 0.7 : 0.6,
            lastModified: post.dateModified,
          })),
        ];
      }),
  },
] as const;

export function sectionById(id: string): SitemapSection | undefined {
  return SITEMAP_SECTIONS.find((section) => section.id === id);
}

/**
 * The indexable entries of one section, or of every section.
 *
 * The translation gate is applied here and nowhere else in this file, for the
 * same reason `buildPageMetadata` applies it in one place: a sitemap that
 * lists a `noindex` page is a contradiction a crawler will report, and the
 * only way to be sure the two never disagree is for both to read the same
 * function. A section that is entirely untranslated therefore produces an
 * empty sitemap file rather than being deleted — it comes back on its own when
 * the copy lands, with no edit here.
 */
export function indexableEntries(section?: SitemapSection): SitemapEntry[] {
  const sections = section ? [section] : SITEMAP_SECTIONS;

  return sections
    .flatMap((each) => each.entries())
    .filter((entry) => entry.indexable && !awaitingTranslation(entry.path));
}
