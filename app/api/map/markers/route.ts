import { apiError, apiOk, bboxParam, enumParam, listParam } from "@/lib/api";
import { apiMeta } from "@/lib/api-shapes";
import { getManifest, getPublicMarkers } from "@/lib/content";
import { COORDINATE_SYSTEM, markersInViewport } from "@/lib/map";

/**
 * GET /api/map/markers
 *
 *   ?bbox=minX,minY,maxX,maxY   atlas coordinates, 0–1, not geographic
 *   ?layers=<categoryId,...>    restrict to these categories
 *
 * Only markers the public may see are ever returned: `getPublicMarkers`
 * applies the accuracy rule server-side, so a marker that is `unknown` or
 * `disputed` cannot be reached through this endpoint at all, with or without
 * a bbox.
 *
 * The response names its coordinate system. These numbers are meaningless
 * without it, and if the base artwork ever changes the version changes with
 * it rather than the numbers being silently reinterpreted.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;

  const bbox = bboxParam(params);
  if (!bbox.ok) return apiError("bad-request", bbox.message);

  const markers = getPublicMarkers();

  const layers = listParam(params, "layers");
  const known = [...new Set(markers.map((marker) => marker.categoryId))];
  const checked = enumParam(layers, known, "layer");
  // With no markers published yet there is nothing to validate against, so an
  // unknown layer is only an error once there is a real list to check.
  if (known.length > 0 && !checked.ok) {
    return apiError("bad-request", checked.message);
  }

  const inLayers =
    layers.length === 0
      ? markers
      : markers.filter((marker) => layers.includes(marker.categoryId));

  const visible = bbox.value
    ? markersInViewport(inLayers, bbox.value)
    : inLayers;

  return apiOk(
    {
      coordinateSystem: COORDINATE_SYSTEM,
      markers: visible,
    },
    apiMeta(getManifest(), visible.length),
  );
}
