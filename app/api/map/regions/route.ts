import { apiOk } from "@/lib/api";
import { apiMeta } from "@/lib/api-shapes";
import { getManifest, getRegions } from "@/lib/content";
import { COORDINATE_SYSTEM } from "@/lib/map";

/**
 * GET /api/map/regions
 *
 * The region outlines. These are our own schematic shapes in atlas
 * coordinates — they are not traced from any map and do not describe real
 * geography. The response says so, because a caller receiving a polygon will
 * otherwise reasonably assume it is a boundary.
 */
export const dynamic = "force-static";

export async function GET() {
  const regions = getRegions();

  return apiOk(
    {
      coordinateSystem: COORDINATE_SYSTEM,
      note: "Schematic outlines of our own. Not traced from any map, and not real geography.",
      regions,
    },
    apiMeta(getManifest(), regions.length),
  );
}
