import { HTML_LANG } from "./locale";
import { PATHS } from "./paths";
import { absoluteUrl, siteConfig } from "./site-config";
import { ui } from "./ui";

/**
 * The site as one connected entity graph, rather than a pile of loose scripts.
 *
 * What was here before was valid and disconnected: a `BreadcrumbList` on one
 * page, a `FAQPage` on another, an `ItemList` on a third, and a
 * `WebApplication` on the home page. Every one of them was an island. Nothing
 * said the breadcrumb and the list described the same page, nothing said the
 * page belonged to a site, and — the one that matters most here — nothing said
 * what any of it was *about*.
 *
 * That last point is the whole job. This site is a database about one entity,
 * Grand Theft Auto VI, which already exists in every knowledge graph worth
 * naming. A page that merely contains the words "GTA 6" asks a search engine
 * to infer the connection; a page carrying `about: { "@id": …#game }`, where
 * that node has `sameAs` pointing at Wikipedia and Rockstar's own page, states
 * it. Stating it is cheap, and it is the difference between being a document
 * that mentions a game and being a source about it.
 *
 * Three rules this file keeps:
 *
 *  1. **Every node has a stable `@id` on our own domain.** `@id` identifies a
 *     node, so it is a URI we control — `…/#game`, not the Wikipedia URL.
 *     External identity goes in `sameAs`, which is what `sameAs` is for.
 *     Getting this backwards is the most common way an entity graph silently
 *     claims to *be* Wikipedia.
 *  2. **A node is defined once and referenced by `@id` after that.** The
 *     site-wide nodes are emitted by `app/layout.tsx`, so they appear once per
 *     page; everything else points at them with a bare `{ "@id": … }`.
 *     Re-stating a node's properties in a second script invites two versions
 *     of the same entity.
 *  3. **Nothing is asserted that the site does not already publish.** See
 *     `gameNode` for the two properties this deliberately leaves out.
 */

/** A site-wide node's `@id`. One fragment per entity, on the home URL. */
const siteId = (fragment: string): string =>
  `${absoluteUrl(PATHS.home)}/#${fragment}`;

export const WEBSITE_ID = siteId("website");
export const PUBLISHER_ID = siteId("publisher");
/** The subject of the whole site. */
export const GAME_ID = siteId("game");

/** A per-page node's `@id`, hung off the page's own canonical URL. */
export const webPageId = (path: string): string =>
  `${absoluteUrl(path)}#webpage`;
const breadcrumbId = (path: string): string =>
  `${absoluteUrl(path)}#breadcrumb`;

/**
 * Grand Theft Auto VI, as an entity we point at rather than one we own.
 *
 * `sameAs` carries only URLs that were verified to exist and to identify this
 * game: the English Wikipedia article and Rockstar's own page for the title.
 *
 * Two things are deliberately missing.
 *
 * There is no Wikidata entry, which would be the strongest anchor of the
 * three. The Q-id could not be verified at the time of writing, and a wrong
 * Q-id does not fail quietly — it asserts that this site is about a different
 * game. Add it to `sameAs` once somebody has read it off wikidata.org.
 *
 * There is no `datePublished`. The repository nowhere states the game's
 * release date as a fact of its own; `2026-11-19` appears in the content only
 * as the date some *sources* were published. Those are not the same claim, and
 * the standing rule here is that an unknown stays unknown.
 *
 * `gamePlatform` is included because the site does already publish it: the
 * trophies page counts Xbox achievements against PlayStation trophies, and
 * `lib/submission.ts` offers both platforms when a reader files a correction.
 */
function gameNode(): Record<string, unknown> {
  return {
    "@type": "VideoGame",
    "@id": GAME_ID,
    name: "Grand Theft Auto VI",
    alternateName: ["GTA 6", "GTA VI"],
    gamePlatform: ["PlayStation 5", "Xbox Series X|S"],
    publisher: {
      "@type": "Organization",
      name: "Rockstar Games",
      url: "https://www.rockstargames.com/",
    },
    sameAs: [
      "https://en.wikipedia.org/wiki/Grand_Theft_Auto_VI",
      "https://www.rockstargames.com/VI",
    ],
  };
}

/**
 * Who publishes this site.
 *
 * Carries the brand and nothing else. There is no `logo`, because the mark is
 * a React component rather than an image file and pointing `logo` at the share
 * card would be describing a 1200x630 banner as a logo. There is no `email`
 * either: `CONTACT_EMAIL` is the owner's, the contact page is where it belongs
 * if they choose to set it, and a structured-data block is a worse place to
 * publish an address than a page a human can read.
 *
 * `LEGAL_ENTITY` is not used here on purpose. It is unset by default and names
 * a legal person; `name` here is the brand, which is a different claim.
 */
