import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { LeonidaMap } from "@/components/LeonidaMap";
import { LastVerified } from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import { getManifest } from "@/lib/content";
import { breadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import { Container } from "@/components/Container";

const TITLE = "GTA 6 Interactive Map — 4,102 Locations in Leonida";
const DESCRIPTION =
  "A zoomable GTA 6 map with 4,102 marked locations across Leonida — gas stations, gun shops, safehouses, barbers, marinas and more. Filter by type, search by name, and see which spots are still unconfirmed.";
const PATH = "/map";

export const metadata: Metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
  // Indexable, and now for a real reason. The page has gone from abstract
  // shapes, to a pannable tile map with nothing on it, to a tile map with
  // 4,102 marked locations, a filter panel and a search box. "GTA 6 map" is
  // among the highest-volume queries in this niche and this is finally a page
  // that answers it.
  indexable: true,
});

/*
 * The map, with things on it.
 *
 * Three versions of this page. First our own abstract region outlines,
 * labelled "not a map of Leonida". Then the gtadb.org tile set, self-hosted
 * under CC BY 4.0 — a real map of the island, and completely bare, which is
 * the version that got called useless, fairly.
 *
 * What unblocked it: gta6map.io's own credit page points at
 * github.com/rolux/gtadb.org, and that repository's LICENSE-DATA puts the
 * landmark coordinates under the same CC BY 4.0 licence as the tiles we were
 * already hosting. So the markers are 4,102 published positions rather than
 * anything estimated here. scripts/build-landmarks.ts does the conversion.
 *
 * Still not on the map: collectible pickups. Flamingos and collectible cards
 * are hand-compiled gameplay data that nobody has published positions for,
 * and the section below says so rather than quietly implying this is the
 * complete picture.
 */
export default function MapPage() {
  const manifest = getManifest();

  return (
    <Container width="wide">
      <h1 className="pt-6 text-2xl font-bold tracking-tight">
        GTA 6 interactive map
      </h1>

      <p className="mt-2 mb-5 text-sm text-muted">
        4,102 locations across Leonida. Tick the boxes to show gas stations,
        gun shops, safehouses, barbers, marinas and more, or search for a place
        by name.
      </p>

      {/*
        Suspense because the map reads `?show=` with useSearchParams, and a
        statically rendered page has no query string at build time. The
        boundary lets the page stay static — which matters, "GTA 6 map" is one
        of the highest-volume queries this site targets — while the filter in
        the link is applied in the browser.

        The fallback reserves the map's own height so the page does not jump
        when it arrives.
      */}
      <Suspense
        fallback={
          <div
            className="h-[70vh] min-h-[28rem] animate-pulse rounded-card border border-line bg-surface-2"
            aria-label="Loading the map"
          />
        }
      >
        <LeonidaMap />
      </Suspense>

      <section className="mt-6 rounded-card border border-line bg-surface p-5 text-sm">
        <h2 className="text-base font-semibold">How to use the map</h2>
        <ul className="mt-2 space-y-1.5 text-muted">
          <li>
            Drag to move, scroll or pinch to zoom. Five zoom levels are
            available.
          </li>
          <li>
            Tick a box in the filter panel to add that kind of place. Tap the
            name instead and the map shows only that one. On a phone the panel
            opens with the button under the map.
          </li>
          <li>
            Click any marker to see its name, its district, and what kind of
            place it is.
          </li>
          <li>
            Zoomed out, places close together are grouped into one numbered
            bubble. Tap it to zoom in and separate them.
          </li>
          <li>
            Hollow markers with a dashed edge are not confirmed. Solid markers
            are.
          </li>
          <li>
            A filtered map can be linked to directly. Adding{" "}
            <code className="rounded border border-line px-1 text-xs">
              ?show=guns,safehouse
            </code>{" "}
            to this page&rsquo;s address opens it on those kinds of place
            alone, so a view worth keeping can be bookmarked or sent to
            somebody.
          </li>
        </ul>

        <h2 className="mt-5 text-base font-semibold">
          Why some markers are hollow
        </h2>
        <p className="mt-2 text-muted">
          518 of these locations are recorded as unconfirmed, demolished,
          closed, or still being built. They are drawn hollow and the popup
          says which. Most maps drop these or show them like any other spot,
          which sends you somewhere that may not be there. We would rather show
          you the doubt.
        </p>

        <h2 className="mt-5 text-base font-semibold">
          Collectibles are not on the map
        </h2>
        <p className="mt-2 text-muted">
          Nobody has published exact positions for the flamingos, cards, or
          other collectibles, and we will not guess them. A marker in the wrong
          spot sends you to the wrong place and you would have no way to tell.
          So the map shows places, not pickups.
        </p>
        <p className="mt-2 text-muted">
          The collectible pages tell you what each thing looks like and how many
          there are. The tracker shows which ones you still need.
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
          Both the map images and the location data are made by the gtadb.org
          project and shared under a Creative Commons licence that allows reuse
          with credit. We host our own copy rather than loading theirs. The
          credit is on the map itself.
        </p>
        <p className="mt-2 text-muted">
          The source file also lists a real-world address for many of these
          places, because much of Leonida is modelled on Florida. We leave that
          out. It is interesting, but it is not where you are going in the game.
        </p>
      </section>

      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd data={breadcrumbJsonLd([{ name: "Map", path: PATH }])} />
    </Container>
  );
}
