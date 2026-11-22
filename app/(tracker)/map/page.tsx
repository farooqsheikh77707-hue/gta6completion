import type { Metadata } from "next";

import { AtlasMap } from "@/components/AtlasMap";
import { LastVerified, MethodologySummary } from "@/components/InfoSections";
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

  return (
    <Container width="wide">
      <h1 className="pt-6 text-2xl font-bold tracking-tight">GTA 6 map</h1>
      <p className="mt-2 mb-5 text-sm text-muted">
        Tick locations off as you find them. The outlines below are a
        schematic of our own, not a map of Leonida — real artwork comes later,
        and positions are stored so that swapping it in will not move anything.
      </p>

      <TrackerControls />

      <AtlasMap regions={getRegions()} markers={markers} />

      <section className="mt-8 text-sm">
        <h2 className="text-base font-semibold">Why the map is empty</h2>
        <p className="mt-2 text-muted">
          No published guide has a verified set of coordinates yet, and we will
          not invent them. A pin in the wrong place is worse than no pin: it
          sends you somewhere and wastes your time, and you have no way of
          knowing it was a guess.
        </p>
        <p className="mt-2 text-muted">
          When positions do arrive they are labelled by how well they are
          known. Exact and high-confidence positions show as a pin. An
          approximate one shows as a shaded area, because that is all it
          claims. Anything unknown or disputed is not sent to your browser at
          all, rather than being hidden once it gets there.
        </p>
      </section>

      <MethodologySummary />
      <LastVerified updatedAt={manifest.updatedAt} />

      <JsonLd data={breadcrumbJsonLd([{ name: "Map", path: PATH }])} />
    </Container>
  );
}
