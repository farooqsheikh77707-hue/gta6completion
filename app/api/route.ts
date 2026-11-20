import { apiOk } from "@/lib/api";
import { apiMeta } from "@/lib/api-shapes";
import { getManifest } from "@/lib/content";

/**
 * GET /api
 *
 * What exists, and what does not. Endpoints that are specified but cannot
 * work yet are listed here with their reason, so a caller learns it from one
 * request instead of from four 501s.
 */
export const dynamic = "force-static";

const AVAILABLE = [
  {
    path: "/api/entities",
    params: ["kind", "category", "region", "verification", "required", "limit", "offset"],
  },
  { path: "/api/entities/:id", params: [] },
  { path: "/api/categories", params: ["kind"] },
  { path: "/api/map/markers", params: ["bbox", "layers"] },
  { path: "/api/map/regions", params: [] },
  { path: "/api/completion/requirements", params: [] },
  { path: "/api/completion/summary", params: [] },
  { path: "/api/sources/:id", params: [] },
  { path: "/api/search", params: ["q", "kind", "region", "limit"] },
];

const NOT_IMPLEMENTED = [
  {
    path: "GET /api/progress",
    because: "progress lives in the browser; there are no accounts",
  },
  {
    path: "POST /api/progress/events",
    because: "cross-device merge needs accounts and a database",
  },
  {
    path: "POST /api/progress/import",
    because: "importing happens in the browser, and sending it to a server would be worse for privacy",
  },
  {
    path: "GET /api/progress/export",
    because: "no server-side copy of progress exists",
  },
  {
    path: "POST /api/submissions",
    because: "needs a review queue and private screenshot storage",
  },
];

export async function GET() {
  return apiOk(
    {
      contract:
        "Every response is { data, meta } or { error }. meta always carries the contentVersion the answer was built from.",
      publishedOnly:
        "Public endpoints serve published, active content. Map locations below 'approximate' accuracy are never returned.",
      spoilers:
        "Spoiler mode is per device and is never applied server-side. Results carry spoiler and placeholder so a caller can apply it.",
      available: AVAILABLE,
      notImplemented: NOT_IMPLEMENTED,
      docs: "/docs/api.md",
    },
    apiMeta(getManifest(), AVAILABLE.length),
  );
}