function publisherNode(): Record<string, unknown> {
  return {
    "@type": "Organization",
    "@id": PUBLISHER_ID,
    name: siteConfig.brand,
    url: absoluteUrl(PATHS.home),
  };
}

/**
 * The site itself, with the search box declared.
 *
 * `potentialAction` points at `/buscar?q=`, which is the parameter
 * `app/(tracker)/buscar/page.tsx` actually reads — verified rather than
 * assumed, because a `SearchAction` naming the wrong parameter is a feature
 * that silently does nothing.
 */
function websiteNode(): Record<string, unknown> {
  return {
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    url: absoluteUrl(PATHS.home),
    name: siteConfig.brand,
    inLanguage: HTML_LANG,
    publisher: { "@id": PUBLISHER_ID },
    about: { "@id": GAME_ID },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${absoluteUrl(PATHS.search)}?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

/**
 * The three site-wide nodes, emitted once per page from the root layout.
 *
 * In the layout rather than in each page because they are identical on all 774
 * of them, and because a node defined in one place cannot drift from itself.
 */
export function siteGraphJsonLd(): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@graph": [websiteNode(), publisherNode(), gameNode()],
  };
}

export type BreadcrumbTrail = ReadonlyArray<{ name: string; path: string }>;

export type PageGraphOptions = {
  /** Usually the page's meta description, so the two cannot disagree. */
  description?: string;
  /** From the content manifest, so freshness is generated and not typed in. */
  dateModified?: string;
  /**
   * Nodes belonging to this page — an `ItemList`, say. Each is linked back
   * from the `WebPage` via `mainEntity`, so the list is understood as what the
   * page is for rather than as an unattached object that happens to share a
   * script tag.
   */
  mainEntity?: ReadonlyArray<Record<string, unknown> | null>;
};

/**
 * One script per page: its `WebPage`, its breadcrumb, and whatever the page is
 * primarily a list of.
 *
 * Takes the breadcrumb trail rather than a path and a name, because a trail
 * ends at the page it belongs to — so the path and the name are already in it,
 * and asking for them separately creates two places that can disagree about
 * which page this is. All 33 call sites already passed exactly this array.
 *
 * `isPartOf` and `about` are references, not definitions: `app/layout.tsx` has
 * already defined both. That reference is the whole point — it is what makes
 * this a graph rather than four unrelated documents that happen to be served
 * together.
 */
export function pageGraphJsonLd(
  trail: BreadcrumbTrail,
  options: PageGraphOptions = {},
): Record<string, unknown> | null {
  if (trail.length === 0) return null;

  const here = trail[trail.length - 1];
  const { description, dateModified, mainEntity } = options;

  const page: Record<string, unknown> = {
    "@type": "WebPage",
    "@id": webPageId(here.path),
    url: absoluteUrl(here.path),
    name: here.name,
    inLanguage: HTML_LANG,
    isPartOf: { "@id": WEBSITE_ID },
    /*
     * Every page of this site is about the same game, which is unusual and is
     * exactly why saying so is worth the bytes: 774 pages agreeing on their
     * subject is a far stronger signal than any one of them claiming it.
     */
    about: { "@id": GAME_ID },
  };

  if (description !== undefined) page.description = description;
  if (dateModified !== undefined) page.dateModified = dateModified;

  const nodes: Record<string, unknown>[] = [page];

  /*
   * A breadcrumb for the home page would be a list containing only the home
   * page, which tells a reader nothing and tells a crawler less. So the home
   * page passes a one-crumb trail to get its WebPage node, and gets no
   * BreadcrumbList.
   */
  if (!(trail.length === 1 && here.path === PATHS.home)) {
    page.breadcrumb = { "@id": breadcrumbId(here.path) };
    nodes.push(breadcrumbNode(here.path, trail));
  }

  const extras = (mainEntity ?? []).filter(
    (node): node is Record<string, unknown> => node !== null,
  );
  if (extras.length > 0) {
    page.mainEntity = extras.map((node) => ({
      "@id": node["@id"] as string,
    }));
    nodes.push(...extras);
  }

  return { "@context": "https://schema.org", "@graph": nodes };
}

