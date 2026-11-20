import { getContent } from "@/lib/content";
import { buildSearchIndexFile } from "@/lib/search-index";

/**
 * The search index, as one static file.
 *
 * Built at build time and served from the CDN, so searching costs no server
 * time and no database. It is fetched on demand — the first keystroke in the
 * search box — which keeps it out of the bundle every other page downloads.
 */

export const dynamic = "force-static";

export async function GET() {
  const file = buildSearchIndexFile(getContent());

  return new Response(JSON.stringify(file), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      // Immutable per deploy: a content change ships a new build.
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  });
}
