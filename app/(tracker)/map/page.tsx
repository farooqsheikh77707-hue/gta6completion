import type { Metadata } from "next";
import Link from "next/link";

import { LeonidaMap } from "@/components/LeonidaMap";
import { LastVerified } from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import { getManifest } from "@/lib/content";
import { breadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import { Container } from "@/components/Container";

const TITLE = "GTA 6 Map — Collectible & Mission Locations";
const DESCRIPTION =
  "An atlas of GTA 6 locations you can tick off as you find them. Nothing is marked until someone has a verified position for it.";
const PATH = "/map";

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  // Indexable since the real tile map replaced the abstract shapes. The old
  // reason — "a page of abstract shapes is exactly the thin page the
  // threshold exists to keep out" — stopped being true: there is now a
  // pannable map of Leonida plus our own explanation of what is and is not
  // on it. Collectible pins are still missing, and the page says so, but the
  // map itself is the thing people search for.
  indexable: true,
});

/*
 * There is a real map here now.
 *
 * It used to draw our own abstract region outlines and then label them "not a
 * map of Leonida", above two paragraphs of our methodology. The honest fix
 * turned out not to be better wording: rival sites build their maps on a
 * tile set the gtadb.org project publishes under CC BY 4.0, which is the
 * full-map reference we were missing. We self-host a copy and credit it.
 *
 * Collectible pins are still absent, because per-item positions do not exist
 * yet — that is a data problem and the page says so plainly.
 */
export default function MapPage() {
  const manifest = getManifest();

  return (
    <Container width="wide">
      <h1 className="pt-6 text-2xl font-bold tracking-tight">GTA 6 map</h1>

      <p className="mt-2 mb-5 text-sm text-muted">
        Pan and zoom the map of Leonida. Nothing is pinned on it yet, and the
        reason is below.
      </p>

      <LeonidaMap />

      <section className="mt-6 rounded-card border border-line bg-surface p-5 text-sm">
        <h2 className="text-base font-semibold">Why there are no pins yet</h2>
        <p className="mt-2 text-muted">
          No guide has published exact positions for collectibles yet, and we
          will not guess them. A pin in the wrong spot sends you to the wrong
          place, and you would have no way to tell it was a guess. So the map
          stays empty until we can check a position.
        </p>

        <h2 className="mt-5 text-base font-semibold">What to use meanwhile</h2>
        <p className="mt-2 text-muted">
          The collectible pages tell you what each thing looks like and how
          many there are. The tracker shows which ones you still need.
        </p>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
          <Link
            href="/collectibles"
            className="font-medium text-accent hover:underline"
          >
            Browse collectibles →
          </Link>
          <Link
            href="/gta-6-100-percent-completion"
            className="font-medium text-accent hover:underline"
          >
            Open the 100% tracker →
          </Link>
        </p>

        <h2 className="mt-5 text-base font-semibold">
          Where this map comes from
        </h2>
        <p className="mt-2 text-muted">
          The map images are made by the gtadb.org project and shared under a
          Creative Commons licence that allows reuse with credit. We host our
          own copy rather than loading theirs, and we ship the first five zoom
          levels. The credit is on the map itself.
        </p>
      </section>

      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd data={breadcrumbJsonLd([{ name: "Map", path: PATH }])} />
    </Container>
  );
}