/**
 * The trail, with "Inicio" at the front.
 *
 * That first crumb read `"Home"` until this file existed — hardcoded English,
 * emitted on every page of a Spanish site, inside the one piece of markup
 * whose entire purpose is to tell a search engine what to print. It is the
 * only string in the structured data a reader could actually have seen.
 */
export function breadcrumbNode(
  path: string,
  trail: BreadcrumbTrail,
): Record<string, unknown> {
  const crumbs = [{ name: ui.nav.links.home, path: PATHS.home }, ...trail];

  return {
    "@type": "BreadcrumbList",
    "@id": breadcrumbId(path),
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: absoluteUrl(crumb.path),
    })),
  };
}

/**
 * An `ItemList` whose entries carry their own URLs where a page exists.
 *
 * The lists this replaces held names and positions only. A name with no `url`
 * is a string in a list; a name with one is a reference to a page, which is
 * both better structured data and a second kind of internal link — one a
 * crawler reads even where the visible markup renders the name as plain text.
 *
 * `url` is optional per entry rather than required, because several of these
 * lists are genuinely name-only: the 18 card sets have pages, the items inside
 * a requirement do not.
 */
export type ListEntry = { name: string; url?: string };

export function itemListNode(
  id: string,
  name: string,
  entries: readonly ListEntry[],
): Record<string, unknown> | null {
  if (entries.length === 0) return null;

  return {
    "@type": "ItemList",
    "@id": id,
    name,
    numberOfItems: entries.length,
    itemListElement: entries.map((entry, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: entry.name,
      ...(entry.url === undefined ? {} : { item: absoluteUrl(entry.url) }),
    })),
  };
}

/** The `@id` for a page's primary list, so the WebPage can point at it. */
export const listId = (path: string): string => `${absoluteUrl(path)}#list`;

/**
 * The `@id` for a page's FAQ block.
 *
 * Its own fragment rather than the page's, because a `FAQPage` and a `WebPage`
 * sharing one `@id` would be one node claiming both types — and these pages
 * are not FAQs. They are database pages that answer some questions at the
 * bottom. The FAQ says `isPartOf` the page; it does not say it *is* the page.
 */
export const faqId = (path: string): string => `${absoluteUrl(path)}#faq`;

/**
 * A breadcrumb on its own, for the pages still waiting on translation.
 *
 * They keep their single-purpose script until their copy is Spanish and they
 * move onto `pageGraphJsonLd`. It delegates rather than reimplementing,
 * because the point of this file is that there is one breadcrumb in the
 * codebase and not two that agree today.
 */
export function standaloneBreadcrumbJsonLd(
  path: string,
  trail: BreadcrumbTrail,
): Record<string, unknown> | null {
  if (trail.length === 0) return null;
  return { "@context": "https://schema.org", ...breadcrumbNode(path, trail) };
}

/** The `@id` for a post's Article node. */
export const articleId = (path: string): string =>
  `${absoluteUrl(path)}#article`;

export type ArticleInput = {
  path: string;
  /** NewsArticle for news, Article for guides. */
  type: "Article" | "NewsArticle";
  headline: string;
  description: string;
  datePublished: string;
  dateModified: string;
  wordCount: number;
  /** The outside pages the post compiles. Listed on the page too. */
  citations: ReadonlyArray<{ name: string; url: string }>;
};

/**
 * A guide or a news post, as the page's main entity.
 *
 * Author and publisher are the site, by reference. There is no person to
 * name: the posts are compiled by the site from the sources they cite, and
 * inventing a byline would be the first-hand claim the content guidelines
 * rule out (§7). `citation` mirrors the "Fuentes" list on the page, which is
 * the post's real provenance.
 *
 * `image` is the site's own share card. Google asks for an image on an
 * Article, and we have no licence to use the game's artwork.
 */
export function articleNode(input: ArticleInput): Record<string, unknown> {
  return {
    "@type": input.type,
    "@id": articleId(input.path),
    headline: input.headline,
    description: input.description,
    inLanguage: HTML_LANG,
    datePublished: input.datePublished,
    dateModified: input.dateModified,
    wordCount: input.wordCount,
    mainEntityOfPage: { "@id": webPageId(input.path) },
    isPartOf: { "@id": WEBSITE_ID },
    about: { "@id": GAME_ID },
    author: { "@id": PUBLISHER_ID },
    publisher: { "@id": PUBLISHER_ID },
    image: [absoluteUrl("/opengraph-image")],
    citation: input.citations.map((entry) => ({
      "@type": "CreativeWork",
      name: entry.name,
      url: entry.url,
    })),
  };
}
