import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { LeonidaMap } from "@/components/LeonidaMap";
import { LastVerified } from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import { getManifest } from "@/lib/content";
import landmarkSummary from "@/lib/landmark-summary.json";
import { formatCount } from "@/lib/locale";
import { PATHS, PENDING_PATHS } from "@/lib/paths";
import { buildPageMetadata } from "@/lib/seo";
import { fill, ui } from "@/lib/ui";
import { pageGraphJsonLd } from "@/lib/structured-data";
import { Container } from "@/components/Container";

const COPY = ui.map;

/*
 * Both of these interpolate the count rather than spelling it out.
 *
 * "4,102" was typed into the title, the description, the h1's subtitle and
 * the component's own prose -- four copies of a number that
 * scripts/build-landmarks.ts regenerates, and comma-grouped, which is the
 * English convention. Spanish writes 4102 without a separator at four
 * digits, which `formatCount` knows and a literal cannot.
 *
 * The title lands at 50 characters with today's figure, well inside the 65 a
 * result shows. "Mapa interactivo de GTA 6" is the phrase the Spanish
 * results use, and this is the page that should own it.
 */
const PLACES = formatCount(landmarkSummary.points);

const TITLE = fill(COPY.title, { count: PLACES });
const DESCRIPTION = fill(COPY.description, { count: PLACES });
const PATH = PATHS.map;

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
      <h1 className="pt-6 text-page-title">{COPY.h1}</h1>

      <p className="mt-2 mb-5 text-sm text-muted">
        {fill(COPY.intro, { count: PLACES })}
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
            aria-label={COPY.loading}
          />
        }
      >
        <LeonidaMap />
      </Suspense>

      <section className="mt-6 rounded-card border border-line bg-surface p-5 text-sm">
        <h2 className="text-base font-semibold">{COPY.howToHeading}</h2>
        <ul className="mt-2 space-y-1.5 text-muted">
          <li>{COPY.howToDrag}</li>
          <li>{COPY.howToTick}</li>
          <li>{COPY.howToClick}</li>
          <li>{COPY.howToCluster}</li>
          <li>{COPY.howToHollow}</li>
          <li>
            {COPY.howToLinkLead}{" "}
            <code className="rounded border border-line px-1 text-xs">
              ?show=guns,safehouse
            </code>{" "}
            {COPY.howToLinkTail}
          </li>
        </ul>

        <h2 className="mt-5 text-base font-semibold">{COPY.hollowHeading}</h2>
        {/* The 518 was typed in here too. It is the one figure on this page
            that argues for the page's own editorial line, so it is the last
            one that should be a literal somebody has to remember. */}
        <p className="mt-2 text-muted">
          {fill(COPY.hollowBody, {
            count: formatCount(landmarkSummary.doubted),
          })}
        </p>

        <h2 className="mt-5 text-base font-semibold">
          {COPY.collectiblesHeading}
        </h2>
        <p className="mt-2 text-muted">{COPY.collectiblesBody}</p>
        <p className="mt-2 text-muted">{COPY.collectiblesPages}</p>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
          <Link
            href={PENDING_PATHS.collectibles}
            className="font-medium text-accent hover:underline"
          >
            {COPY.browseCollectibles}
          </Link>
          <Link
            href={PATHS.completion}
            className="font-medium text-accent hover:underline"
          >
            {COPY.openTracker}
          </Link>
        </p>

        <h2 className="mt-5 text-base font-semibold">{COPY.sourceHeading}</h2>
        <p className="mt-2 text-muted">{COPY.sourceBody}</p>
        <p className="mt-2 text-muted">{COPY.sourceAddresses}</p>
      </section>

      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd data={pageGraphJsonLd([{ name: COPY.h1, path: PATH }])} />
    </Container>
  );
}
