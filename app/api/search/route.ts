import { apiError, apiOk, enumParam, intParam, listParam } from "@/lib/api";
import { apiMeta } from "@/lib/api-shapes";
import { getContent, getManifest } from "@/lib/content";
import { EMPTY_FILTERS, search } from "@/lib/search-core";
import type { SearchKind } from "@/lib/search-core";
import { buildSearchIndex } from "@/lib/search-index";

/**
 * GET /api/search?q=...
 *
 *   ?kind=mission,trophy,...   restrict by entity kind
 *   ?region=<name>             restrict by region
 *   ?character=jason|lucia     restrict by protagonist, where one is recorded
 *   ?limit=1..100
 *
 * Spoilers are NOT applied here, and cannot be: spoiler mode is a per-device
 * setting that lives in the browser and never reaches a server. Every result
 * therefore carries `spoiler` and `placeholder`, and a caller that offers a
 * spoiler-free mode must show the placeholder instead of the name — which is
 * exactly what the site's own search does. The response says so, so this is
 * hard to get wrong by accident.
 *
 * Progress is not applied either, for the same reason, so there is no
 * completion filter here. The site's own search has one because it runs in
 * the browser, where the progress actually is.
 */

const KINDS: readonly SearchKind[] = [
  "mission",
  "collectible",
  "activity",
  "catalogue",
  "requirement",
  "trophy",
];

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;

  const query = (params.get("q") ?? "").trim();
  if (query === "") {
    return apiError("bad-request", "q is required and must not be empty");
  }
  if (query.length > 200) {
    return apiError("bad-request", "q must be 200 characters or fewer");
  }

  const kinds = enumParam(listParam(params, "kind"), KINDS, "kind");
  if (!kinds.ok) return apiError("bad-request", kinds.message);

  const limit = intParam(params, "limit", { min: 1, max: 100, fallback: 25 });
  if (!limit.ok) return apiError("bad-request", limit.message);

  const results = search(
    buildSearchIndex(getContent()),
    query,
    {
      ...EMPTY_FILTERS,
      kinds: kinds.value,
      regions: listParam(params, "region"),
      characters: listParam(params, "character"),
    },
    // No progress and no spoiler state exist server-side. Spoilers off means
    // the engine ranks on real names; the caller applies its own rule using
    // the `spoiler` and `placeholder` fields below.
    { spoilersOn: false, checked: new Set<string>() },
    { limit: limit.value },
  );

  return apiOk(
    {
      spoilerNote:
        "Spoiler mode is per device and is not applied here. Where spoiler is true, show placeholder instead of name.",
      results: results.map((result) => ({
        id: result.doc.id,
        name: result.doc.name,
        placeholder: result.doc.placeholder,
        spoiler: result.doc.spoiler,
        kind: result.doc.facets.kind,
        category: result.doc.facets.category,
        region: result.doc.facets.region,
        verification: result.doc.facets.verification,
        url: result.doc.anchor
          ? `${result.doc.href}#${result.doc.anchor}`
          : result.doc.href,
        trackable: result.doc.trackable,
        score: Math.round(result.score),
        matchedOn: result.matchedOn,
      })),
    },
    apiMeta(getManifest(), results.length),
  );
}
