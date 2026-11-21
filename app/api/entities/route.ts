import {
  apiError,
  apiOk,
  enumParam,
  intParam,
  listParam,
} from "@/lib/api";
import { apiMeta, toApiEntity } from "@/lib/api-shapes";
import { getAllGroups, getManifest } from "@/lib/content";
import { groupHref } from "@/lib/routes";
import type { VerificationStatus } from "@/lib/types";

/**
 * GET /api/entities
 *
 * Published, active entities only. Removed ones are tombstones in the content
 * files and are not served here: a caller asking "what is there" should not
 * get back things that are not.
 *
 *   ?kind=mission,collectible   filter by entity kind
 *   ?category=ch01,cards        filter by category id
 *   ?region=<name>              filter by region
 *   ?verification=<status>      filter by verification status
 *   ?required=true|false        filter by whether it counts toward 100%
 *   ?limit=1..500  ?offset=0    page through
 *
 * An unrecognised filter value is a 400, not an empty list, so a typo is
 * visible rather than looking like "nothing matches".
 */

const KINDS = ["mission", "collectible", "activity", "catalogue"] as const;

/** Every status is filterable. A test asserts this list stays complete. */
const VERIFICATION: readonly VerificationStatus[] = [
  "confirmed-in-game",
  "officially-confirmed",
  "gameplay-verified",
  "community-reported",
  "unverified",
  "disputed",
];

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;

  const kinds = enumParam(listParam(params, "kind"), KINDS, "kind");
  if (!kinds.ok) return apiError("bad-request", kinds.message);

  const verification = enumParam(
    listParam(params, "verification"),
    VERIFICATION,
    "verification",
  );
  if (!verification.ok) return apiError("bad-request", verification.message);

  const limit = intParam(params, "limit", { min: 1, max: 500, fallback: 100 });
  if (!limit.ok) return apiError("bad-request", limit.message);

  const offset = intParam(params, "offset", {
    min: 0,
    max: 100_000,
    fallback: 0,
  });
  if (!offset.ok) return apiError("bad-request", offset.message);

  const requiredRaw = params.get("required");
  if (requiredRaw !== null && !["true", "false"].includes(requiredRaw)) {
    return apiError("bad-request", "required must be true or false");
  }

  const categories = listParam(params, "category");
  const regions = listParam(params, "region");

  const rows = getAllGroups().flatMap((group) => {
    const kind = group.kind === "chapter" ? "mission" : group.kind;

    if (kinds.value.length > 0 && !kinds.value.includes(kind as never)) {
      return [];
    }
    if (categories.length > 0 && !categories.includes(group.id)) return [];

    return group.items
      .filter((item) => item.status === "active")
      .filter(
        (item) =>
          verification.value.length === 0 ||
          verification.value.includes(item.verification.status),
      )
      .filter(
        (item) =>
          regions.length === 0 ||
          (item.region !== null && regions.includes(item.region)),
      )
      .filter(
        (item) =>
          requiredRaw === null ||
          item.requiredFor100 === (requiredRaw === "true"),
      )
      .map((item) =>
        toApiEntity(item, group, groupHref(group.kind, group.slug)),
      );
  });

  const page = rows.slice(offset.value, offset.value + limit.value);

  return apiOk(page, {
    ...apiMeta(getManifest(), rows.length),
    // `count` is the full match; these say which slice of it this is.
    limit: limit.value,
    offset: offset.value,
  });
}
