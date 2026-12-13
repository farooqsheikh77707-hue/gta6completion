import { isSpoilerHidden } from "./item-label";
import type { VerificationStatus } from "./types";

/**
 * The search engine, with no platform imports.
 *
 * The specification calls for Postgres full-text search plus `pg_trgm` for
 * partial names and misspellings. There is no database wired up yet, so the
 * same behaviour is implemented here over the published content, which is
 * small enough (a few hundred entities) that it runs in the browser in under a
 * millisecond. `supabase/migrations/0002_search.sql` holds the Postgres
 * equivalent, and the trigram maths below deliberately mirrors `pg_trgm` — the
 * same word padding, the same Jaccard similarity, the same 0.3 threshold — so
 * a swap to the database cannot silently change what people see.
 *
 * One rule outranks relevance: search must never surface a name that spoiler
 * mode is currently hiding. A hidden entity is matched on its placeholder
 * alone, so it can still be found as "Chapter 5 · Mission 3" but never by its
 * real title.
 */

export type SearchKind =
  | "mission"
  | "collectible"
  | "activity"
  | "catalogue"
  | "requirement"
  | "trophy";

export const SEARCH_KIND_LABEL: Record<SearchKind, string> = {
  mission: "Misiones",
  collectible: "Coleccionables",
  activity: "Actividades",
  catalogue: "Vehículos, animales y armas",
  requirement: "Requisitos del 100%",
  trophy: "Trofeos",
};

/**
 * Filterable attributes. `className` and `group` cover the vehicle-class and
 * animal-group filters in the specification: the machinery is here, and the
 * values appear as soon as per-item vehicle and animal data does. We do not
 * invent them in the meantime.
 */
export type SearchFacets = {
  kind: SearchKind;
  /** Category or chapter name, as shown on its page. */
  category: string | null;
  categorySlug: string | null;
  region: string | null;
  chapter: string | null;
  /** Which protagonist, where the record states one. */
  character: string | null;
  /** Vehicle class, weapon class. */
  className: string | null;
  /** Animal group. */
  group: string | null;
  verification: VerificationStatus | null;
};

export type SearchLocation = {
  x: number;
  y: number;
  accuracy: string;
};

export type SearchDocument = {
  id: string;
  name: string;
  /** Names other sources use for the same thing. Never invented. */
  altNames: string[];
  /** Spoiler-safe stand-in, where the entity can be spoiler-hidden. */
  placeholder: string | null;
  spoiler: boolean;
  /** Our own words about it — hint, note, unlock condition. Matched lower. */
  text: string | null;
  href: string;
  /** Element id to scroll to on that page, where the page is a long list. */
  anchor: string | null;
  facets: SearchFacets;
  /** Only ever a publicly visible position; filtered before it is indexed. */
  location: SearchLocation | null;
  /** The 100% requirement this counts toward, where it counts toward one. */
  trackedVia: string | null;
  /** Whether this id can be ticked off, so results can show progress. */
  trackable: boolean;
};

export type SearchFilters = {
  kinds: SearchKind[];
  categories: string[];
  regions: string[];
  chapters: string[];
  characters: string[];
  classNames: string[];
  groups: string[];
  verification: VerificationStatus[];
  completion: "any" | "completed" | "remaining";
};

export const EMPTY_FILTERS: SearchFilters = {
  kinds: [],
  categories: [],
  regions: [],
  chapters: [],
  characters: [],
  classNames: [],
  groups: [],
  verification: [],
  completion: "any",
};

export type MatchedOn = "name" | "altName" | "text" | "fuzzy";

export type SearchResult = {
  doc: SearchDocument;
  score: number;
  matchedOn: MatchedOn;
  /** The label this matched against, which is the placeholder when hidden. */
  label: string;
  checked: boolean;
};

export type SearchContext = {
  spoilersOn: boolean;
  checked: ReadonlySet<string>;
};

/* -------------------------------------------------------------------------- */
/* Normalisation                                                              */
/* -------------------------------------------------------------------------- */

/**
 * Lower-cased, accent-stripped, punctuation-collapsed. Mirrors what the
 * Postgres side gets from `unaccent()` plus `lower()`.
 */
