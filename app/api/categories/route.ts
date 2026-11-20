import { apiError, apiOk, enumParam, listParam } from "@/lib/api";
import { apiMeta, toApiCategory } from "@/lib/api-shapes";
import { getAllGroups, getManifest } from "@/lib/content";
import { groupHref } from "@/lib/routes";

/**
 * GET /api/categories
 *
 * Every category, chapter and catalogue domain, in page order.
 *
 *   ?kind=mission,collectible,activity,catalogue
 */

const KINDS = ["mission", "collectible", "activity", "catalogue"] as const;

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;

  const kinds = enumParam(listParam(params, "kind"), KINDS, "kind");
  if (!kinds.ok) return apiError("bad-request", kinds.message);

  const rows = getAllGroups()
    .filter((group) => {
      const kind = group.kind === "chapter" ? "mission" : group.kind;
      return kinds.value.length === 0 || kinds.value.includes(kind as never);
    })
    .map((group) => toApiCategory(group, groupHref(group.kind, group.slug)));

  return apiOk(rows, apiMeta(getManifest(), rows.length));
}
