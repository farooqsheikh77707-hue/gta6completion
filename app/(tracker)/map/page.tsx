import type { Metadata } from "next";
import Link from "next/link";

import { AtlasMap } from "@/components/AtlasMap";
import { LastVerified } from "@/components/InfoSections";
import { JsonLd } from "@/components/JsonLd";
import { TrackerControls } from "@/components/Tracker";
import { getManifest, getPublicMarkers, getRegions } from "@/lib/content";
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
  // Nothing to index until there are markers. A page of abstract shapes is
  // exactly the thin page the threshold exists to keep out.
  indexable: false,
});

export default function MapPage() {
  const manifest = getManifest();
  const markers = getPublicMarkers();

  /*
   * With no markers, the map is not rendered at all.
   *
   * It used to draw our abstract region outlines and then label them "not a
   * map of Leonida", above two paragraphs of our own methodology. That told
   * a visitor the thing they were looking at was useless, in our vocabulary
   * rather than theirs, and answered none of what they came for. An empty
   * state that explains itself in plain words and points somewhere useful is
   * more honest than a diagram that apologises for existing.
   */
  const hasMarkers = markers.length > 0;

  return (
    <Container width="wide">
      <h1 className="pt-6 text-2xl font-bold tracking-tight">GTA 6 map</h1>

      {hasMarkers ? (
        <>
          <p className="mt-2 mb-5 text-sm text-muted">
            Tick locations off as you find them. A pin means we know the spot.
            A shaded circle means we only know the rough area.
          </p>

          <TrackerControls />
          <AtlasMap regions={getRegions()} markers={markers} />
        </>
      ) : (
        <>
          <p className="mt-2 text-sm text-muted">
            There is no map here yet. Here is why, and what to use instead.
          </p>

          <section className="mt-6 rounded-card border border-line bg-surface p-5 text-sm">
            <h2 className="text-base font-semibold">Why it is empty</h2>
            <p className="mt-2 text-muted">
              No guide has published exact map positions yet, and we will not
              guess them. A pin in the wrong spot sends you to the wrong place,
              and you would have no way to tell it was a guess. So we show
              nothing until we can check it.
            </p>

            <h2 className="mt-5 text-base font-semibold">
              What to use instead
            </h2>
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
              What happens when locations arrive
            </h2>
            <p className="mt-2 text-muted">
              Each one will say how sure we are. A spot we have checked gets a
              pin. A rough one gets a shaded circle, because that is all we can
              claim.
            </p>
          </section>
        </>
      )}

      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd data={breadcrumbJsonLd([{ name: "Map", path: PATH }])} />
    </Container>
  );
}