export function normalise(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function tokenise(query: string): string[] {
  const normalised = normalise(query);
  return normalised === "" ? [] : normalised.split(" ");
}

/* -------------------------------------------------------------------------- */
/* Trigrams, as pg_trgm computes them                                         */
/* -------------------------------------------------------------------------- */

/**
 * `show_trgm('cat')` is `{"  c", " ca", "cat", "at "}`: each word is padded
 * with two leading spaces and one trailing space, then cut into 3-grams.
 */
export function trigrams(value: string): Set<string> {
  const grams = new Set<string>();

  for (const word of normalise(value).split(" ")) {
    if (word === "") continue;

    const padded = `  ${word} `;
    for (let i = 0; i + 3 <= padded.length; i += 1) {
      grams.add(padded.slice(i, i + 3));
    }
  }

  return grams;
}

/** pg_trgm's `similarity()`: shared trigrams over the union of both sets. */
export function similarity(a: string, b: string): number {
  const left = trigrams(a);
  const right = trigrams(b);

  if (left.size === 0 || right.size === 0) return 0;

  let shared = 0;
  for (const gram of left) {
    if (right.has(gram)) shared += 1;
  }

  const union = left.size + right.size - shared;
  return union === 0 ? 0 : shared / union;
}

/** pg_trgm's default `pg_trgm.similarity_threshold`. */
export const SIMILARITY_THRESHOLD = 0.3;

/* -------------------------------------------------------------------------- */
/* Scoring                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * Weights, highest first. Relative order is what matters: an exact name beats
 * a prefix, a prefix beats a word inside the name, and anything in a name
 * beats a mention in our own prose about it.
 */
const SCORE = {
  exact: 1000,
  prefix: 700,
  wordPrefix: 500,
  substring: 300,
  fuzzy: 260,
  text: 100,
} as const;

/** An alternative name is a real match, but the primary name is preferred. */
const ALT_NAME_FACTOR = 0.9;

/** Which match type to report when a query matched different fields. */
const RANK_OF: Record<MatchedOn, number> = {
  name: 0,
  altName: 1,
  text: 2,
  fuzzy: 3,
};

type FieldScore = { score: number; matchedOn: MatchedOn } | null;

function scoreField(haystack: string, token: string): FieldScore {
  const field = normalise(haystack);
  if (field === "") return null;

  if (field === token) return { score: SCORE.exact, matchedOn: "name" };
  if (field.startsWith(token)) return { score: SCORE.prefix, matchedOn: "name" };

  // A word boundary inside the name: "flamingo" finds "Cocaine Flamingos".
  if (field.split(" ").some((word) => word.startsWith(token))) {
    return { score: SCORE.wordPrefix, matchedOn: "name" };
  }

  if (field.includes(token)) {
    return { score: SCORE.substring, matchedOn: "name" };
  }

  return null;
}

/**
 * How well one token matches one document. Returns null when it does not
 * match at all, which makes the multi-token query an AND.
 */
function scoreToken(
  doc: SearchDocument,
  label: string,
  token: string,
  searchableText: boolean,
): FieldScore {
  const onLabel = scoreField(label, token);
  if (onLabel) return onLabel;

  if (searchableText) {
    let best: FieldScore = null;

    for (const alt of doc.altNames) {
      const hit = scoreField(alt, token);
      if (hit && (!best || hit.score * ALT_NAME_FACTOR > best.score)) {
        best = { score: hit.score * ALT_NAME_FACTOR, matchedOn: "altName" };
      }
    }
    if (best) return best;

    if (doc.text && normalise(doc.text).includes(token)) {
      return { score: SCORE.text, matchedOn: "text" };
    }
  }

  // Misspellings and near misses, last so it never outranks a real match.
  // Compared against whole words as well as the whole label, because
  // "flamingoes" should still find "Cocaine Flamingos".
  const words = normalise(label).split(" ");
  const best = Math.max(
    similarity(label, token),
    ...words.map((word) => similarity(word, token)),
  );

  if (best >= SIMILARITY_THRESHOLD) {
    return { score: SCORE.fuzzy * best, matchedOn: "fuzzy" };
  }

  return null;
}

/* -------------------------------------------------------------------------- */
/* Filtering                                                                  */
/* -------------------------------------------------------------------------- */

function passesList<T extends string>(
  selected: readonly T[],
  value: T | null,
): boolean {
  if (selected.length === 0) return true;
  return value !== null && selected.includes(value);
}

export function matchesFilters(
  doc: SearchDocument,
  filters: SearchFilters,
  checked: boolean,
): boolean {
  const { facets } = doc;

  if (!passesList(filters.kinds, facets.kind)) return false;
  if (!passesList(filters.categories, facets.category)) return false;
  if (!passesList(filters.regions, facets.region)) return false;
  if (!passesList(filters.chapters, facets.chapter)) return false;
  if (!passesList(filters.characters, facets.character)) return false;
  if (!passesList(filters.classNames, facets.className)) return false;
  if (!passesList(filters.groups, facets.group)) return false;
  if (!passesList(filters.verification, facets.verification)) return false;

  // Something that cannot be ticked has no completion state, so a completion
  // filter excludes it rather than guessing one.
  if (filters.completion === "completed" && (!doc.trackable || !checked)) {
    return false;
  }
  if (filters.completion === "remaining" && (!doc.trackable || checked)) {
    return false;
  }

  return true;
}

/* -------------------------------------------------------------------------- */
/* Query                                                                      */
/* -------------------------------------------------------------------------- */

/**
 * What an entity is called right now. A spoiler-hidden entity is matched and
 * displayed by its placeholder only; its real name is not searchable until
 * the user reveals it, by checking it off or by turning spoiler mode off.
 */
export function currentLabel(
  doc: SearchDocument,
  context: SearchContext,
): { label: string; hidden: boolean } {
  const hidden =
    doc.placeholder !== null &&
    isSpoilerHidden(doc.spoiler, context.spoilersOn, context.checked.has(doc.id));

  return {
    label: hidden ? (doc.placeholder as string) : doc.name,
    hidden,
  };
}

export type SearchOptions = {
  limit?: number;
};

export function search(
  docs: readonly SearchDocument[],
  query: string,
  filters: SearchFilters,
  context: SearchContext,
  options: SearchOptions = {},
): SearchResult[] {
  const tokens = tokenise(query);
  const limit = options.limit ?? 50;
  const results: SearchResult[] = [];

  for (const doc of docs) {
    const checked = context.checked.has(doc.id);
    if (!matchesFilters(doc, filters, checked)) continue;

    const { label, hidden } = currentLabel(doc, context);

    // No query: filters alone, which is how browsing by facet works.
    if (tokens.length === 0) {
      results.push({ doc, score: 0, matchedOn: "name", label, checked });
      continue;
    }

    let total = 0;
    let weakest: MatchedOn = "name";
    let matchedAll = true;

    for (const token of tokens) {
      // While a name is hidden, nothing else about the entity is searchable
      // either — a hint can give away just as much as a title.
      const hit = scoreToken(doc, label, token, !hidden);
      if (!hit) {
        matchedAll = false;
        break;
      }

      total += hit.score;
      if (RANK_OF[hit.matchedOn] > RANK_OF[weakest]) weakest = hit.matchedOn;
    }

    if (!matchedAll) continue;

    results.push({ doc, score: total, matchedOn: weakest, label, checked });
  }

  results.sort(
    (a, b) =>
      b.score - a.score ||
      a.label.localeCompare(b.label) ||
      a.doc.id.localeCompare(b.doc.id),
  );

  return results.slice(0, limit);
}

/* -------------------------------------------------------------------------- */
/* Facet options                                                              */
/* -------------------------------------------------------------------------- */

export type FacetOption = { value: string; count: number };

export type FacetOptions = {
  kinds: FacetOption[];
  categories: FacetOption[];
  regions: FacetOption[];
  chapters: FacetOption[];
  characters: FacetOption[];
  classNames: FacetOption[];
  groups: FacetOption[];
  verification: FacetOption[];
};

function tally(values: (string | null)[]): FacetOption[] {
  const counts = new Map<string, number>();

  for (const value of values) {
    if (value === null) continue;
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }

  return [...counts.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

/**
 * The filters worth offering, derived from the documents themselves. A facet
 * with no values — vehicle class, today — yields an empty list, so the UI can
 * leave it out rather than show a control that filters nothing.
 */
export function facetOptions(docs: readonly SearchDocument[]): FacetOptions {
  return {
    kinds: tally(docs.map((doc) => doc.facets.kind)),
    categories: tally(docs.map((doc) => doc.facets.category)),
    regions: tally(docs.map((doc) => doc.facets.region)),
    chapters: tally(docs.map((doc) => doc.facets.chapter)),
    characters: tally(docs.map((doc) => doc.facets.character)),
    classNames: tally(docs.map((doc) => doc.facets.className)),
    groups: tally(docs.map((doc) => doc.facets.group)),
    verification: tally(docs.map((doc) => doc.facets.verification)),
  };
}
