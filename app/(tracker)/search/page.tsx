import type { Metadata } from "next";

import { LastVerified, MethodologySummary } from "@/components/InfoSections";
import { Search } from "@/components/Search";
import { TrackerControls } from "@/components/Tracker";
import { getManifest } from "@/lib/content";
import { buildPageMetadata } from "@/lib/seo";
import { Container } from "@/components/Container";

const PATH = "/search";

/**
 * A search page is a tool, not a document: it carries no writing of its own
 * that anyone should land on from a search engine, so it is never indexed,
 * whatever the rest of the site's thresholds say.
 */
export const metadata: Metadata = buildPageMetadata({
  title: "Search GTA 6 Completion",
  description:
    "Search every mission, collectible, activity, vehicle, weapon, trophy and 100% requirement we have published.",
  path: PATH,
  indexable: false,
});

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const { q } = await searchParams;
  const initialQuery = Array.isArray(q) ? (q[0] ?? "") : (q ?? "");
  const manifest = getManifest();

  return (
    <Container width="wide">
      <h1 className="pt-6 text-2xl font-bold tracking-tight">Search</h1>
      <p className="mt-2 mb-5 text-sm text-muted">
        Everything published on the site, in one place. Partial words and
        misspellings both work, and each result shows whether you have already
        ticked it off.
      </p>

      <TrackerControls />

      {/* Keyed on the query so arriving at /search?q=… from /search really
          starts a fresh search, rather than keeping the old box contents. */}
      <Search key={initialQuery} initialQuery={initialQuery} />

      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />
    </Container>
  );
}
